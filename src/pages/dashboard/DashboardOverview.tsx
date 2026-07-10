import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth';
import { formatPrice } from '@/data/products';
import {
  ShoppingBag,
  DollarSign,
  Wallet,
  Clock,
  Loader2,
  ArrowRight,
  TrendingUp,
  Package,
  Coins,
  Download,
  Smartphone,
  X,
  Info,
  Check,
  Flame,
  Gift,
  CheckCircle,
  Phone,
} from 'lucide-react';
import { Input } from '@/shared/components/ui/input';
import { Button } from '@/shared/components/ui/button';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { useCoinBalance } from '@/hooks/useCoin';
import { useCheckin } from '@/hooks/useCheckin';
import { CoinBalanceCard } from '@/components/coin/CoinBalanceCard';
import { getWalletBalance } from '@/hooks/useWallet';
import { usePWA } from '@/hooks/usePWA';
import { useTranslation } from 'react-i18next';

interface DashboardStats {
  totalOrders: number;
  dailyRevenue: number;
  totalEarnings: number;
  activeOrders: number;
  paidOrders: number;
}

interface RecentOrder {
  id: string;
  invoice_code: string;
  total_amount: number;
  status: string;
  created_at: string;
}

interface RecentNokosOrder {
  id: string;
  service: string;
  country: string;
  phone: string;
  status: 'PENDING' | 'RECEIVED' | 'CANCELED' | 'TIMEOUT' | 'FINISHED' | 'BANNED';
  otp: string | null;
  price_idr: number;
  created_at: string;
}

// ── Fetch helper — pure async fn so React Query can cache it ──────────────────
async function fetchDashboardStats(userId: string, userEmail: string | undefined) {
  // Orders query
  let query = supabase
    .from('orders')
    .select('id, invoice_code, total_amount, final_amount, status, created_at, expires_at')
    .order('created_at', { ascending: false });

  if (userEmail && userId) {
    query = query.or(`customer_email.eq.${userEmail},user_id.eq.${userId}`);
  } else if (userEmail) {
    query = query.eq('customer_email', userEmail);
  } else {
    query = query.eq('user_id', userId);
  }

  // Affiliate earnings
  const [{ data: orders }, { data: voucher }] = await Promise.all([
    query,
    supabase.from('vouchers').select('code').eq('affiliate_user_id', userId).maybeSingle(),
  ]);

  let totalEarnings = 0;
  if (voucher?.code) {
    const { data: commissions } = await supabase
      .from('commissions')
      .select('amount')
      .eq('voucher_code', voucher.code)
      .in('status', ['approved', 'paid']);
    totalEarnings = commissions?.reduce((sum, c) => sum + c.amount, 0) || 0;
  }

  const now = new Date();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const processedOrders = (orders || []).map(order => {
    if (order.status === 'pending' && order.expires_at && now > new Date(order.expires_at)) {
      return { ...order, status: 'expired' };
    }
    return order;
  });

  const paidOrders = processedOrders.filter(o => o.status === 'paid' || o.status === 'completed');
  const activeOrders = processedOrders.filter(o => o.status === 'pending');
  const dailyRevenue = paidOrders
    .filter(o => new Date(o.created_at) >= today)
    .reduce((sum, o) => sum + ((o as any).final_amount || o.total_amount), 0);

  return {
    stats: {
      totalOrders: processedOrders.length,
      dailyRevenue,
      totalEarnings,
      activeOrders: activeOrders.length,
      paidOrders: paidOrders.length,
    } satisfies DashboardStats,
    recentOrders: processedOrders.slice(0, 5) as RecentOrder[],
  };
}

// WhatsApp Data Collection Banner - Not OTP verification, just for contact data
function WhatsAppDataBanner() {
  const { t } = useTranslation();
  const { user, profile, needsPhoneVerification, updateProfile, refreshProfile } = useAuth();
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [showBanner, setShowBanner] = useState(true);

  // Show banner if phone data is missing
  const shouldShow = needsPhoneVerification || !profile?.phone;

  if (!shouldShow || !showBanner) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!phone || phone.length < 10) {
      toast.error('Nomor WhatsApp minimal 10 digit');
      return;
    }

    // Format phone number
    const formattedPhone = phone.replace(/\s/g, '').replace(/^0/, '62');

    setLoading(true);
    try {
      const { error } = await updateProfile({ phone: formattedPhone });

      if (error) {
        toast.error('Gagal menyimpan nomor WhatsApp');
        return;
      }

      toast.success('Nomor WhatsApp berhasil disimpan!');
      await refreshProfile();
      setShowBanner(false);
    } catch (err) {
      toast.error('Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-gradient-to-r from-amber-500 to-orange-500 rounded-xl p-4 text-white relative overflow-hidden">
      {/* Decorative circles */}
      <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
      <div className="absolute bottom-0 left-0 w-16 h-16 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2" />

      <div className="relative">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
            <Info className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm">{t('dashboardPage.completeWhatsApp')}</h3>
            <p className="text-white/90 text-xs mt-1">
              {t('dashboardPage.completeWhatsAppDesc')}
            </p>

            <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
              <div className="flex-1 relative">
                <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  type="tel"
                  placeholder="81234567890"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="pl-9 h-10 bg-white/90 border-0 text-gray-900 placeholder:text-gray-400"
                  disabled={loading}
                />
              </div>
              <Button
                type="submit"
                disabled={loading}
                className="h-10 px-4 bg-white text-orange-600 hover:bg-white/90 font-medium"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Check className="w-4 h-4 mr-1" />
                    {t('dashboardPage.save')}
                  </>
                )}
              </Button>
            </form>
            <p className="text-white/70 text-xs mt-2">
              {t('dashboardPage.notOtp')}
            </p>
          </div>
          <button
            onClick={() => setShowBanner(false)}
            className="p-1.5 text-white/70 hover:text-white hover:bg-white/20 rounded-lg transition-colors flex-shrink-0"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DashboardOverview() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { totalBalance, usableBalance, reservedBalance, expiring7d, loading: coinLoading } = useCoinBalance(user?.id);
  const { data: checkinData, performing: checkinPerforming, performCheckin } = useCheckin(user?.id);
  const [showInstallCard, setShowInstallCard] = useState(true);
  const { isInstallable, isInstalled, promptInstall } = usePWA();

  // ── React Query for dashboard stats — caches across navigations ────────────
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-overview', user?.id],
    queryFn: () => fetchDashboardStats(user!.id, user?.email ?? undefined),
    enabled: !!user?.id,
    staleTime: 5 * 60_000,   // 5 min — data is fresh enough; realtime wallet/orders handle live updates
    refetchOnWindowFocus: false, // Avoid redundant Supabase reads on every tab switch
    // refetchInterval removed — 60s background polling generated 1 req/min per user for stale data.
    // Users can navigate away and back to get fresh data (staleTime handles this).
  });

  // ── Wallet balance via React Query too ────────────────────────────────────
  const { data: walletBalance = 0 } = useQuery({
    queryKey: ['wallet-balance', user?.id],
    queryFn: () => getWalletBalance(user!.id),
    enabled: !!user?.id,
    staleTime: 30_000,           // 30s — wallet changes are pushed via useWallet realtime
    refetchOnWindowFocus: false,
  });

  const stats = data?.stats ?? null;
  const recentOrders = data?.recentOrders ?? [];

  // ── Recent Nokos orders for overview ────────────────────────────────────
  const { data: recentNokosOrders = [] } = useQuery<RecentNokosOrder[]>({
    queryKey: ['dashboard-overview-nokos', user?.id],
    queryFn: async () => {
      // Use allSettled so a missing/erroring table doesn't kill the whole query.
      // e.g. if nokosapi_orders hasn't been migrated yet, we still show 5sim orders.
      const [fivesimResult, nokosapiResult] = await Promise.allSettled([
        supabase
          .from('nokos_orders')
          .select('id, service, country, phone, status, otp, price_idr, created_at')
          .eq('user_id', user!.id)
          .order('created_at', { ascending: false })
          .limit(5),
        supabase
          .from('nokosapi_orders')
          .select('id, service, country, phone, status, otp, price_idr, created_at')
          .eq('user_id', user!.id)
          .order('created_at', { ascending: false })
          .limit(5),
      ]);

      // Graceful fallback: use whatever succeeded
      const fivesimData =
        fivesimResult.status === 'fulfilled' ? (fivesimResult.value.data || []) : [];
      const nokosapiData =
        nokosapiResult.status === 'fulfilled' ? (nokosapiResult.value.data || []) : [];

      if (fivesimResult.status === 'rejected') {
        console.warn('[DashboardOverview] nokos_orders fetch failed:', fivesimResult.reason);
      }
      if (nokosapiResult.status === 'rejected') {
        console.warn('[DashboardOverview] nokosapi_orders fetch failed:', nokosapiResult.reason);
      }

      const all = [...fivesimData, ...nokosapiData];
      all.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      return all.slice(0, 5) as RecentNokosOrder[];
    },
    enabled: !!user?.id,
    staleTime: 60_000,           // 60s — overview doesn't need instant nokos updates
    refetchOnWindowFocus: false,
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">
            Pending
          </span>
        );
      case 'paid':
      case 'completed':
        return (
          <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
            Paid
          </span>
        );
      case 'expired':
        return (
          <span className="px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">
            Expired
          </span>
        );
      default:
        return (
          <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
            {status}
          </span>
        );
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>Dashboard Overview | Zuxop Store</title>
        <meta name="description" content="Kelola pesanan, saldo, dan aktivitas akun Zuxop Anda di dashboard." />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="space-y-5">
        {/* Welcome */}
        <div className="pb-2">
          <h1 className="font-heading text-xl font-bold text-gray-900 dark:text-white">
            {t('dashboardPage.welcome')}
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm">
            {t('dashboardPage.welcomeSubtitle')}
          </p>
        </div>

        {/* Install App CTA */}
        {isInstallable && !isInstalled && showInstallCard && (
          <div className="bg-gradient-to-r from-violet-500 to-purple-600 rounded-xl p-4 text-white relative overflow-hidden">
            {/* Decorative circles */}
            <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
            <div className="absolute bottom-0 left-0 w-16 h-16 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2" />

            <div className="relative flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1">
                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm">{t('dashboardPage.installApp')}</h3>
                  <p className="text-white/80 text-xs">{t('dashboardPage.installAppDesc')}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={async () => {
                    const success = await promptInstall();
                    if (success) setShowInstallCard(false);
                  }}
                  className="px-4 py-2 bg-white text-violet-600 rounded-lg text-sm font-semibold hover:bg-white/90 transition-colors flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  Install
                </button>
                <button
                  onClick={() => setShowInstallCard(false)}
                  className="p-2 text-white/70 hover:text-white hover:bg-white/20 rounded-lg transition-colors"
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* WhatsApp Data Collection Banner */}
        <WhatsAppDataBanner />

        {/* Quick Actions */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Link
              to="/products"
              className="bg-[#685AFF] rounded-xl p-4 text-white hover:bg-[#574AE2] transition-all flex items-center gap-3"
            >
              <div className="flex-1">
                <h3 className="font-heading font-semibold text-sm">{t('dashboardPage.orderProducts')}</h3>
                <p className="text-white/80 text-xs mt-0.5">{t('dashboardPage.viewCatalog')}</p>
              </div>
              <Package className="w-8 h-8 opacity-80" />
            </Link>

            <Link
              to="/nokos"
              className="bg-indigo-500 rounded-xl p-4 text-white hover:bg-indigo-600 transition-all flex items-center gap-3"
            >
              <div className="flex-1">
                <h3 className="font-heading font-semibold text-sm">Order Nokos</h3>
                <p className="text-white/80 text-xs mt-0.5">Nomor virtual OTP</p>
              </div>
              <Phone className="w-8 h-8 opacity-80" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Affiliate Program */}
            <Link
              to="/dashboard/affiliate"
              className="bg-emerald-500 rounded-xl p-4 text-white hover:bg-emerald-600 transition-all flex items-center gap-3"
            >
              <div className="flex-1">
                <h3 className="font-heading font-semibold text-sm">{t('dashboardPage.affiliateProgram')}</h3>
                <p className="text-white/80 text-xs mt-0.5">{t('dashboardPage.getCommission')}</p>
              </div>
              <TrendingUp className="w-8 h-8 opacity-80" />
            </Link>

            {/* Daily Check-in */}
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#685AFF] to-purple-600 flex items-center justify-center flex-shrink-0">
                    {checkinData?.checkedToday ? (
                      <CheckCircle className="w-5 h-5 text-white" />
                    ) : (
                      <Gift className="w-5 h-5 text-white" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-heading font-semibold text-sm text-gray-900 dark:text-white">Daily Check-in</h3>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <Flame className="w-3 h-3 text-orange-500" />
                      <span className="text-xs text-muted-foreground">
                        Streak: {checkinData?.currentStreak || 0} hari
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {checkinData?.checkedToday ? (
                    <Link
                      to="/dashboard/checkin"
                      className="p-2 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-lg text-xs font-medium"
                      title="Sudah Check-in ✓"
                    >
                      <CheckCircle className="w-4 h-4" />
                    </Link>
                  ) : (
                    <button
                      onClick={async () => {
                        const result = await performCheckin();
                        if (result?.success) {
                          toast.success(`🎉 +${result.coins_earned} ZUX Coin! Streak: ${result.streak} hari`);
                        }
                      }}
                      disabled={checkinPerforming}
                      className="p-2 bg-[#685AFF] hover:bg-[#574AE2] text-white rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
                      title="Check-in"
                    >
                      {checkinPerforming ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Gift className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  <Link
                    to="/dashboard/checkin"
                    className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                  >
                    <ArrowRight className="w-4 h-4 text-muted-foreground" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { icon: ShoppingBag, label: t('dashboardPage.totalOrders'), value: stats?.totalOrders || 0, color: "text-[#685AFF]", bg: "bg-[#EEF0FF] dark:bg-[#685AFF]/10" },
            { icon: DollarSign, label: t('dashboardPage.dailySpending'), value: formatPrice(stats?.dailyRevenue || 0), color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/10" },
            { icon: Wallet, label: "Affiliate", value: formatPrice(stats?.totalEarnings || 0), color: "text-purple-600", bg: "bg-purple-50 dark:bg-purple-900/10" },
            { icon: Clock, label: t('dashboardPage.pending'), value: stats?.activeOrders || 0, color: "text-amber-600", bg: "bg-amber-50 dark:bg-amber-900/10" },
          ].map(({ icon: Icon, label, value, color, bg }) => (
            <div key={label} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center flex-shrink-0`}>
                  <Icon className={`w-4 h-4 ${color}`} />
                </div>
                <div className="min-w-0">
                  <p className="font-heading font-bold text-gray-900 dark:text-white text-sm truncate">{value}</p>
                  <p className="text-[10px] text-gray-500">{label}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* ZUXPay and ZUX Coin Balance */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* ZUXPay Balance Card */}
          <div className="bg-gradient-to-br from-[#685AFF] to-[#574AE2] rounded-xl p-5 text-white">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <p className="text-white/70 text-xs">ZUXPay Balance</p>
                <p className="text-xl font-bold font-heading">{formatPrice(walletBalance)}</p>
              </div>
            </div>
            <Link
              to="/dashboard/wallet"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 rounded-lg text-xs font-medium transition-colors"
            >
              Top Up
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* ZUX Coin Balance Card */}
          <CoinBalanceCard
            balance={totalBalance}
            usable={usableBalance}
            reserved={reservedBalance}
            expiring7d={expiring7d}
            loading={coinLoading}
          />
        </div>

        {/* Recent Orders */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
          <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
            <h2 className="font-heading font-semibold text-sm text-gray-900 dark:text-white">{t('dashboardPage.recentOrders')}</h2>
            <Link
              to="/dashboard/orders"
              className="text-xs text-[#685AFF] hover:underline flex items-center gap-1"
            >
              {t('dashboardPage.viewAll')}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <div className="p-6 text-center">
              <ShoppingBag className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="text-gray-500 text-sm">{t('dashboardPage.noOrders')}</p>
              <Link
                to="/products"
                className="inline-block mt-2 text-xs text-[#685AFF] hover:underline"
              >
                {t('dashboardPage.startShopping')}
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {recentOrders.slice(0, 5).map((order) => (
                <Link
                  key={order.id}
                  to={`/invoice/${order.invoice_code}`}
                  className="flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                >
                  <div>
                    <p className="font-mono font-semibold text-gray-900 dark:text-white text-sm">
                      {order.invoice_code}
                    </p>
                    <p className="text-[10px] text-gray-500">
                      {new Date(order.created_at).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-900 dark:text-white text-sm">
                      {formatPrice(order.total_amount)}
                    </p>
                    {getStatusBadge(order.status)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Nokos Orders */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
          <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
                <Phone className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
              </div>
              <h2 className="font-heading font-semibold text-sm text-gray-900 dark:text-white">
                Riwayat Nomor Virtual
              </h2>
            </div>
            <Link
              to="/dashboard/orders"
              className="text-xs text-[#685AFF] hover:underline flex items-center gap-1"
            >
              Lihat Semua
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentNokosOrders.length === 0 ? (
            <div className="p-6 text-center">
              <Phone className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="text-gray-500 text-sm">Belum ada order nomor virtual</p>
              <Link
                to="/nokos"
                className="inline-block mt-2 text-xs text-[#685AFF] hover:underline"
              >
                Beli Nomor Virtual
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {recentNokosOrders.map((order) => {
                const statusConfig: Record<string, { label: string; cls: string }> = {
                  PENDING: { label: 'Menunggu', cls: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400' },
                  RECEIVED: { label: 'Aktif', cls: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' },
                  FINISHED: { label: 'Selesai', cls: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' },
                  CANCELED: { label: 'Batal', cls: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' },
                  TIMEOUT: { label: 'Kadaluarsa', cls: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' },
                  BANNED: { label: 'Diblokir', cls: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' },
                };
                const sc = statusConfig[order.status] ?? { label: order.status, cls: 'bg-gray-100 text-gray-800' };

                return (
                  <Link
                    key={order.id}
                    to="/nokos/riwayat"
                    className="flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-violet-50 dark:bg-violet-900/20 flex items-center justify-center flex-shrink-0">
                        <Phone className="w-4 h-4 text-violet-500" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 dark:text-white capitalize truncate">
                          {order.service}
                          <span className="text-gray-400 font-normal text-xs ml-1 normal-case">· {order.country}</span>
                        </p>
                        <p className="font-mono text-[11px] text-gray-500 truncate">
                          {order.phone || '—'}
                          {order.otp && (
                            <span className="ml-2 text-green-600 font-bold">OTP: {order.otp}</span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0 ml-3">
                      <p className="text-sm font-semibold text-gray-900 dark:text-white">
                        {formatPrice(order.price_idr)}
                      </p>
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium mt-0.5 ${sc.cls}`}>
                        {sc.label}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
