import { supabase } from '@/lib/supabase';

// ============================================
// TYPES
// ============================================
export interface CoinBalance {
  balance: number;
  usable: number;
  reserved: number;
  total_earned: number;
  total_spent: number;
  expiring_7d: number;
  expiry_breakdown: Array<{ week_start: string; amount: number }>;
}

export interface CoinTransaction {
  id: string;
  type: 'earn' | 'reserve' | 'spend' | 'release' | 'expire' | 'bonus' | 'refund';
  amount: number;
  balance_before: number;
  balance_after: number;
  reference_id: string | null;
  reference_type: string | null;
  description: string | null;
  expired_at: string | null;
  created_at: string;
}

export interface CoinHistoryResponse {
  transactions: CoinTransaction[];
  total: number;
  limit: number;
  offset: number;
}

export interface CoinCalculation {
  price: number;
  discount: number;
  maxCoinUsable: number;
  coinUsed: number;
  finalPrice: number;
  cashbackEstimate: number;
}

// ============================================
// COIN SERVICE
// ============================================
export const CoinService = {
  /**
   * Get coin balance with details (usable, reserved, expiring)
   */
  async getBalance(userId: string): Promise<CoinBalance | null> {
    try {
      const { data, error } = await supabase.rpc('get_coin_details', {
        p_user_id: userId,
      });

      if (error) {
        return null;
      }

      return data as CoinBalance;
    } catch (err) {
      return null;
    }
  },

  /**
   * Get simple coin balance (for quick display)
   */
  async getSimpleBalance(userId: string): Promise<number> {
    try {
      const { data, error } = await supabase
        .from('user_coins')
        .select('balance, reserved')
        .eq('user_id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') return 0; // Not found
        return 0;
      }

      return (data?.balance || 0) - (data?.reserved || 0);
    } catch (err) {
      return 0;
    }
  },

  /**
   * Get coin transaction history (paginated)
   */
  async getHistory(userId: string, limit = 20, offset = 0): Promise<CoinHistoryResponse | null> {
    try {
      const { data, error } = await supabase.rpc('get_coin_history', {
        p_user_id: userId,
        p_limit: limit,
        p_offset: offset,
      });

      if (error) {
        return null;
      }

      return data as CoinHistoryResponse;
    } catch (err) {
      return null;
    }
  },

  /**
   * Calculate coin usage for checkout
   * Rules:
   * - 1 coin = 1 IDR
   * - Max usage = 20% of price after discount
   * - Cannot exceed available balance
   */
  calculateCoinUsage(
    price: number,
    discount: number,
    availableCoins: number,
    requestedCoins: number,
    cashbackType?: 'percentage' | 'fixed',
    cashbackValue?: number
  ): CoinCalculation {
    const priceAfterDiscount = price - discount;
    const maxCoinUsable = Math.floor(priceAfterDiscount * 0.20);
    const coinUsed = Math.min(requestedCoins, maxCoinUsable, availableCoins);
    const finalPrice = Math.max(priceAfterDiscount - coinUsed, 0);

    // Estimate cashback
    let cashbackEstimate = 0;
    if (cashbackType && cashbackValue && cashbackValue > 0) {
      if (cashbackType === 'percentage') {
        cashbackEstimate = Math.floor(price * cashbackValue / 100);
      } else {
        cashbackEstimate = cashbackValue;
      }
    }

    return {
      price,
      discount,
      maxCoinUsable,
      coinUsed: Math.max(coinUsed, 0),
      finalPrice,
      cashbackEstimate,
    };
  },

  /**
   * Reserve coins for an order (called during checkout via RPC)
   */
  async reserveCoins(userId: string, amount: number, orderId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { data, error } = await supabase.rpc('reserve_coins', {
        p_user_id: userId,
        p_amount: amount,
        p_order_id: orderId,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (!data?.success) {
        return { success: false, error: data?.error || 'Failed to reserve coins' };
      }

      return { success: true };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMessage };
    }
  },

  /**
   * Confirm coin spend after payment success
   */
  async confirmSpend(userId: string, orderId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { data, error } = await supabase.rpc('confirm_coin_spend', {
        p_user_id: userId,
        p_order_id: orderId,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: data?.success || false, error: data?.error };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMessage };
    }
  },

  /**
   * Release reserved coins (order cancelled/expired)
   */
  async releaseCoins(userId: string, orderId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { data, error } = await supabase.rpc('release_reserved_coins', {
        p_user_id: userId,
        p_order_id: orderId,
      });

      if (error) {
        console.error('[CoinService] releaseCoins error:', error);
        return { success: false, error: error.message };
      }

      return { success: data?.success || false };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMessage };
    }
  },
};

export default CoinService;
