import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { formatPrice } from '@/data/products';
import { toast } from 'sonner';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ShoppingCart, DollarSign, Package, TrendingUp, TrendingDown,
  Clock, CheckCircle, XCircle, Loader2, ArrowRight, Wallet,
  Phone, RefreshCw, Users, AlertCircle, BarChart3, Zap,
  Activity, CreditCard,
} from 'lucide-react';
import { SearchInsightsWidget } from '@/features/admin/components/SearchInsightsWidget';
import AppIcon from '@/shared/components/AppIcon';

// ─── Types ────────────────────────────────────────────────────────────────────
interface DashboardStats {
  todayOrders: number; todayRevenue: number; todayProfit: number;
  todayTopups: number; todayTopupAmount: number;
  todaySubsRevenue: number; todaySubsProfit: number;
  totalUsers: number; pendingOrders: number; paidOrders: number; expiredOrders: number;
  nokosRevenue: number; nokosModal: number; nokosProfit: number;
  nokosOrdersSuccess: number; nokosOrdersPending: number;
  nokosOrdersFailed: number; nokosOrdersTotal: number;
}

interface OrderItem {
  product_name?: string; name?: string; slug?: string;
  quantity?: number; price?: number;
}

interface RecentOrder {
  id: string; invoice_code: string; customer_name: string;
  total_amount: number; final_amount?: number; status: string;
  created_at: string; items?: OrderItem[]; payment_method?: string;
}

// ─── Status badge (light-only) ────────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { label: string; dot: string; badge: string }> = {
  pending:               { label: 'Pending',    dot: 'bg-amber-400',   badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  awaiting_confirmation: { label: 'Konfirmasi', dot: 'bg-blue-400',    badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  paid:                  { label: 'Paid',       dot: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  completed:             { label: 'Selesai',    dot: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  expired:               { label: 'Expired',    dot: 'bg-red-400',     badge: 'bg-red-50 text-red-700 border-red-200' },
  cancelled:             { label: 'Batal',      dot: 'bg-slate-400',   badge: 'bg-slate-100 text-slate-600 border-slate-200' },
  refunded:              { label: 'Refund',     dot: 'bg-violet-400',  badge: 'bg-violet-50 text-violet-700 border-violet-200' },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, dot: 'bg-slate-400', badge: 'bg-slate-100 text-slate-600 border-slate-200' };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium border ${cfg.badge}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}


// ─── KPI Card ─────────────────────────────────────────────────────────────────
interface KpiCardProps {
  title: string; value: string | number; sub?: string;
  icon: typeof ShoppingCart; accentColor: string; iconBg: string;
  trend?: 'up' | 'down';
}

function KpiCard({ title, value, sub, icon: Icon, accentColor, iconBg, trend }: KpiCardProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex shadow-sm hover:shadow-md transition-shadow">
      <div className={`w-1 ${accentColor} flex-shrink-0`} />
      <div className="flex-1 p-4 min-w-0">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className={`w-9 h-9 rounded-xl ${iconBg} flex items-center justify-center flex-shrink-0`}>
            <Icon className="w-4 h-4 text-white" />
          </div>
          {trend && (
            <span className={`flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded-full ${
              trend === 'up' ? 'text-emerald-700 bg-emerald-50' : 'text-red-600 bg-red-50'
            }`}>
              {trend === 'up' ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            </span>
          )}
        </div>
        <p className="text-xl font-bold text-slate-900 leading-tight truncate">{value}</p>
        <p className="text-xs font-medium text-slate-500 mt-0.5 truncate">{title}</p>
        {sub && <p className="text-[11px] text-slate-400 mt-0.5 truncate">{sub}</p>}
      </div>
    </div>
  );
}

// ─── Data fetcher ─────────────────────────────────────────────────────────────
async function fetchAdminDashboardData(): Promise<{ stats: DashboardStats; recentOrders: RecentOrder[] }> {
  const today    = new Date(); today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);

  const [ordersRes, usersRes, recentRes, topupsRes, nokosRes, subsRes, cogsRes] = await Promise.all([
    supabase.from('orders').select('id, final_amount, status')
      .gte('created_at', today.toISOString()).lt('created_at', tomorrow.toISOString()),
    supabase.from('profiles').select('*', { count: 'exact', head: true }),
    supabase.from('orders')
      .select('id, invoice_code, customer_name, total_amount, final_amount, status, created_at, items, payment_method')
      .order('created_at', { ascending: false }).limit(8),
    supabase.from('wallet_topups').select('id, amount').eq('status', 'approved')
      .gte('created_at', today.toISOString()).lt('created_at', tomorrow.toISOString()),
    // Fetch nokos orders from BOTH providers in parallel
    Promise.all([
      supabase.from('nokos_orders').select('id, price_idr, price_usd, status, refunded_at')
        .gte('created_at', today.toISOString()).lt('created_at', tomorrow.toISOString()),
      supabase.from('nokosapi_orders').select('id, price_idr, cost_idr, status, refunded_at')
        .gte('created_at', today.toISOString()).lt('created_at', tomorrow.toISOString()),
    ]),
    supabase.from('subscription_requests').select('id, amount, cost_price').eq('status', 'approved')
      .gte('created_at', today.toISOString()).lt('created_at', tomorrow.toISOString()),
    supabase.rpc('get_cogs_for_period', { p_start: today.toISOString(), p_end: tomorrow.toISOString() }),
  ]);

  const todayOrders     = ordersRes.data || [];
  const paidOrders      = todayOrders.filter((o: any) => ['paid', 'completed'].includes(o.status));
  const todayRevenue    = paidOrders.reduce((s: number, o: any) => s + (o.final_amount || 0), 0);
  const todayCogs       = cogsRes.error ? 0 : ((cogsRes.data as number) || 0);
  const topups          = topupsRes.data || [];
  const subs            = subsRes.data || [];
  const subsRevenue     = subs.reduce((s: number, x: any) => s + (x.amount || 0), 0);
  const subsCost        = subs.reduce((s: number, x: any) => s + (x.cost_price || 0), 0);
  const IDR_RATE        = 16000;
  // nokosRes is [fivesimResult, nokosapiResult] — merge both
  const [nokos5simRes, nokosapiRes2] = nokosRes as [any, any];
  const allNokos = [
    ...(nokos5simRes.data || []),
    ...(nokosapiRes2.data || []).map((o: any) => ({
      ...o,
      // nokosapi_orders has cost_idr instead of price_usd — convert for modal calc
      price_usd: (o.cost_idr || 0) / IDR_RATE,
    })),
  ];
  const nokosOK         = allNokos.filter((o: any) => ['FINISHED', 'RECEIVED'].includes(o.status) && !o.refunded_at);
  const nokosRevenue    = nokosOK.reduce((s: number, o: any) => s + (o.price_idr || 0), 0);
  const nokosModal      = nokosOK.reduce((s: number, o: any) => s + ((o.price_usd || 0) * IDR_RATE), 0);

  return {
    stats: {
      todayOrders: todayOrders.length, todayRevenue,
      todayProfit: todayRevenue - todayCogs,
      todayTopups: topups.length,
      todayTopupAmount: topups.reduce((s: number, t: any) => s + (t.amount || 0), 0),
      todaySubsRevenue: subsRevenue, todaySubsProfit: subsRevenue - subsCost,
      totalUsers: usersRes.count || 0,
      pendingOrders:  todayOrders.filter((o: any) => o.status === 'pending').length,
      paidOrders:     paidOrders.length,
      expiredOrders:  todayOrders.filter((o: any) => o.status === 'expired').length,
      nokosRevenue, nokosModal, nokosProfit: nokosRevenue - nokosModal,
      nokosOrdersSuccess: nokosOK.length,
      nokosOrdersPending: allNokos.filter((o: any) => o.status === 'PENDING').length,
      nokosOrdersFailed:  allNokos.filter((o: any) => ['CANCELED','TIMEOUT','BANNED'].includes(o.status) || o.refunded_at).length,
      nokosOrdersTotal:   allNokos.length,
    },
    recentOrders: (recentRes.data || []) as RecentOrder[],
  };
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const queryClient = useQueryClient();

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey:  ['admin-dashboard'],
    queryFn:   fetchAdminDashboardData,
    staleTime: 60_000,
    gcTime:    5 * 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const handleRefresh = useCallback(async () => {
    await refetch();
    toast.success('Dashboard diperbarui');
  }, [refetch]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3 bg-slate-50">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-violet-700 flex items-center justify-center shadow-lg">
          <Loader2 className="w-6 h-6 animate-spin text-white" />
        </div>
        <p className="text-sm text-slate-500">Memuat dashboard...</p>
      </div>
    );
  }

  const s = data?.stats;
  const orders = data?.recentOrders || [];
  if (!s) return null;

  const todayDate = new Date().toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  return (
    <div className="space-y-5 bg-slate-50 min-h-screen pb-6">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400"></span>
            <span className="text-xs text-emerald-600 font-semibold">Live</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">{todayDate}</p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={isRefetching}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-600 hover:border-primary hover:text-primary hover:shadow-sm transition-all disabled:opacity-50 shadow-sm"
        >
          <RefreshCw className={`w-4 h-4 ${isRefetching ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* ── KPI Row ─────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        <KpiCard title="Order Hari Ini" value={s.todayOrders}
          sub={`${s.paidOrders} paid · ${s.pendingOrders} pending`}
          icon={ShoppingCart} accentColor="bg-blue-500" iconBg="bg-blue-500" trend="up" />
        <KpiCard title="Revenue" value={formatPrice(s.todayRevenue)}
          sub="Produk + Subs + Nokos"
          icon={DollarSign} accentColor="bg-emerald-500" iconBg="bg-emerald-500" trend="up" />
        <KpiCard title="Profit" value={formatPrice(s.todayProfit)}
          sub={s.todayProfit >= 0 ? 'Revenue − Modal' : '⚠️ Rugi'}
          icon={BarChart3}
          accentColor={s.todayProfit >= 0 ? 'bg-teal-500' : 'bg-red-500'}
          iconBg={s.todayProfit >= 0 ? 'bg-teal-500' : 'bg-red-500'}
          trend={s.todayProfit >= 0 ? 'up' : 'down'} />
        <KpiCard title="Top Up" value={`${s.todayTopups}×`}
          sub={formatPrice(s.todayTopupAmount)}
          icon={CreditCard} accentColor="bg-orange-500" iconBg="bg-orange-500" />
        <KpiCard title="Subscription" value={formatPrice(s.todaySubsRevenue)}
          sub={`Profit: ${formatPrice(s.todaySubsProfit)}`}
          icon={Package} accentColor="bg-amber-500" iconBg="bg-amber-500" />
      </div>

      {/* ── Status row + Total Users ─────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Pending',     val: s.pendingOrders, color: 'text-amber-700',   bg: 'bg-amber-50',   border: 'border-amber-200', Icon: Clock,        iconBg: 'bg-amber-100' },
          { label: 'Paid',        val: s.paidOrders,    color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', Icon: CheckCircle, iconBg: 'bg-emerald-100' },
          { label: 'Expired',     val: s.expiredOrders, color: 'text-red-700',     bg: 'bg-red-50',     border: 'border-red-200',     Icon: XCircle,     iconBg: 'bg-red-100' },
          { label: 'Total Users', val: s.totalUsers,    color: 'text-slate-700',   bg: 'bg-white',      border: 'border-slate-200',   Icon: Users,       iconBg: 'bg-slate-100' },
        ].map(({ label, val, color, bg, border, Icon, iconBg }) => (
          <div key={label} className={`${bg} ${border} border rounded-2xl p-4 flex items-center gap-3 shadow-sm`}>
            <div className={`w-10 h-10 rounded-xl ${iconBg} flex items-center justify-center flex-shrink-0`}>
              <Icon className={`w-5 h-5 ${color}`} />
            </div>
            <div>
              <p className={`text-2xl font-bold ${color} leading-none`}>{val.toLocaleString()}</p>
              <p className={`text-xs font-medium ${color} opacity-70 mt-0.5`}>{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Nokos + Summary ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Nokos card */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-700 flex items-center justify-center shadow-sm">
                <Phone className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Nokos (Virtual Number)</h3>
                <p className="text-xs text-slate-400">{s.nokosOrdersTotal} order hari ini</p>
              </div>
            </div>
            <Link to="/admin/nokos" className="text-xs text-primary font-medium flex items-center gap-1 hover:opacity-80">
              Detail <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-2 mb-4">
            {[
              { label: 'Berhasil', val: s.nokosOrdersSuccess, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
              { label: 'Pending',  val: s.nokosOrdersPending,  cls: 'bg-amber-50 text-amber-700 border-amber-200' },
              { label: 'Gagal',    val: s.nokosOrdersFailed,   cls: 'bg-red-50 text-red-700 border-red-200' },
            ].map(({ label, val, cls }) => (
              <div key={label} className={`${cls} border rounded-xl p-3 text-center`}>
                <p className="text-2xl font-bold leading-none mb-1">{val}</p>
                <p className="text-xs opacity-80">{label}</p>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-100 pt-3 grid grid-cols-3 gap-2 text-center">
            {[
              { label: 'Revenue', val: formatPrice(s.nokosRevenue), cls: 'text-emerald-600' },
              { label: 'Modal',   val: formatPrice(s.nokosModal),   cls: 'text-slate-600' },
              { label: 'Profit',  val: formatPrice(s.nokosProfit),  cls: s.nokosProfit >= 0 ? 'text-emerald-600' : 'text-red-500' },
            ].map(({ label, val, cls }) => (
              <div key={label}>
                <p className={`text-sm font-bold ${cls}`}>{val}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Light summary card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
              <Activity className="w-4 h-4 text-white" />
            </div>
            <span className="text-sm font-semibold text-slate-900">Ringkasan Hari Ini</span>
          </div>
          <div className="space-y-3">
            {[
              { label: 'Total Revenue', val: formatPrice(s.todayRevenue + s.nokosRevenue), cls: 'text-emerald-600' },
              { label: 'Total Profit',  val: formatPrice(s.todayProfit + s.nokosProfit),   cls: (s.todayProfit + s.nokosProfit) >= 0 ? 'text-emerald-600' : 'text-red-500' },
              { label: 'Total Top Up',  val: formatPrice(s.todayTopupAmount),              cls: 'text-blue-600' },
              { label: 'Subscription', val: formatPrice(s.todaySubsRevenue),              cls: 'text-amber-600' },
            ].map(({ label, val, cls }) => (
              <div key={label} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
                <span className="text-xs text-slate-500">{label}</span>
                <span className={`text-sm font-bold ${cls}`}>{val}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-200 flex items-center justify-between">
            <span className="text-xs text-slate-500 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" /> Total Users
            </span>
            <span className="text-sm font-bold text-slate-900">{s.totalUsers.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* ── Recent Orders ────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">

        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-500 flex items-center justify-center">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <h2 className="font-semibold text-slate-900">Order Terbaru</h2>
            {orders.length > 0 && (
              <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                {orders.length}
              </span>
            )}
          </div>
          <Link
            to="/admin/orders"
            className="flex items-center gap-1 text-xs text-primary font-medium hover:opacity-80 transition-opacity"
          >
            Lihat Semua <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Desktop column headers */}
        {orders.length > 0 && (
          <div className="hidden md:grid md:grid-cols-[48px_1fr_120px_100px_110px] items-center gap-4 px-5 py-2 bg-slate-50 border-b border-slate-100 text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
            <span />
            <span>Produk & Customer</span>
            <span className="text-center">Invoice</span>
            <span className="text-right">Jumlah</span>
            <span className="text-right">Status</span>
          </div>
        )}

        {orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 gap-3">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center">
              <ShoppingCart className="w-7 h-7 text-slate-400" />
            </div>
            <p className="text-slate-400 text-sm">Belum ada order hari ini</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {orders.map((order) => {
              const items      = order.items || [];
              const first      = items[0] || {};
              const name       = first.product_name || first.name || '—';
              const items2      = Array.isArray(order.items) ? order.items : [];
              const extraCount = items2.length - 1;
              const totalQty   = items2.reduce((n, i) => n + (i.quantity || 1), 0);
              const amount     = order.final_amount || order.total_amount;
              const time       = new Date(order.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
              const date       = new Date(order.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

              return (
                <Link
                  key={order.id}
                  to={`/admin/orders?id=${order.id}`}
                  className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50 transition-colors group"
                >
                  {/* App icon */}
                  <div className="relative flex-shrink-0">
                    <AppIcon item={first} size={40} />
                    {extraCount > 0 && (
                      <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-slate-700 text-white text-[9px] font-bold flex items-center justify-center border-2 border-white">
                        +{extraCount}
                      </span>
                    )}
                  </div>

                  {/* Product & customer */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900 truncate max-w-[200px] group-hover:text-primary transition-colors">
                        {name}
                      </span>
                      {totalQty > 1 && (
                        <span className="text-[11px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded font-mono">
                          ×{totalQty}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      <span className="text-[11px] text-slate-500 truncate max-w-[140px]">{order.customer_name}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-[11px] font-mono text-slate-400">{order.invoice_code}</span>
                      {order.payment_method && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="text-[11px] uppercase text-slate-400 hidden sm:inline">{order.payment_method}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Amount + status + time */}
                  <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                    <span className="text-sm font-bold text-slate-900">{formatPrice(amount)}</span>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={order.status} />
                      <span className="text-[10px] text-slate-400 hidden sm:inline whitespace-nowrap">
                        {date} {time}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Search Insights ─────────────────────────────────────────────────── */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-violet-400 inline-block" />
            Search Insights
          </h2>
          <span className="text-[10px] text-slate-400">Zero results = peluang tambah produk</span>
        </div>
        <SearchInsightsWidget days={7} />
      </div>

    </div>
  );
}
