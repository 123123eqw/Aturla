import { supabase } from '@/lib/supabase';
import { getSessionWithLock } from '@/lib/supabase-lock';

// ============================================
// TYPES
// ============================================
export interface PaymentCreateRequest {
  orderId: string;
  invoiceCode: string;
  amount: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  productName: string;
  paymentMethod?: string;
}

export interface PaymentCreateResponse {
  success: boolean;
  paymentUrl?: string;
  gatewayRef?: string;
  error?: string;
}

export interface PaymentStatusResponse {
  success: boolean;
  status: 'pending' | 'paid' | 'expired' | 'failed';
  gatewayRef?: string;
  error?: string;
}

// ============================================
// PAYMENT GATEWAY TYPES
// ============================================
type PaymentGateway = 'ipaymu' | 'mock';

// ============================================
// iPaymu Configuration — server-only.
//
// All credentials (VA, API_KEY, BASE_URL) live in the `create-payment`
// Supabase Edge Function env. The browser does NOT see them.
// Audit H-1: previously VITE_IPAYMU_VA / VITE_IPAYMU_API_KEY were inlined
// into the client JS bundle — those vars have been removed.
// ============================================

// ============================================
// MOCK PAYMENT (for testing without real gateway)
// ============================================
const MockPaymentGateway = {
  async createTransaction(req: PaymentCreateRequest): Promise<PaymentCreateResponse> {
    // Simulate payment URL generation
    const mockRef = `MOCK-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    const mockPaymentUrl = `/mock-payment?order=${req.orderId}&amount=${req.amount}&ref=${mockRef}`;

    // Store payment URL and gateway ref in order
    await supabase
      .from('orders')
      .update({
        payment_url: mockPaymentUrl,
        gateway_ref: mockRef,
        payment_gateway: 'mock',
        gateway_payload: { mock: true, created_at: new Date().toISOString() },
      })
      .eq('id', req.orderId);

    return {
      success: true,
      paymentUrl: mockPaymentUrl,
      gatewayRef: mockRef,
    };
  },

  /**
   * Simulate payment success (for testing)
   * Call this to trigger the full payment success flow
   */
  async simulateSuccess(orderId: string): Promise<{ success: boolean; error?: string; cashback?: number }> {
    try {
      const { data, error } = await supabase.rpc('process_payment_success_complete', {
        p_order_id: orderId,
        p_gateway_ref: 'MOCK-SUCCESS',
        p_gateway_payload: { mock: true, simulated: true, processed_at: new Date().toISOString() },
        p_idempotency_key: `mock_${orderId}_${Date.now()}`,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      const earned = data?.cashback?.earned || 0;

      return { 
        success: data?.success || false, 
        error: data?.error,
        cashback: earned
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMessage };
    }
  },

  /**
   * Simulate payment failure/expiry
   */
  async simulateFailure(orderId: string, status: 'expired' | 'failed' = 'expired'): Promise<{ success: boolean; error?: string }> {
    try {
      const { data, error } = await supabase.rpc('process_payment_failed', {
        p_order_id: orderId,
        p_status: status,
      });

      if (error) return { success: false, error: error.message };
      return { success: data?.success || false, error: data?.error };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMessage };
    }
  },
};

// ============================================
// iPaymu PAYMENT GATEWAY
// ============================================
const IPaymuGateway = {
  async createTransaction(req: PaymentCreateRequest): Promise<PaymentCreateResponse> {
    try {
      // iPaymu requires server-side signature generation
      // In production, this should go through a Supabase Edge Function
      // For now, we call the edge function endpoint
      const edgeFunctionUrl = import.meta.env.VITE_SUPABASE_URL + '/functions/v1/create-payment';
      
      const { data: { session } } = await getSessionWithLock();
      
      const response = await fetch(edgeFunctionUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token || ''}`,
        },
        body: JSON.stringify({
          order_id: req.orderId,
          invoice_code: req.invoiceCode,
          amount: req.amount,
          customer_name: req.customerName,
          customer_email: req.customerEmail,
          customer_phone: req.customerPhone,
          product_name: req.productName,
          payment_method: req.paymentMethod || 'qris',
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        return {
          success: false,
          error: data.error || 'Failed to create payment',
        };
      }

      return {
        success: true,
        paymentUrl: data.payment_url,
        gatewayRef: data.gateway_ref,
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return {
        success: false,
        error: 'Payment gateway error: ' + errorMessage,
      };
    }
  },
};

// ============================================
// PAYMENT SERVICE (unified interface)
// ============================================
export const PaymentService = {
  /**
   * Determine which gateway to use.
   * Selection is controlled by a single public flag (VITE_PAYMENT_GATEWAY).
   * Server credentials live exclusively in the Edge Function env.
   */
  getGateway(): PaymentGateway {
    const configured = (import.meta.env.VITE_PAYMENT_GATEWAY as string | undefined)?.toLowerCase();
    return configured === 'ipaymu' ? 'ipaymu' : 'mock';
  },

  /**
   * Create a payment transaction
   */
  async createPayment(req: PaymentCreateRequest): Promise<PaymentCreateResponse> {
    const gateway = this.getGateway();
    
    if (gateway === 'ipaymu') {
      return IPaymuGateway.createTransaction(req);
    }
    
    return MockPaymentGateway.createTransaction(req);
  },

  /**
   * Process payment success (called from webhook or manual trigger)
   */
  async processSuccess(
    orderId: string,
    gatewayRef?: string,
    gatewayPayload?: Record<string, unknown>
  ): Promise<{ success: boolean; error?: string; cashback?: number }> {
    try {
      const { data, error } = await supabase.rpc('process_payment_success_complete', {
        p_order_id: orderId,
        p_gateway_ref: gatewayRef || null,
        p_gateway_payload: gatewayPayload || {},
        p_idempotency_key: gatewayRef ? `payment_${gatewayRef}_${orderId}` : null,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      const earned = data?.cashback?.earned || 0;

      return { 
        success: data?.success || false, 
        error: data?.error,
        cashback: earned
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMessage };
    }
  },

  /**
   * Process payment failure
   */
  async processFailure(orderId: string, status: 'expired' | 'failed' = 'expired'): Promise<{ success: boolean; error?: string }> {
    try {
      const { data, error } = await supabase.rpc('process_payment_failed', {
        p_order_id: orderId,
        p_status: status,
      });

      if (error) return { success: false, error: error.message };
      return { success: data?.success || false, error: data?.error };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMessage };
    }
  },

  /**
   * Mock: Simulate payment success (testing only)
   */
  async mockSuccess(orderId: string): Promise<{ success: boolean; error?: string }> {
    return MockPaymentGateway.simulateSuccess(orderId);
  },

  /**
   * Mock: Simulate payment failure (testing only)
   */
  async mockFailure(orderId: string): Promise<{ success: boolean; error?: string }> {
    return MockPaymentGateway.simulateFailure(orderId);
  },

  /**
   * Log webhook payload
   */
  async logWebhook(
    source: string,
    eventType: string,
    payload: Record<string, unknown>,
    status: 'received' | 'processed' | 'failed' | 'ignored' = 'received'
  ): Promise<void> {
    try {
      await supabase.from('webhook_logs').insert({
        source,
        event_type: eventType,
        payload,
        status,
      });
    } catch (err) {
      // Silently ignore webhook logging errors
    }
  },
};

export default PaymentService;
