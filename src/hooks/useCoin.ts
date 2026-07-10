import { useState, useEffect, useCallback, useRef } from 'react';
import { CoinService, type CoinBalance, type CoinTransaction } from '@/services/coin.service';

// Simple in-memory cache for coin balance (shared across all hook instances)
const coinCache: { data: CoinBalance | null; timestamp: number; userId: string | null } = {
  data: null,
  timestamp: 0,
  userId: null,
};
const COIN_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// ============================================
// useCoinBalance - Cached coin balance
// ============================================
export function useCoinBalance(userId: string | undefined) {
  const [balance, setBalance] = useState<CoinBalance | null>(
    coinCache.userId === userId && Date.now() - coinCache.timestamp < COIN_CACHE_TTL
      ? coinCache.data
      : null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fetchedRef = useRef(false);

  const fetchBalance = useCallback(async (force = false) => {
    if (!userId) return;
    
    // Use cache if fresh and not forced
    if (!force && coinCache.userId === userId && Date.now() - coinCache.timestamp < COIN_CACHE_TTL && coinCache.data) {
      setBalance(coinCache.data);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const data = await CoinService.getBalance(userId);
      if (data) {
        setBalance(data);
        coinCache.data = data;
        coinCache.timestamp = Date.now();
        coinCache.userId = userId;
      } else {
        setError('Failed to fetch coin balance');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!fetchedRef.current) {
      fetchedRef.current = true;
      fetchBalance();
    }
  }, [fetchBalance]);

  return {
    balance,
    usableBalance: balance ? balance.usable : 0,
    reservedBalance: balance ? balance.reserved : 0,
    totalBalance: balance ? balance.balance : 0,
    expiring7d: balance ? balance.expiring_7d : 0,
    loading,
    error,
    refetch: () => fetchBalance(true),
  };
}

// ============================================
// useCoinHistory - Paginated transaction history
// ============================================
export function useCoinHistory(userId: string | undefined, pageSize = 20) {
  const [transactions, setTransactions] = useState<CoinTransaction[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = useCallback(async (pageNum: number) => {
    if (!userId) return;
    setLoading(true);
    setError(null);

    try {
      const data = await CoinService.getHistory(userId, pageSize, pageNum * pageSize);
      if (data) {
        setTransactions(data.transactions);
        setTotal(data.total);
      } else {
        setError('Failed to fetch history');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [userId, pageSize]);

  useEffect(() => {
    fetchHistory(page);
  }, [fetchHistory, page]);

  return {
    transactions,
    total,
    page,
    totalPages: Math.ceil(total / pageSize),
    loading,
    error,
    setPage,
    refetch: () => fetchHistory(page),
  };
}

// ============================================
// useCoinCheckout - Coin calculation for checkout
// ============================================
export function useCoinCheckout(
  userId: string | undefined,
  subtotal: number,
  discount: number
) {
  const [usableCoins, setUsableCoins] = useState(0);
  const [coinInput, setCoinInput] = useState(0);
  const [useCoins, setUseCoins] = useState(false);
  const [loading, setLoading] = useState(false);

  // Fetch usable balance
  useEffect(() => {
    if (!userId) {
      setUsableCoins(0);
      return;
    }

    setLoading(true);
    CoinService.getSimpleBalance(userId)
      .then(balance => {
        setUsableCoins(balance);
      })
      .finally(() => setLoading(false));
  }, [userId]);

  // Calculate
  const priceAfterDiscount = subtotal - discount;
  const maxCoinUsable = Math.floor(priceAfterDiscount * 0.20);
  const effectiveMax = Math.min(maxCoinUsable, usableCoins);
  const coinUsed = useCoins ? Math.min(coinInput, effectiveMax) : 0;
  const finalPrice = Math.max(priceAfterDiscount - coinUsed, 0);

  // Toggle use coins
  const toggleUseCoins = useCallback((enabled: boolean) => {
    setUseCoins(enabled);
    if (enabled) {
      setCoinInput(effectiveMax); // Default to max
    } else {
      setCoinInput(0);
    }
  }, [effectiveMax]);

  // Set coin amount with validation
  const setCoinAmount = useCallback((amount: number) => {
    const clamped = Math.max(0, Math.min(amount, effectiveMax));
    setCoinInput(clamped);
  }, [effectiveMax]);

  // Use max coins
  const useMaxCoins = useCallback(() => {
    setCoinInput(effectiveMax);
    setUseCoins(true);
  }, [effectiveMax]);

  return {
    usableCoins,
    maxCoinUsable,
    effectiveMax,
    coinUsed,
    coinInput,
    useCoins,
    finalPrice,
    loading,
    toggleUseCoins,
    setCoinAmount,
    useMaxCoins,
  };
}

// ============================================
// Utility: Format coin display
// ============================================
export function formatCoin(amount: number): string {
  return new Intl.NumberFormat('id-ID').format(amount);
}

export function formatCoinWithLabel(amount: number): string {
  return `${formatCoin(amount)} ZUX Coin`;
}
