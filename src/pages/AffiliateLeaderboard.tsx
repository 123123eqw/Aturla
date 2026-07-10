import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { supabase } from '@/lib/supabase';
import { formatPrice } from '@/data/products';
import { Header, Footer } from '@/shared/components';
import {
  Trophy,
  Medal,
  Crown,
  Loader2,
  TrendingUp,
  Users,
  Star,
} from 'lucide-react';

interface LeaderboardEntry {
  rank: number;
  affiliateCode: string;
  affiliateEmail: string;
  totalEarnings: number;
  totalOrders: number;
}

// Masks an email so the leaderboard does not leak full PII.
function maskEmailValue(email: string | null | undefined): string {
  if (!email) return 'Unknown';
  const [local, domain] = email.split('@');
  if (!domain) return email.slice(0, 3) + '***';
  const head = local.slice(0, Math.min(3, local.length));
  return `${head}***@${domain}`;
}

export default function AffiliateLeaderboard() {
  // Single round-trip via the materialised view RPC. Replaces the previous
  // 3-query JS join (commissions → vouchers → profiles) that scanned the
  // whole table on every visit. See migration:
  //   supabase/migrations/20260518_affiliate_leaderboard_mv.sql
  const { data: leaderboard = [], isLoading: loading } = useQuery<LeaderboardEntry[]>({
    queryKey: ['affiliate-leaderboard', 'top10'],
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_affiliate_leaderboard', { p_limit: 10 });
      if (error) {
        // The MV may not exist yet on environments where the migration hasn't
        // been applied — return empty rather than throwing so the page renders.
        console.warn('[Leaderboard] RPC failed, returning empty list:', error.message);
        return [];
      }
      return ((data as any[]) || []).map((row, idx) => ({
        rank: idx + 1,
        affiliateCode: row.user_id ?? '',
        affiliateEmail: maskEmailValue(row.email),
        totalEarnings: Number(row.total_earnings) || 0,
        totalOrders: Number(row.sales_count) || 0,
      }));
    },
  });
  const maskEmail = (email: string): string => maskEmailValue(email);

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Crown className="w-6 h-6 text-yellow-500" />;
      case 2:
        return <Medal className="w-6 h-6 text-gray-400" />;
      case 3:
        return <Medal className="w-6 h-6 text-amber-600" />;
      default:
        return <span className="w-6 h-6 flex items-center justify-center text-lg font-bold text-muted-foreground">{rank}</span>;
    }
  };

  const getRankStyle = (rank: number) => {
    switch (rank) {
      case 1:
        return 'bg-gradient-to-r from-yellow-50 to-amber-50 dark:from-yellow-900/20 dark:to-amber-900/20 border-yellow-200 dark:border-yellow-800';
      case 2:
        return 'bg-gradient-to-r from-gray-50 to-slate-50 dark:from-gray-900/20 dark:to-slate-900/20 border-gray-200 dark:border-gray-700';
      case 3:
        return 'bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border-amber-200 dark:border-amber-800';
      default:
        return 'bg-card border-border';
    }
  };

  return (
    <>
      <Helmet>
        <title>Affiliate Leaderboard - Zuxop</title>
      </Helmet>

      <Header />

      <main className="min-h-screen bg-background pt-20 pb-12">
        <div className="container mx-auto px-4 max-w-4xl">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-yellow-400 to-amber-500 mb-4">
              <Trophy className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-foreground mb-2">Affiliate Leaderboard</h1>
            <p className="text-muted-foreground">
              Top affiliates dengan penghasilan tertinggi
            </p>
          </div>

          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : leaderboard.length === 0 ? (
            <div className="bg-card rounded-2xl border border-border p-12 text-center">
              <Users className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-foreground mb-2">Belum Ada Data</h2>
              <p className="text-muted-foreground">
                Leaderboard akan muncul setelah ada affiliate yang menghasilkan komisi.
              </p>
            </div>
          ) : (
            <>
              {/* Top 3 Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                {leaderboard.slice(0, 3).map((entry) => (
                  <div
                    key={entry.rank}
                    className={`rounded-2xl border p-6 ${getRankStyle(entry.rank)} ${
                      entry.rank === 1 ? 'md:order-2 md:scale-105' : entry.rank === 2 ? 'md:order-1' : 'md:order-3'
                    }`}
                  >
                    <div className="flex items-center justify-center mb-4">
                      {getRankIcon(entry.rank)}
                    </div>
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground mb-1">#{entry.rank}</p>
                      <p className="font-mono text-lg font-bold text-foreground mb-1">
                        {entry.affiliateCode}
                      </p>
                      <p className="text-xs text-muted-foreground mb-3">
                        {entry.affiliateEmail}
                      </p>
                      <p className="text-2xl font-bold text-green-600">
                        {formatPrice(entry.totalEarnings)}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {entry.totalOrders} orders
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Rest of Leaderboard */}
              {leaderboard.length > 3 && (
                <div className="bg-card rounded-2xl border border-border overflow-hidden">
                  <div className="p-5 border-b border-border flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-primary" />
                    <h2 className="font-semibold text-foreground">Top Affiliates</h2>
                  </div>

                  <div className="divide-y divide-border">
                    {leaderboard.slice(3).map((entry) => (
                      <div
                        key={entry.rank}
                        className="flex items-center justify-between px-5 py-4 hover:bg-muted/30 transition-colors"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                            {getRankIcon(entry.rank)}
                          </div>
                          <div>
                            <p className="font-mono font-semibold text-foreground">
                              {entry.affiliateCode}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {entry.affiliateEmail}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-green-600">
                            {formatPrice(entry.totalEarnings)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {entry.totalOrders} orders
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Info Card */}
              <div className="mt-6 bg-gradient-to-r from-primary/10 to-primary/5 rounded-xl border border-primary/20 p-5">
                <div className="flex items-start gap-3">
                  <Star className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">Ingin masuk leaderboard?</h3>
                    <p className="text-sm text-muted-foreground">
                      Daftar sebagai affiliate dan mulai bagikan kode referral Anda. 
                      Dapatkan komisi dari setiap transaksi yang menggunakan kode Anda!
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}
