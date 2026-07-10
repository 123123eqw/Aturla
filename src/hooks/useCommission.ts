import { supabase } from '@/lib/supabase';

interface CommissionResult {
  success: boolean;
  commission?: number;
  error?: string;
}

/**
 * Securely create commission using RPC function
 * All validation happens server-side:
 * - Order status verification (must be paid)
 * - Voucher validation
 * - Self-referral prevention
 * - Duplicate prevention (unique constraint)
 * - Commission cap (max 10,000)
 * - Atomic wallet credit
 */
export async function secureCreateCommission(
  orderId: string,
  voucherCode: string
): Promise<CommissionResult> {
  try {
    const { data, error } = await supabase.rpc('secure_create_commission', {
      p_order_id: orderId,
      p_voucher_code: voucherCode,
    });

    if (error) {
      console.error('[Commission] RPC error:', error);
      return { success: false, error: error.message };
    }

    if (!data.success) {
      console.log('[Commission] Failed:', data.error);
      return { success: false, error: data.error };
    }

    console.log(`[Commission] Created: ${data.commission} for order ${orderId}`);
    return { success: true, commission: data.commission };
  } catch (error) {
    console.error('[Commission] Error:', error);
    return { success: false, error: 'Failed to create commission' };
  }
}

/**
 * Process commission when order status changes to paid
 * Uses secure RPC function - all validation happens server-side
 */
export async function processOrderCommission(orderId: string): Promise<CommissionResult> {
  try {
    // Get order voucher code
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('id, voucher_code, status')
      .eq('id', orderId)
      .single();

    if (orderError || !order) {
      return { success: false, error: 'Order not found' };
    }

    if (!order.voucher_code) {
      return { success: true, commission: 0 }; // No voucher used
    }

    // Use secure RPC function (validates order status server-side)
    return await secureCreateCommission(order.id, order.voucher_code);
  } catch (error) {
    console.error('[Commission] Process error:', error);
    return { success: false, error: 'Failed to process commission' };
  }
}

/**
 * Get affiliate stats for a user
 */
export async function getAffiliateStats(userId: string) {
  try {
    // Get user's voucher
    const { data: voucher } = await supabase
      .from('vouchers')
      .select('code, commission_percent, used_count')
      .eq('affiliate_user_id', userId)
      .maybeSingle();

    if (!voucher) {
      return null;
    }

    // Get commissions
    const { data: commissions } = await supabase
      .from('commissions')
      .select('amount, status')
      .eq('voucher_code', voucher.code);

    const totalEarnings = (commissions || [])
      .filter((c) => c.status === 'approved' || c.status === 'paid')
      .reduce((sum, c) => sum + c.amount, 0);

    const pendingEarnings = (commissions || [])
      .filter((c) => c.status === 'pending')
      .reduce((sum, c) => sum + c.amount, 0);

    return {
      voucherCode: voucher.code,
      commissionPercent: voucher.commission_percent,
      totalOrders: commissions?.length || 0,
      totalEarnings,
      pendingEarnings,
      voucherUsed: voucher.used_count || 0,
    };
  } catch (error) {
    console.error('[Affiliate] Stats error:', error);
    return null;
  }
}
