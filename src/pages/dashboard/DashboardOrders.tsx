import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth';
import { formatPrice } from '@/data/products';
import { useQuery } from '@tanstack/react-query';
import {
  ShoppingBag, Loader2, Search, ExternalLink,
  Clock, CheckCircle, XCircle, Filter, RefreshCw, Phone,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

// ── Types ─────────────────────────────────────────────────────────────────────
interface Order {
  id: string;
  invoice_code: string;
  total_amount: number;
  final_amount: number;
  discount_amount: number;
  voucher_code: string | null;
  status: string;
  created_at: string;
  expires_at: string | null;
  items: any[];
}

interface NokosOrder {
  id: string;
  service: string;
  country: string;
  operator: string;
  phone: string;
  status: 'PENDING' | 'RECEIVED' | 'CANCELED' | 'TIMEOUT' | 'FINISHED' | 'BANNED';
  price_idr: number;
  otp?: string;
  created_at: string;
  expires_at: string;
}

// ── Data fetchers ─────────────────────────────────────────────────────────────
async function fetchUserOrders(userId: string, userEmail?: string): Promise<Order[]> {
  let query = supabase
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  if (userEmail && userId) {
    query = query.or(`customer_email.eq.${userEmail},user_id.eq.${userId}`);
  } else if (userEmail) {
    query = query.eq('customer_email', userEmail);
  } else {
    query = query.eq('user_id', userId);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const now = new Date();
  const toExpire: string[] = [];
  const processed = (data || []).map((order: any) => {
    if (order.status === 'pending' && order.expires_at && now > new Date(order.expires_at)) {
      toExpire.push(order.id);
      return { ...order, status: 'expired' };
    }
    return order;
  }) as Order[];

  if (toExpire.length > 0) {
    supabase.from('orders').update({ status: 'expired' }).in('id', toExpire);
  }
  return processed;
}

async function fetchNokosUserOrders(userId: string): Promise<NokosOrder[]> {
  // Fetch from both providers in parallel and merge results
  const [fivesimRes, nokosapiRes] = await Promise.all([
    supabase
      .from('nokos_orders')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('nokosapi_orders')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  if (fivesimRes.error) console.warn('[DashboardOrders] nokos_orders error:', fivesimRes.error.message);
  if (nokosapiRes.error) console.warn('[DashboardOrders] nokosapi_orders error:', nokosapiRes.error.message);

  const fivesimOrders = (fivesimRes.data || []).map((o: any) => ({ ...o, _provider: '5sim' }));
  const nokosapiOrders = (nokosapiRes.data || []).map((o: any) => ({
    ...o,
    // nokosapi_orders uses activation_id instead of upstream_id — normalise
    upstream_id: o.upstream_id ?? o.activation_id ?? null,
    operator: o.server ? `nokos:${o.server}` : (o.operator ?? 'nokos:s2'),
    _provider: 'nokosapi',
  }));

  // Merge and sort by created_at desc
  const all = [...fivesimOrders, ...nokosapiOrders];
  all.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return all.slice(0, 50) as NokosOrder[];
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function DashboardOrders() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<'products' | 'nokos'>('products');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // ── React Query: product orders with polling instead of Realtime ─────────
  // Why polling instead of WebSocket:
  // - Orders rarely change after creation (pending → paid → expired flow is infrequent)
  // - 30s polling costs ~2 cheap SELECTs/min per user vs. 1 persistent WebSocket
  //   connection that counts against Supabase's 200 concurrent Realtime limit
  // - Manual refresh button gives users instant control without waiting for poll
  const { data: orders = [], isLoading: loading, refetch: refetchOrders } = useQuery({
    queryKey: ['user-orders', user?.id],
    queryFn: () => fetchUserOrders(user!.id, user?.email ?? undefined),
    enabled: !!user?.id,
    staleTime: 30_000,           // 30s — orders don't change frequently
    refetchInterval: 30_000,     // Poll every 30s when tab is visible
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  // ── React Query: nokos orders (lazy – only when tab is active) ───────────
  const { data: nokosOrders = [], isLoading: nokosLoading } = useQuery({
    queryKey: ['user-nokos-orders', user?.id],
    queryFn: () => fetchNokosUserOrders(user!.id),
    enabled: !!user?.id && activeTab === 'nokos',
    staleTime: 30_000,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  // ── Helpers ──────────────────────────────────────────────────────────────
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending': return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"><Clock className="w-3 h-3" />Pending</span>;
      case 'paid':
      case 'completed': return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"><CheckCircle className="w-3 h-3" />Paid</span>;
      case 'expired': return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"><XCircle className="w-3 h-3" />Expired</span>;
      default: return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">{status}</span>;
    }
  };

  const getNokosStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING': return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"><Clock className="w-3 h-3" />Menunggu</span>;
      case 'RECEIVED': return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"><CheckCircle className="w-3 h-3" />Aktif</span>;
      case 'FINISHED': return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"><CheckCircle className="w-3 h-3" />Selesai</span>;
      case 'CANCELED':
      case 'TIMEOUT':
      case 'BANNED': return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"><XCircle className="w-3 h-3" />{status === 'CANCELED' ? 'Dibatalkan' : status === 'TIMEOUT' ? 'Kadaluarsa' : 'Diblokir'}</span>;
      default: return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">{status}</span>;
    }
  };

  const filteredOrders = orders.filter((order) =>
    order.invoice_code.toLowerCase().includes(searchQuery.toLowerCase()) &&
    (statusFilter === 'all' || order.status === statusFilter)
  );

  // ── Render ───────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Helmet>
        <title>Riwayat Pesanan | Zuxop</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t('dashboardOrders.title')}</h1>
          <p className="text-slate-600 dark:text-slate-400">{t('dashboardOrders.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => refetchOrders()}
            className="flex items-center gap-2 px-3 py-1.5 text-sm border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            {t('dashboardOrders.refresh')}
          </button>
        </div>
      </div>

      {/* Tab Selector */}
      <div className="flex border-b border-slate-200 dark:border-slate-800">
        {(['products', 'nokos'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors flex items-center justify-center gap-2 ${activeTab === tab
              ? 'text-primary border-b-2 border-primary bg-primary/5'
              : 'text-slate-500 hover:text-slate-700'
              }`}
          >
            {tab === 'products' ? <ShoppingBag className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
            {tab === 'products' ? t('dashboardOrders.digitalProducts') : t('dashboardOrders.virtualNumbers')}
          </button>
        ))}
      </div>

      {/* Filters — products tab only */}
      {activeTab === 'products' && (
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder={t('dashboardOrders.searchInvoice')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
            >
              <option value="all">{t('dashboardOrders.allStatus')}</option>
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
              <option value="expired">Expired</option>
            </select>
          </div>
        </div>
      )}

      {/* ── Products Tab ───────────────────────────────────────────────────── */}
      {activeTab === 'products' ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          {filteredOrders.length === 0 ? (
            <div className="p-12 text-center">
              <ShoppingBag className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">{t('dashboardOrders.noOrders')}</h3>
              <p className="text-slate-500 mb-4">
                {searchQuery || statusFilter !== 'all' ? t('dashboardOrders.noOrdersFilter') : t('dashboardOrders.noOrdersYet')}
              </p>
              <Link to="/products" className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors">
                <ShoppingBag className="w-4 h-4" />{t('dashboardOrders.startShopping')}
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                    {['Invoice', 'Status', 'Total', 'Voucher', 'Tanggal', ''].map((h, i) => (
                      <th key={i} className={`px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider ${i === 5 ? 'text-right' : 'text-left'}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredOrders.map((order) => (
                    <tr
                      key={order.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="px-6 py-4 font-mono font-semibold text-slate-900 dark:text-white">{order.invoice_code}</td>
                      <td className="px-6 py-4">{getStatusBadge(order.status)}</td>
                      <td className="px-6 py-4">
                        <span className="font-semibold text-slate-900 dark:text-white">{formatPrice(order.final_amount || order.total_amount)}</span>
                        {order.discount_amount > 0 && <span className="block text-xs text-green-600">-{formatPrice(order.discount_amount)}</span>}
                      </td>
                      <td className="px-6 py-4">
                        {order.voucher_code
                          ? <span className="px-2 py-1 rounded bg-primary/10 text-primary text-xs font-mono">{order.voucher_code}</span>
                          : <span className="text-slate-400">-</span>}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-500">
                        {new Date(order.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Link to={`/invoice/${order.invoice_code}`} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                          {t('dashboardOrders.view')}<ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* ── Nokos Tab ───────────────────────────────────────────────────────── */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          {nokosLoading ? (
            <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
          ) : nokosOrders.length === 0 ? (
            <div className="p-12 text-center">
              <Phone className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">{t('dashboardOrders.noNokosOrders')}</h3>
              <p className="text-slate-500 mb-4">{t('dashboardOrders.noNokosYet')}</p>
              <Link to="/nokos" className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors">
                <Phone className="w-4 h-4" />{t('dashboardOrders.buyVirtualNumber')}
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                    {['Layanan', 'Nomor', 'Status', 'OTP', 'Harga', 'Tanggal', ''].map((h, i) => (
                      <th key={i} className={`px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider ${i === 6 ? 'text-right' : 'text-left'}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {nokosOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-6 py-4">
                        <span className="font-medium text-slate-900 dark:text-white capitalize">{order.service}</span>
                        <p className="text-xs text-slate-500">{order.country} • {order.operator}</p>
                      </td>
                      <td className="px-6 py-4 font-mono font-semibold text-slate-900 dark:text-white">{order.phone}</td>
                      <td className="px-6 py-4">{getNokosStatusBadge(order.status)}</td>
                      <td className="px-6 py-4">
                        {order.otp
                          ? <span className="font-mono font-bold text-green-600">{order.otp}</span>
                          : order.status === 'RECEIVED'
                            ? <span className="text-amber-600 text-sm">{t('dashboardOrders.waitingSms')}</span>
                            : <span className="text-slate-400">-</span>}
                      </td>
                      <td className="px-6 py-4 font-semibold text-slate-900 dark:text-white">{formatPrice(order.price_idr)}</td>
                      <td className="px-6 py-4 text-sm text-slate-500">
                        {new Date(order.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Link to="/nokos/riwayat" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                          {t('dashboardOrders.detail')}<ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
