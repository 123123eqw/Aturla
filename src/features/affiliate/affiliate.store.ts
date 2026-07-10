import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AffiliateStats {
  totalReferrals: number;
  totalEarnings: number;
  pendingEarnings: number;
  paidEarnings: number;
}

interface AffiliateState {
  affiliateCode: string | null;
  stats: AffiliateStats;
  setAffiliateCode: (code: string) => void;
  updateStats: (stats: Partial<AffiliateStats>) => void;
  resetAffiliate: () => void;
}

const initialStats: AffiliateStats = {
  totalReferrals: 0,
  totalEarnings: 0,
  pendingEarnings: 0,
  paidEarnings: 0,
};

export const useAffiliateStore = create<AffiliateState>()(
  persist(
    (set) => ({
      affiliateCode: null,
      stats: initialStats,
      
      setAffiliateCode: (code) => {
        set({ affiliateCode: code });
      },
      
      updateStats: (newStats) => {
        set((state) => ({
          stats: { ...state.stats, ...newStats },
        }));
      },
      
      resetAffiliate: () => {
        set({ affiliateCode: null, stats: initialStats });
      },
    }),
    {
      name: 'zuxop-affiliate',
    }
  )
);
