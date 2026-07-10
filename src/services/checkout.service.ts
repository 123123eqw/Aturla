import { supabase } from '@/lib/supabase';
import { CoinService } from './coin.service';
import { PaymentService } from './payment.service';

// ============================================
// TYPES
// ============================================
export interface CartItem {
  productId: string;
  productName: string;
  productImage?: string;
  variantId?: string;
  variantName?: string;
  packageDuration?: string;
  quantity: number;
  price: number;
  cashbackType?: string;
  cashbackValue?: number;
}

export interface CheckoutRequest {
  userId?: string;
  customerName: string;
  customerEmail: string;
  customerWhatsapp: string;
  items: CartItem[];
  subtotal: number;
  discountAmount?: number;
  voucherCode?: string;
  coinUsed?: number;
  paymentMethod: 'bank_transfer' | 'wallet' | 'qris' | 'manual';
  notes?: string;
}

export interface CheckoutResult {
  success: boolean;
  orderId?: string;
  invoiceCode?: string;
  finalAmount?: number;
  coinUsed?: number;
  paymentUrl?: string;
  error?: string;
}

export interface CashbackEstimate {
  totalCashback: number;
  items: Array<{
    productName: string;
    variantName?: string;
    cashback: number;
    cashbackType: string;
    cashbackValue: number;
  }>;
}

// ============================================
// CHECKOUT SERVICE
// ============================================
export const CheckoutService = {
  /**
   * Validate cart prices & stock against current database values.
   * Call this BEFORE checkout to catch stale cache issues early.
   * Returns { valid: true } or { valid: false, changes: [...] }
   */
  async validateCartPrices(items: CartItem[]): Promise<{
    valid: boolean;
    changes: Array<{
      variant_id: string;
      variant_name: string;
      issue: 'price_changed' | 'insufficient_stock' | 'unavailable';
      old_price?: number;
      new_price?: number;
      requested?: number;
      available?: number;
      message: string;
    }>;
  }> {
    try {
      const rpcItems = items
        .filter(item => item.variantId)
        .map(item => ({
          variant_id: item.variantId,
          variant_name: item.variantName || item.packageDuration || '',
          price: item.price,
          quantity: item.quantity,
        }));

      if (rpcItems.length === 0) {
        return { valid: true, changes: [] };
      }

      const { data, error } = await supabase.rpc('validate_cart_prices', {
        p_items: rpcItems,
      });

      if (error) {
        console.error('[Checkout] Price validation RPC error:', error);
        // On error, allow checkout to proceed (server will validate again)
        return { valid: true, changes: [] };
      }

      return {
        valid: data?.valid ?? true,
        changes: data?.changes ?? [],
      };
    } catch (err) {
      console.error('[Checkout] Price validation error:', err);
      return { valid: true, changes: [] };
    }
  },

  /**
   * Calculate cashback estimate for cart items
   */
  async estimateCashback(items: CartItem[]): Promise<CashbackEstimate> {
    const result: CashbackEstimate = { totalCashback: 0, items: [] };

    // Get variant IDs from cart
    const variantIds = items
      .filter(item => item.variantId)
      .map(item => item.variantId!);

    if (variantIds.length === 0) return result;

    // Fetch cashback info for variants
    const { data: variants, error } = await supabase
      .from('product_variants')
      .select('id, cashback_type, cashback_value, price')
      .in('id', variantIds);

    if (error || !variants) return result;

    // Build lookup map
    const variantMap = new Map(variants.map(v => [v.id, v]));

    for (const item of items) {
      if (!item.variantId) continue;
      const variant = variantMap.get(item.variantId);
      if (!variant || !variant.cashback_value || variant.cashback_value <= 0) continue;

      let cashback = 0;
      if (variant.cashback_type === 'percentage') {
        cashback = Math.floor(item.price * variant.cashback_value / 100);
      } else {
        cashback = variant.cashback_value;
      }

      const totalItemCashback = cashback * item.quantity;
      result.totalCashback += totalItemCashback;
      result.items.push({
        productName: item.productName,
        variantName: item.variantName,
        cashback: totalItemCashback,
        cashbackType: variant.cashback_type,
        cashbackValue: variant.cashback_value,
      });
    }

    return result;
  },

  /**
   * Full checkout flow with coin support
   * Uses atomic RPC function for consistency
   * Server-side RPC validates prices & stock before creating order
   */
  async checkout(req: CheckoutRequest): Promise<CheckoutResult> {
    try {
      const {
        userId,
        customerName,
        customerEmail,
        customerWhatsapp,
        items,
        subtotal,
        discountAmount = 0,
        voucherCode,
        coinUsed = 0,
        paymentMethod,
        notes,
      } = req;

      // Pre-validate prices client-side for fast feedback
      const validation = await this.validateCartPrices(items);
      if (!validation.valid) {
        const messages = validation.changes.map(c => c.message);
        return { success: false, error: messages.join('. ') + '. Silakan refresh halaman.' };
      }

      // Generate invoice code client-side as fallback
      const invoiceCode = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

      // Prepare order items
      const orderItems = items.map(item => ({
        product_id: item.productId,
        product_name: item.productName,
        product_image: item.productImage || null,
        variant_id: item.variantId || null,
        variant_name: item.variantName || item.packageDuration,
        duration: item.packageDuration,
        quantity: item.quantity,
        price: item.price,
      }));

      // Determine payment gateway
      const paymentGateway = paymentMethod === 'wallet' ? 'wallet' : PaymentService.getGateway();

      // Use atomic checkout RPC
      const { data, error } = await supabase.rpc('checkout_with_coins', {
        p_user_id: userId || null,
        p_invoice_code: invoiceCode,
        p_customer_name: customerName,
        p_customer_email: customerEmail,
        p_customer_whatsapp: customerWhatsapp,
        p_total_amount: subtotal,
        p_discount_amount: discountAmount,
        p_coin_used: coinUsed,
        p_payment_method: paymentMethod,
        p_payment_gateway: paymentGateway,
        p_voucher_code: voucherCode || null,
        p_items: orderItems,
        p_notes: notes || null,
        p_expires_minutes: 30,
      });

      if (error) {
        console.error('[Checkout] RPC error:', error);
        return { success: false, error: error.message };
      }

      if (!data?.success) {
        return { success: false, error: data?.error || 'Checkout failed' };
      }

      const orderId = data.order_id;
      const finalAmount = Number(data.final_amount);

      // Handle wallet payment (instant)
      if (paymentMethod === 'wallet') {
        return this.processWalletPayment(userId!, orderId, finalAmount, invoiceCode);
      }

      // Handle gateway payment (redirect)
      if (finalAmount > 0 && paymentMethod !== 'manual' && paymentMethod !== 'bank_transfer') {
        const paymentResult = await PaymentService.createPayment({
          orderId,
          invoiceCode,
          amount: finalAmount,
          customerName,
          customerEmail,
          customerPhone: customerWhatsapp,
          productName: items.map(i => i.productName).join(', '),
          paymentMethod,
        });

        if (paymentResult.success && paymentResult.paymentUrl) {
          return {
            success: true,
            orderId,
            invoiceCode,
            finalAmount,
            coinUsed,
            paymentUrl: paymentResult.paymentUrl,
          };
        }
      }

      // Manual payment / zero amount
      if (finalAmount <= 0) {
        // Free order (fully paid by coins) - auto mark as paid
        await PaymentService.processSuccess(orderId, 'COIN-FULL-PAYMENT');
        // Notification is auto-created by earn_coins DB function (user + admin)
        
        return {
          success: true,
          orderId,
          invoiceCode,
          finalAmount: 0,
          coinUsed,
        };
      }

      return {
        success: true,
        orderId,
        invoiceCode,
        finalAmount,
        coinUsed,
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      console.error('[Checkout] error:', err);
      return { success: false, error: errorMessage || 'Checkout failed' };
    }
  },

  /**
   * Process wallet payment (instant, no gateway needed)
   */
  async processWalletPayment(
    userId: string,
    orderId: string,
    amount: number,
    invoiceCode: string
  ): Promise<CheckoutResult> {
    try {
      // Debit wallet using existing RPC function
      const { data: debitResult, error: debitError } = await supabase.rpc('debit_wallet', {
        p_user_id: userId,
        p_amount: amount,
        p_description: `Pembayaran order #${invoiceCode}`,
        p_reference_type: 'order',
        p_reference_id: orderId,
      });

      if (debitError) {
        console.error('[Checkout] Wallet debit error:', debitError);
        // Rollback: expire the order
        await PaymentService.processFailure(orderId, 'failed');
        return { success: false, error: 'Gagal mendebit wallet: ' + debitError.message };
      }

      // Mark order as paid (triggers cashback via RPC)
      const payResult = await PaymentService.processSuccess(orderId, 'WALLET-PAYMENT');

      // Notification is auto-created by earn_coins DB function (user + admin)

      return {
        success: true,
        orderId,
        invoiceCode,
        finalAmount: amount,
        coinUsed: 0,
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      console.error('[Checkout] Wallet payment error:', err);
      return { success: false, error: errorMessage };
    }
  },

  /**
   * Retry payment for a pending order
   */
  async retryPayment(orderId: string): Promise<CheckoutResult> {
    try {
      const { data: order, error } = await supabase
        .from('orders')
        .select('id, invoice_code, status, payment_url, final_amount, expires_at, customer_name, customer_email, customer_whatsapp')
        .eq('id', orderId)
        .single();

      if (error || !order) {
        return { success: false, error: 'Order not found' };
      }

      if (order.status !== 'pending') {
        return { success: false, error: 'Order is not pending' };
      }

      // Check if order is expired
      if (order.expires_at && new Date(order.expires_at) < new Date()) {
        return { success: false, error: 'Order has expired' };
      }

      // If there's already a payment URL, return it
      if (order.payment_url) {
        return {
          success: true,
          orderId: order.id,
          invoiceCode: order.invoice_code,
          finalAmount: order.final_amount,
          paymentUrl: order.payment_url,
        };
      }

      // Create new payment
      const paymentResult = await PaymentService.createPayment({
        orderId: order.id,
        invoiceCode: order.invoice_code,
        amount: order.final_amount,
        customerName: order.customer_name,
        customerEmail: order.customer_email,
        customerPhone: order.customer_whatsapp,
        productName: 'Order #' + order.invoice_code,
      });

      if (!paymentResult.success) {
        return { success: false, error: paymentResult.error };
      }

      return {
        success: true,
        orderId: order.id,
        invoiceCode: order.invoice_code,
        finalAmount: order.final_amount,
        paymentUrl: paymentResult.paymentUrl,
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMessage };
    }
  },
};

export default CheckoutService;
