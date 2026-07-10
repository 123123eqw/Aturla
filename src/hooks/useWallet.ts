import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

interface WalletTransaction {
  id: string;
  type: 'credit' | 'debit';
  amount: number;
  balance_before: number;
  balance_after: number;
  description: string | null;
  reference_type: string | null;
  reference_id: string | null;
  created_at: string;
}

interface Wallet {
  id: string;
  user_id: string;
  balance: number;
  created_at: string;
  updated_at: string;
}

/**
 * Get or create user wallet
 * Note: Wallet is auto-created on signup via handle_new_user() trigger.
 * This function only reads the wallet. If somehow missing, it calls RPC.
 */
export async function getOrCreateWallet(userId: string): Promise<Wallet | null> {
  try {
    const { data: existingWallet, error } = await supabase
      .from('wallets')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error && error.code === 'PGRST116') {
      // Wallet doesn't exist - this shouldn't happen normally since trigger creates it
      // Use RPC to create it safely (SECURITY DEFINER bypasses RLS)
      const { data } = await supabase.rpc('secure_wallet_credit', {
        p_user_id: userId,
        p_amount: 0,
        p_description: 'Wallet initialization',
        p_reference_type: 'system',
        p_reference_id: null,
      });

      // Re-fetch the wallet
      const { data: newWallet } = await supabase
        .from('wallets')
        .select('*')
        .eq('user_id', userId)
        .single();

      return newWallet as Wallet | null;
    } else if (error) {
      return null;
    }

    return existingWallet as Wallet;
  } catch (error) {
    return null;
  }
}

/**
 * Get wallet balance for user
 */
export async function getWalletBalance(userId: string): Promise<number> {
  const wallet = await getOrCreateWallet(userId);
  return wallet?.balance || 0;
}

/**
 * Get wallet transactions for user
 */
export async function getWalletTransactions(
  userId: string,
  limit: number = 50
): Promise<WalletTransaction[]> {
  try {
    const { data, error } = await supabase
      .from('wallet_transactions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      return [];
    }

    return data || [];
  } catch (error) {
    return [];
  }
}

/**
 * Credit wallet (add money)
 * Uses secure RPC function - direct table updates are blocked by RLS
 */
export async function creditWallet(
  userId: string,
  amount: number,
  description: string,
  referenceType?: string,
  referenceId?: string
): Promise<{ success: boolean; error?: string; balance?: number }> {
  try {
    const { data, error } = await supabase.rpc('secure_wallet_credit', {
      p_user_id: userId,
      p_amount: amount,
      p_description: description,
      p_reference_type: referenceType || null,
      p_reference_id: referenceId || null,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    if (!data.success) {
      return { success: false, error: data.error };
    }

    return { success: true, balance: data.balance };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Debit wallet (remove money)
 * Uses secure RPC function - direct table updates are blocked by RLS
 */
export async function debitWallet(
  userId: string,
  amount: number,
  description: string,
  referenceType?: string,
  referenceId?: string
): Promise<{ success: boolean; error?: string; balance?: number }> {
  try {
    const { data, error } = await supabase.rpc('secure_wallet_debit', {
      p_user_id: userId,
      p_amount: amount,
      p_description: description,
      p_reference_type: referenceType || null,
      p_reference_id: referenceId || null,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    if (!data.success) {
      return { success: false, error: data.error };
    }

    return { success: true, balance: data.balance };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Secure wallet payment for checkout
 * Uses RPC function to atomically debit and create order
 */
export async function secureWalletPayment(
  userId: string,
  amount: number,
  orderData: {
    invoice_code: string;
    customer_name: string;
    customer_email: string;
    customer_whatsapp: string;
    total_amount: number;
    discount_amount: number;
    final_amount: number;
    voucher_code?: string;
    items: any[];
  }
): Promise<{ success: boolean; error?: string; order_id?: string; invoice_code?: string }> {
  try {
    const { data, error } = await supabase.rpc('secure_wallet_payment', {
      p_user_id: userId,
      p_amount: amount,
      p_order_data: orderData,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    if (!data.success) {
      return { success: false, error: data.error };
    }

    return {
      success: true,
      order_id: data.order_id,
      invoice_code: data.invoice_code
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// All wallet operations now go through secure RPC functions

/**
 * React hook for wallet data — polling only, no Realtime WebSocket.
 *
 * WHY polling instead of Supabase Realtime:
 * - Supabase free/pro tier has a 200 concurrent Realtime connection limit.
 * - With 10 active users each opening a wallet channel, that's 10 persistent
 *   WebSocket connections burning ~5% of the limit just for wallet balance.
 * - Wallet balance only changes when an admin approves a topup or a user
 *   completes a purchase — both are infrequent. 30s polling is imperceptible
 *   to users and costs ~2 cheap SELECT reads/min per user vs. a persistent
 *   TCP connection that counts against the platform limit indefinitely.
 * - Manual refetch (exposed via `refetch`) gives instant update after a
 *   user-triggered action (e.g., completing a checkout).
 */
export function useWallet(userId: string | undefined) {
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchWallet = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const walletData = await getOrCreateWallet(userId);
      setWallet(walletData);
    } catch {
      // Silently handle error — next poll will retry
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;

    // Initial fetch
    fetchWallet();

    // Poll every 30s, but only while the tab is visible.
    // This replaces the previous dual realtime+60s-poll pattern:
    // - Old: 1 persistent WebSocket channel + 1 poll/min
    // - New: 0 WebSocket channels + 2 polls/min (net: -1 channel, +1 poll/min)
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchWallet();
      }
    }, 30_000);

    const handleVisibility = () => {
      // Refresh immediately when the user comes back to the tab so the
      // balance is always current after they've been away.
      if (document.visibilityState === 'visible') {
        fetchWallet();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [userId, fetchWallet]);

  return { wallet, transactions, loading, refetch: fetchWallet };
}
