import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';

export interface CheckinData {
  currentStreak: number;
  lastCheckinDate: string | null;
  totalCoinsEarned: number;
  checkedToday: boolean;
  loyaltyTier: string;
}

export interface CheckinResult {
  success: boolean;
  streak: number;
  coins_earned: number;
  bonus: string | null;
  day_in_week: number;
  message?: string;
}

export interface CheckinHistory {
  id: string;
  checkin_date: string;
  streak_count: number;
  coins_earned: number;
  bonus_type: string | null;
  created_at: string;
}

// Cache to avoid refetching on every render
const checkinCache: { data: CheckinData | null; timestamp: number; userId: string | null } = {
  data: null,
  timestamp: 0,
  userId: null,
};
const CHECKIN_CACHE_TTL = 2 * 60 * 1000; // 2 minutes

export function useCheckin(userId: string | undefined) {
  const [data, setData] = useState<CheckinData | null>(
    checkinCache.userId === userId && Date.now() - checkinCache.timestamp < CHECKIN_CACHE_TTL
      ? checkinCache.data
      : null
  );
  const [loading, setLoading] = useState(false);
  const [performing, setPerforming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fetchedRef = useRef(false);

  const fetchCheckinData = useCallback(async (force = false) => {
    if (!userId) return;

    // Use cache if fresh
    if (!force && checkinCache.userId === userId && Date.now() - checkinCache.timestamp < CHECKIN_CACHE_TTL && checkinCache.data) {
      setData(checkinCache.data);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Fetch profile data for streak info
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('current_streak, last_checkin_date, total_coins_earned, loyalty_tier')
        .eq('id', userId)
        .single();

      if (profileError) {
        setError('Gagal memuat data check-in');
        return;
      }

      const today = new Date().toISOString().split('T')[0];
      const checkedToday = profile?.last_checkin_date === today;

      const checkinData: CheckinData = {
        currentStreak: profile?.current_streak || 0,
        lastCheckinDate: profile?.last_checkin_date || null,
        totalCoinsEarned: profile?.total_coins_earned || 0,
        checkedToday,
        loyaltyTier: profile?.loyalty_tier || 'bronze',
      };

      setData(checkinData);
      checkinCache.data = checkinData;
      checkinCache.timestamp = Date.now();
      checkinCache.userId = userId;
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!fetchedRef.current && userId) {
      fetchedRef.current = true;
      fetchCheckinData();
    }
  }, [fetchCheckinData, userId]);

  const performCheckin = useCallback(async (): Promise<CheckinResult | null> => {
    if (!userId) return null;
    if (data?.checkedToday) {
      return { success: false, streak: data.currentStreak, coins_earned: 0, bonus: null, day_in_week: 0, message: 'Sudah check-in hari ini' };
    }

    setPerforming(true);
    setError(null);

    try {
      const { data: result, error: rpcError } = await supabase
        .rpc('perform_daily_checkin', { p_user_id: userId });

      if (rpcError) {
        setError(rpcError.message);
        return null;
      }

      if (result && result.success) {
        // Update local state
        const updatedData: CheckinData = {
          currentStreak: result.streak,
          lastCheckinDate: new Date().toISOString().split('T')[0],
          totalCoinsEarned: (data?.totalCoinsEarned || 0) + result.coins_earned,
          checkedToday: true,
          loyaltyTier: data?.loyaltyTier || 'bronze',
        };
        setData(updatedData);
        checkinCache.data = updatedData;
        checkinCache.timestamp = Date.now();
        checkinCache.userId = userId;

        return result as CheckinResult;
      } else {
        const msg = result?.message || 'Check-in gagal';
        setError(msg);
        return result as CheckinResult;
      }
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan');
      return null;
    } finally {
      setPerforming(false);
    }
  }, [userId, data]);

  return {
    data,
    loading,
    performing,
    error,
    performCheckin,
    refetch: () => fetchCheckinData(true),
  };
}

export function useCheckinHistory(userId: string | undefined, limit = 30) {
  const [history, setHistory] = useState<CheckinHistory[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId) return;

    const fetchHistory = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('daily_checkins')
          .select('*')
          .eq('user_id', userId)
          .order('checkin_date', { ascending: false })
          .limit(limit);

        if (!error && data) {
          setHistory(data);
        }
      } catch {
        // Silently fail
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, [userId, limit]);

  return { history, loading };
}
