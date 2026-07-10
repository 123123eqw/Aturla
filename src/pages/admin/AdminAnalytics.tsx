import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatPrice } from '@/data/products';
import { toast } from 'sonner';
import {
  TrendingUp, DollarSign, Users, Award,
  Wallet, Calendar, BarChart3, ShoppingBag, Phone,
  CreditCard, Loader2, RefreshCw, Package, CalendarRange,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar, Legend,
} from 'recharts';

// ─── Chart colours ────────────────────────────────────────────────────────────
const C = {
  grid:        '#e2e8f0',
  axis:        '#94a3b8',
  orders:      '#6366f1',
  nokos:       '#0ea5e9',
  topups:      '#10b981',
  subs:        '#f59e0b',
  profitProd:  '#06b6d4',
  profitNokos: '#8b5cf6',
  coins:       '#f97316',
};

const FmtTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 14px', fontSize: 12 }}>
      <p style={{ fontWeight: 600, marginBottom: 6, color: '#0f172a' }}>
        {new Date(label).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
      </p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.color, margin: '2px 0' }}>
          {p.name}: {p.dataKey === 'coins_earned'
            ? `${Number(p.value).toLocaleString('id-ID')} koin`
            : formatPrice(p.value)}
        </p>
      ))}
    </div>
  );
};

// ─── Types ────────────────────────────────────────────────────────────────────
interface Summary {
  orders_rev: number;
  nokos_rev: number;
  nokos_profit: number;
  topups_rev: number;
  subs_rev: number;
  total_rev: number;
  cogs: number;
  gross_profit: number;
  gross_margin: number;
  commission_total: number;
  commission_pending: number;
  net_profit: number;
  coins_circulating: number;
  today: number;
  this_week: number;
}
interface Stats {
  total_users: number;
  active_30d: number;
  total_orders: number;
  pending_orders: number;
  total_products: number;
  nokos_count: number;
  active_subs: number;
}
interface ChartPoint {
  date: string;
  orders: number;
  nokos: number;
  topups: number;
  subs: number;
  profit_product: number;
  profit_nokos: number;
  coins_earned: number;
}
interface TopProduct { name: string; qty: number; revenue: number; }

// ─── Range helpers ────────────────────────────────────────────────────────────
type RangeKey = 'today' | 'yesterday' | '7d' | '30d' | 'custom';
interface DateRange { from: string; to: string; }

const RANGE_LABELS: Record<RangeKey, string> = {
  today:     'Hari Ini',
  yesterday: 'Kemarin',
  '7d':      '7 Hari',
  '30d':     'Sebulan',
  custom:    'Custom',
};

function computeDateRange(range: RangeKey, custom: DateRange): { since: string; until: string } {
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const todayEnd   = new Date(); todayEnd.setHours(23, 59, 59, 999);

  if (range === 'today')
    return { since: todayStart.toISOString(), until: todayEnd.toISOString() };

  if (range === 'yesterday') {
    const yStart = new Date(todayStart); yStart.setDate(yStart.getDate() - 1);
    const yEnd   = new Date(todayStart); yEnd.setMilliseconds(-1);
    return { since: yStart.toISOString(), until: yEnd.toISOString() };
  }

  if (range === '7d')
    return { since: new Date(Date.now() - 7 * 86_400_000).toISOString(), until: todayEnd.toISOString() };

  if (range === '30d')
    return { since: new Date(Date.now() - 30 * 86_400_000).toISOString(), until: todayEnd.toISOString() };

  // custom
  const from = custom.from ? new Date(custom.from + 'T00:00:00') : new Date(Date.now() - 30 * 86_400_000);
  const to   = custom.to   ? new Date(custom.to   + 'T23:59:59') : new Date();
  return { since: from.toISOString(), until: to.toISOString() };
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function AdminAnalytics() {
  const [loading, setLoading]         = useState(true);
  const [range, setRange]             = useState<RangeKey>('30d');
  const [customRange, setCustomRange] = useState<DateRange>({ from: '', to: '' });
  const [showCustom, setShowCustom]   = useState(false);

  const [summary, setSummary]         = useState<Summary | null>(null);
  const [stats, setStats]             = useState<Stats | null>(null);
  const [chart, setChart]             = useState<ChartPoint[]>([]);
  const [profitChart, setProfitChart] = useState<ChartPoint[]>([]);
  const [topProds, setTopProds]       = useState<TopProduct[]>([]);

  // ── Core load — accepts explicit params to avoid stale-closure issues ───────
  const load = useCallback(async (
    activeRange: RangeKey  = range,
    activeCustom: DateRange = customRange,
  ) => {
    setLoading(true);
    try {
      const { since, until } = computeDateRange(activeRange, activeCustom);
      const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
      const weekStart  = new Date(todayStart); weekStart.setDate(weekStart.getDate() - weekStart.getDay());

      const [
        ordersR, nokosR, topupsR, subsR,
        commissionsR, cogsR,
        profilesR, productsR,
        coinsR, activeSubsR,
        profitChartR,
        cancelledOrdersR,
      ] = await Promise.all([
        supabase.from('orders')
          .select('id,final_amount,status,created_at,items,user_id')
          .gte('created_at', since).lte('created_at', until),
        // Fetch from both nokos providers
        Promise.all([
          supabase.from('nokos_orders')
            .select('id,price_idr,price_usd,status,created_at')
            .gte('created_at', since).lte('created_at', until),
          supabase.from('nokosapi_orders')
            .select('id,price_idr,cost_idr,status,created_at')
            .gte('created_at', since).lte('created_at', until),
        ]),
        supabase.from('wallet_topups')
          .select('id,amount,status,created_at')
          .gte('created_at', since).lte('created_at', until),
        supabase.from('subscription_requests')
          .select('id,amount,cost_price,status,created_at')
          .gte('created_at', since).lte('created_at', until),
        supabase.from('commissions').select('amount,status'),
        supabase.rpc('get_cogs_for_period', { p_start: since, p_end: until }),
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('products').select('id', { count: 'exact', head: true }),
        supabase.from('user_coins').select('balance'),
        supabase.from('pro_subscriptions')
          .select('id', { count: 'exact', head: true }).eq('status', 'active'),
        supabase.rpc('get_daily_profit_chart', { p_start: since, p_end: until }),
        supabase.from('orders')
          .select('id', { count: 'exact', head: true }).eq('status', 'cancelled'),
      ]);

      if (ordersR.error)  toast.error('Orders: '  + ordersR.error.message);
      if (topupsR.error)  toast.error('Topups: '  + topupsR.error.message);
      if (subsR.error)    toast.error('Subs: '    + subsR.error.message);

      // Merge both nokos providers — nokosR is now [fivesimRes, nokosapiRes]
      const [nokos5simR, nokosapiR] = nokosR as [any, any];
      if (nokos5simR.error) toast.error('Nokos (5SIM): ' + nokos5simR.error.message);
      if (nokosapiR.error)  console.warn('Nokos (NOKOS.ID):', nokosapiR.error.message);
      const IDR_RATE_NOKOS = 16000;
      const nokosAllData = [
        ...(nokos5simR.data || []),
        ...(nokosapiR.data || []).map((o: any) => ({
          ...o,
          // normalise cost: nokosapi stores cost_idr directly
          price_usd: (o.cost_idr || 0) / IDR_RATE_NOKOS,
        })),
      ];

      // ── Revenue ────────────────────────────────────────────────────────────
      const paidOrders    = (ordersR.data || []).filter((o: any) => ['paid', 'completed'].includes(o.status));
      const ordersRev     = paidOrders.reduce((s: number, o: any) => s + (o.final_amount || 0), 0);

      const nokosFinished = nokosAllData.filter((n: any) => ['FINISHED', 'RECEIVED'].includes(n.status));
      const nokosRev      = nokosFinished.reduce((s: number, n: any) => s + (n.price_idr || 0), 0);
      const nokosCost     = nokosFinished.reduce((s: number, n: any) => s + ((n.price_usd || 0) * IDR_RATE_NOKOS), 0);
      const nokosProfit   = nokosRev - nokosCost;

      const topupsRev = (topupsR.data || [])
        .filter(t => t.status === 'approved')
        .reduce((s, t) => s + (t.amount || 0), 0);

      const approvedSubs = (subsR.data || []).filter(s => s.status === 'approved');
      const subsRev      = approvedSubs.reduce((s, r) => s + (r.amount || 0), 0);

      const totalRev    = ordersRev + nokosRev + topupsRev + subsRev;
      const cogs        = (cogsR.error ? 0 : (cogsR.data as number)) || 0;
      const grossProfit = totalRev - cogs;

      const comms       = commissionsR.data || [];
      const commTotal   = comms.reduce((s, c) => s + (c.amount || 0), 0);
      const commPending = comms.filter(c => c.status === 'pending').reduce((s, c) => s + (c.amount || 0), 0);

      const todayRev = paidOrders
        .filter(o => new Date(o.created_at) >= todayStart)
        .reduce((s, o) => s + (o.final_amount || 0), 0);
      const weekRev = paidOrders
        .filter(o => new Date(o.created_at) >= weekStart)
        .reduce((s, o) => s + (o.final_amount || 0), 0);

      const coinsCirculating = (coinsR.data || []).reduce((s, c) => s + (c.balance || 0), 0);

      setSummary({
        orders_rev: ordersRev, nokos_rev: nokosRev, nokos_profit: nokosProfit,
        topups_rev: topupsRev, subs_rev: subsRev,
        total_rev: totalRev, cogs, gross_profit: grossProfit,
        gross_margin: totalRev > 0 ? (grossProfit / totalRev) * 100 : 0,
        commission_total: commTotal, commission_pending: commPending,
        net_profit: grossProfit - commTotal,
        coins_circulating: coinsCirculating,
        today: todayRev, this_week: weekRev,
      });

      // ── Stats ──────────────────────────────────────────────────────────────
      const allOrders = ordersR.data || [];
      const since30   = new Date(Date.now() - 30 * 86_400_000).toISOString();
      const active30  = new Set(
        allOrders.filter(o => o.created_at >= since30).map(o => o.user_id).filter(Boolean)
      ).size;

      setStats({
        total_users:    profilesR.count  || 0,
        active_30d:     active30,
        total_orders:   allOrders.length,
        pending_orders: cancelledOrdersR.count || 0,
        total_products: productsR.count  || 0,
        nokos_count:    nokosAllData.length,
        active_subs:    activeSubsR.count || 0,
      });

      // ── Chart data ─────────────────────────────────────────────────────────
      const map = new Map<string, ChartPoint>();
      const add = (iso: string, key: keyof Omit<ChartPoint, 'date'>, val: number) => {
        const d = iso.slice(0, 10);
        const e = map.get(d) || { date: d, orders: 0, nokos: 0, topups: 0, subs: 0, profit_product: 0, profit_nokos: 0, coins_earned: 0 };
        (e[key] as number) += val;
        map.set(d, e);
      };
      paidOrders.forEach(o => add(o.created_at, 'orders', o.final_amount || 0));
      nokosFinished.forEach(n => add(n.created_at, 'nokos', n.price_idr || 0));
      (topupsR.data || []).filter(t => t.status === 'approved').forEach(t => add(t.created_at, 'topups', t.amount || 0));
      (subsR.data   || []).filter(s => s.status === 'approved').forEach(s => add(s.created_at, 'subs',   s.amount || 0));

      if (!profitChartR.error && profitChartR.data) {
        for (const row of profitChartR.data as any[]) {
          const d = String(row.day).slice(0, 10);
          const e = map.get(d) || { date: d, orders: 0, nokos: 0, topups: 0, subs: 0, profit_product: 0, profit_nokos: 0, coins_earned: 0 };
          e.profit_product = Number(row.profit_product) || 0;
          e.profit_nokos   = Number(row.profit_nokos)   || 0;
          e.coins_earned   = Number(row.coins_earned)   || 0;
          map.set(d, e);
        }
      }

      const sorted = Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
      setChart(sorted);
      setProfitChart(sorted);

      // ── Top products ───────────────────────────────────────────────────────
      const pm = new Map<string, { qty: number; revenue: number }>();
      paidOrders.forEach(o => {
        let items: any[] = [];
        try {
          const raw = o.items;
          if (Array.isArray(raw)) items = raw;
          else if (typeof raw === 'string') {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) items = parsed;
          }
        } catch { /* skip malformed */ }
        items.forEach((item: any) => {
          const name  = item.product_name || item.name || 'Unknown';
          const qty   = item.quantity || 1;
          const price = item.price || item.product_price || 0;
          const e     = pm.get(name) || { qty: 0, revenue: 0 };
          pm.set(name, { qty: e.qty + qty, revenue: e.revenue + price * qty });
        });
      });
      setTopProds(
        Array.from(pm.entries())
          .map(([name, v]) => ({ name, ...v }))
          .sort((a, b) => b.revenue - a.revenue)
          .slice(0, 8),
      );
    } catch (err) {
      console.error(err);
      toast.error('Gagal memuat analytics');
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line

  // Load on mount & when preset range changes
  useEffect(() => {
    if (range !== 'custom') load(range, customRange);
  }, [range]); // eslint-disable-line

  // ── Range button handler ───────────────────────────────────────────────────
  const handleRangeClick = (r: RangeKey) => {
    if (r === 'custom') {
      setRange('custom');
      setShowCustom(true);
    } else {
      setShowCustom(false);
      setRange(r);
    }
  };

  // ── Apply custom date range ────────────────────────────────────────────────
  const applyCustom = () => {
    if (!customRange.from || !customRange.to) {
      toast.error('Pilih tanggal mulai dan akhir');
      return;
    }
    if (new Date(customRange.from) > new Date(customRange.to)) {
      toast.error('Tanggal mulai harus sebelum tanggal akhir');
      return;
    }
    setShowCustom(false);
    load('custom', customRange);
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="flex items-center justify-center h-96">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  );

  return (
    <div className="space-y-6">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Financial Analytics</h1>
          <p className="text-sm text-slate-500">Semua sumber pendapatan — data real dari database</p>
        </div>

        <div className="flex flex-col items-end gap-2">
          {/* Range buttons + Refresh */}
          <div className="flex items-center gap-2">
            <div className="flex bg-white border border-slate-200 rounded-lg p-1 gap-1 flex-wrap">
              {(['today', 'yesterday', '7d', '30d', 'custom'] as RangeKey[]).map(r => (
                <button
                  key={r}
                  onClick={() => handleRangeClick(r)}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                    range === r
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {r === 'custom' ? (
                    <span className="flex items-center gap-1">
                      <CalendarRange className="w-3.5 h-3.5" />
                      Custom
                    </span>
                  ) : RANGE_LABELS[r]}
                </button>
              ))}
            </div>
            <button
              onClick={() => load(range, customRange)}
              title="Refresh"
              className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {/* Custom date picker (shown when Custom is active) */}
          {showCustom && (
            <div className="flex flex-wrap items-end gap-2 bg-white border border-slate-200 rounded-xl p-3 shadow-md">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-slate-500 font-medium">Dari</label>
                <input
                  type="date"
                  value={customRange.from}
                  onChange={e => setCustomRange(v => ({ ...v, from: e.target.value }))}
                  className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <span className="text-slate-400 mb-1.5">—</span>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-slate-500 font-medium">Sampai</label>
                <input
                  type="date"
                  value={customRange.to}
                  min={customRange.from || undefined}
                  onChange={e => setCustomRange(v => ({ ...v, to: e.target.value }))}
                  className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <button
                onClick={applyCustom}
                className="px-4 py-1.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
              >
                Terapkan
              </button>
            </div>
          )}

          {/* Show active custom range label */}
          {range === 'custom' && customRange.from && customRange.to && !showCustom && (
            <p className="text-xs text-slate-500">
              {new Date(customRange.from).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
              {' '}—{' '}
              {new Date(customRange.to).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
            </p>
          )}
        </div>
      </div>

      {/* ── Revenue by Source ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Produk Digital',      value: summary?.orders_rev || 0, icon: Package,    bg: 'bg-indigo-50',  ic: 'text-indigo-600',  dot: 'bg-indigo-500' },
          { label: 'Nokos (No. Virtual)', value: summary?.nokos_rev  || 0, icon: Phone,      bg: 'bg-sky-50',     ic: 'text-sky-600',     dot: 'bg-sky-500' },
          { label: 'Top Up Wallet',       value: summary?.topups_rev || 0, icon: Wallet,     bg: 'bg-emerald-50', ic: 'text-emerald-600', dot: 'bg-emerald-500' },
          { label: 'Subscription Pro',    value: summary?.subs_rev   || 0, icon: CreditCard, bg: 'bg-amber-50',   ic: 'text-amber-600',   dot: 'bg-amber-500' },
        ].map(({ label, value, icon: Icon, bg, ic, dot }) => (
          <div key={label} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className={`w-10 h-10 rounded-lg ${bg} flex items-center justify-center`}>
                <Icon className={`w-5 h-5 ${ic}`} />
              </div>
              <span className={`w-2.5 h-2.5 rounded-full ${dot}`} />
            </div>
            <p className="text-xl font-bold text-slate-900">{formatPrice(value)}</p>
            <p className="text-xs text-slate-500 mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* ── Financial Summary Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Total Revenue',    value: formatPrice(summary?.total_rev          || 0), icon: DollarSign, bg: 'bg-green-50',  ic: 'text-green-700' },
          { label: 'Profit Nokos',     value: formatPrice(summary?.nokos_profit       || 0), icon: TrendingUp, bg: 'bg-sky-50',    ic: 'text-sky-700' },
          { label: 'Profit Produk',    value: formatPrice(summary?.gross_profit       || 0), icon: TrendingUp, bg: 'bg-cyan-50',   ic: 'text-cyan-700' },
          { label: 'Komisi Affiliate', value: formatPrice(summary?.commission_total   || 0), icon: Award,      bg: 'bg-purple-50', ic: 'text-purple-700' },
          { label: 'Coin Beredar',     value: `${(summary?.coins_circulating || 0).toLocaleString('id-ID')} koin`, icon: Wallet, bg: 'bg-blue-50', ic: 'text-blue-700' },
          { label: 'Revenue Hari Ini', value: formatPrice(summary?.today              || 0), icon: Calendar,   bg: 'bg-orange-50', ic: 'text-orange-700' },
        ].map(({ label, value, icon: Icon, bg, ic }) => (
          <div key={label} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center mb-3`}>
              <Icon className={`w-4 h-4 ${ic}`} />
            </div>
            <p className="text-lg font-bold text-slate-900 leading-tight">{value}</p>
            <p className="text-xs text-slate-500 mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-4">
        {[
          { label: 'Total Users',        value: stats?.total_users    || 0, icon: Users,       color: 'text-indigo-600' },
          { label: 'Active 30d',         value: stats?.active_30d     || 0, icon: Users,       color: 'text-sky-600' },
          { label: 'Total Orders',       value: stats?.total_orders   || 0, icon: ShoppingBag, color: 'text-emerald-600' },
          { label: 'Cancel Orders',      value: stats?.pending_orders || 0, icon: ShoppingBag, color: 'text-amber-600' },
          { label: 'Total Produk',       value: stats?.total_products || 0, icon: BarChart3,   color: 'text-purple-600' },
          { label: 'Nokos Orders',       value: stats?.nokos_count    || 0, icon: Phone,       color: 'text-sky-600' },
          { label: 'Total Subscription', value: stats?.active_subs    || 0, icon: CreditCard,  color: 'text-amber-600' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-slate-50 rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2 mb-1">
              <Icon className={`w-4 h-4 ${color}`} />
              <p className="text-xs text-slate-500">{label}</p>
            </div>
            <p className="text-2xl font-bold text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      {/* ── Revenue Trend Chart ── */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-primary" />
          Tren Pendapatan per Sumber
        </h3>
        {chart.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-slate-400 text-sm">Belum ada data</div>
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chart} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={C.grid} />
                <XAxis dataKey="date" stroke={C.grid} tick={{ fontSize: 11, fill: C.axis }}
                  tickFormatter={d => new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} />
                <YAxis stroke={C.grid} tick={{ fontSize: 11, fill: C.axis }} width={52}
                  tickFormatter={v => `${(v / 1_000_000).toFixed(1)}M`} />
                <Tooltip content={<FmtTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12, color: C.axis }} />
                <Line type="monotone" dataKey="orders" name="Produk"       stroke={C.orders} strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="nokos"  name="Nokos"        stroke={C.nokos}  strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="topups" name="Top Up"       stroke={C.topups} strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="subs"   name="Subscription" stroke={C.subs}   strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* ── Profit & Coin Chart ── */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900 mb-1 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-emerald-600" />
          Tren Profit & Coin Diterima User
        </h3>
        <p className="text-xs text-slate-400 mb-4">
          Profit Produk = Revenue − Modal · Profit Nokos = Harga IDR − (USD × 16.000) · Coin = total coin earn/cashback/bonus
        </p>
        {profitChart.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-slate-400 text-sm">Belum ada data</div>
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={profitChart} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={C.grid} />
                <XAxis dataKey="date" stroke={C.grid} tick={{ fontSize: 11, fill: C.axis }}
                  tickFormatter={d => new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} />
                <YAxis yAxisId="rp" stroke={C.grid} tick={{ fontSize: 11, fill: C.axis }} width={56}
                  tickFormatter={v => `${(v / 1_000_000).toFixed(1)}M`} />
                <YAxis yAxisId="coin" orientation="right" stroke={C.grid}
                  tick={{ fontSize: 11, fill: C.axis }} width={52}
                  tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}K` : String(v)} />
                <Tooltip content={<FmtTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12, color: C.axis }} />
                <Line yAxisId="rp"   type="monotone" dataKey="profit_product" name="Profit Produk" stroke={C.profitProd}  strokeWidth={2} dot={false} />
                <Line yAxisId="rp"   type="monotone" dataKey="profit_nokos"   name="Profit Nokos"  stroke={C.profitNokos} strokeWidth={2} dot={false} />
                <Line yAxisId="coin" type="monotone" dataKey="coins_earned"   name="Coin Diterima" stroke={C.coins}       strokeWidth={2} dot={false} strokeDasharray="4 2" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* ── Bottom Row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Top Products */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary" />
            Top Produk (Revenue)
          </h3>
          {topProds.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-slate-400 text-sm">Belum ada data</div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProds.slice(0, 6)} layout="vertical" margin={{ left: 0, right: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.grid} horizontal={false} />
                  <XAxis type="number" stroke={C.grid} tick={{ fontSize: 10, fill: C.axis }}
                    tickFormatter={v => `${(v / 1_000_000).toFixed(1)}M`} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 10, fill: C.axis }} stroke={C.grid} />
                  <Tooltip formatter={(v: number) => formatPrice(v)} contentStyle={{ fontSize: 12 }} />
                  <Bar dataKey="revenue" name="Revenue" fill={C.orders} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Profit Breakdown */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-primary" />
            Breakdown Keuangan
          </h3>
          <div className="space-y-4">
            {[
              { label: 'Total Revenue',    value: summary?.total_rev         || 0, pct: 100,                                                                              barCls: 'bg-green-500',  txtCls: 'text-green-700',  bold: true },
              { label: 'Harga Modal',      value: summary?.cogs              || 0, pct: summary?.total_rev ? (summary.cogs / summary.total_rev) * 100 : 0,               barCls: 'bg-red-400',    txtCls: 'text-red-600',    bold: false },
              { label: 'Profit Produk',    value: summary?.gross_profit      || 0, pct: summary?.gross_margin || 0,                                                      barCls: 'bg-cyan-500',   txtCls: 'text-cyan-700',   bold: false },
              { label: 'Komisi Affiliate', value: summary?.commission_total  || 0, pct: summary?.total_rev ? (summary.commission_total / summary.total_rev) * 100 : 0,   barCls: 'bg-purple-400', txtCls: 'text-purple-600', bold: false },
              { label: 'Net Profit',       value: summary?.net_profit        || 0, pct: summary?.total_rev ? Math.max(0, (summary.net_profit / summary.total_rev) * 100) : 0, barCls: 'bg-blue-500', txtCls: 'text-blue-700', bold: true },
            ].map(({ label, value, pct, barCls, txtCls, bold }) => (
              <div key={label}>
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-sm ${bold ? 'font-semibold text-slate-900' : 'text-slate-600'}`}>{label}</span>
                  <span className={`text-sm font-semibold ${txtCls}`}>{formatPrice(value)}</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2">
                  <div className={`${barCls} h-2 rounded-full`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
                </div>
              </div>
            ))}
            <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Profit Margin Produk</span>
                <span className="font-bold text-cyan-700">{(summary?.gross_margin || 0).toFixed(1)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Komisi Pending</span>
                <span className="font-bold text-purple-700">{formatPrice(summary?.commission_pending || 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Revenue Minggu Ini</span>
                <span className="font-bold text-green-700">{formatPrice(summary?.this_week || 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Revenue Hari Ini</span>
                <span className="font-bold text-green-700">{formatPrice(summary?.today || 0)}</span>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
