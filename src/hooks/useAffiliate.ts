import { useState, useEffect, useCallback } from 'react';
import { AffiliateService, type AffiliateStats, type AffiliateEarning, type Referral } from '@/services/affiliate.service';

// ============================================
// useAffiliateStats - Get affiliate dashboard stats
// ============================================
export function useAffiliateStats(userId: string | undefined) {
  const [stats, setStats] = useState<AffiliateStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);

    try {
      const data = await AffiliateService.getStats(userId);
      if (data) {
        setStats(data);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return {
    stats,
    loading,
    error,
    refetch: fetchStats,
  };
}

// ============================================
// useAffiliateEarnings - Get affiliate earnings history
// ============================================
export function useAffiliateEarnings(userId: string | undefined, pageSize = 20) {
  const [earnings, setEarnings] = useState<AffiliateEarning[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchEarnings = useCallback(async (pageNum: number) => {
    if (!userId) return;
    setLoading(true);
    setError(null);

    try {
      const data = await AffiliateService.getEarnings(userId, pageSize, pageNum * pageSize);
      if (data) {
        setEarnings(data.earnings);
        setTotal(data.total);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [userId, pageSize]);

  useEffect(() => {
    fetchEarnings(page);
  }, [fetchEarnings, page]);

  return {
    earnings,
    total,
    page,
    totalPages: Math.ceil(total / pageSize),
    loading,
    error,
    setPage,
    refetch: () => fetchEarnings(page),
  };
}

// ============================================
// useReferrals - Get user's referrals
// ============================================
export function useReferrals(userId: string | undefined) {
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchReferrals = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);

    try {
      const data = await AffiliateService.getReferrals(userId);
      setReferrals(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchReferrals();
  }, [fetchReferrals]);

  return {
    referrals,
    loading,
    error,
    refetch: fetchReferrals,
  };
}

// ============================================
// useReferralTracking - Track referral code usage
// ============================================
export function useReferralTracking() {
  const [tracking, setTracking] = useState(false);

  const trackVisit = useCallback(async (referralCode: string) => {
    if (!referralCode || tracking) return;
    
    setTracking(true);
    try {
      // Get device fingerprint (simplified)
      const fingerprint = generateDeviceFingerprint();
      
      await AffiliateService.trackVisit(referralCode, fingerprint);
      
      // Store in session for later conversion
      sessionStorage.setItem('zuxop_referral_code', referralCode);
    } catch (err) {
      console.error('[ReferralTracking] Error:', err);
    } finally {
      setTracking(false);
    }
  }, [tracking]);

  const convertReferral = useCallback(async (userId: string) => {
    const referralCode = sessionStorage.getItem('zuxop_referral_code');
    if (!referralCode) return;

    try {
      const fingerprint = generateDeviceFingerprint();
      await AffiliateService.convertReferral(userId, referralCode, fingerprint);
      sessionStorage.removeItem('zuxop_referral_code');
    } catch (err) {
      console.error('[ReferralTracking] Conversion error:', err);
    }
  }, []);

  return {
    trackVisit,
    convertReferral,
  };
}

// ============================================
// Utility: Generate simple device fingerprint
// ============================================
function generateDeviceFingerprint(): string {
  const components = [
    navigator.userAgent,
    navigator.language,
    screen.width + 'x' + screen.height,
    new Date().getTimezoneOffset(),
  ];
  return btoa(components.join('|')).slice(0, 32);
}

// ============================================
// Format affiliate earnings
// ============================================
export function formatEarnings(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}
