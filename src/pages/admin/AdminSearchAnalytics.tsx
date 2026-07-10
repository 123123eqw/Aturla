/**
 * AdminSearchAnalytics
 * Dashboard for viewing search analytics, zero-result searches,
 * popular queries, and conversion funnel data.
 * This is revenue intelligence — zero-result = missed sales.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  getZeroResultSearches,
  getPopularSearches,
  getFunnelRates,
  type ZeroResultSearch,
  type PopularSearch,
  type FunnelRate,
} from '@/services/searchAnalytics.service';
import { getZeroResultActionLink } from '@/lib/nokos-query-detector';
import {
  Search,
  TrendingUp,
  AlertTriangle,
  BarChart3,
  RefreshCw,
  ExternalLink,
  Package,
  ArrowRight,
  Target,
  Zap,
  Eye,
  ShoppingCart,
  CreditCard,
  CheckCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Button } from '@/shared/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';

const DAYS_OPTIONS = [
  { value: '1', label: 'Hari Ini' },
  { value: '3', label: '3 Hari' },
  { value: '7', label: '7 Hari' },
  { value: '14', label: '14 Hari' },
  { value: '30', label: '30 Hari' },
];

const FUNNEL_ICONS: Record<string, React.ElementType> = {
  product_view: Eye,
  variant_select: Package,
  add_to_cart: ShoppingCart,
  checkout_start: Target,
  payment_select: CreditCard,
  payment_submit: Zap,
  order_created: ArrowRight,
  order_paid: CheckCircle,
};

const FUNNEL_COLORS: Record<string, string> = {
  product_view: 'bg-blue-500',
  variant_select: 'bg-indigo-500',
  add_to_cart: 'bg-violet-500',
  checkout_start: 'bg-purple-500',
  payment_select: 'bg-pink-500',
  payment_submit: 'bg-rose-500',
  order_created: 'bg-orange-500',
  order_paid: 'bg-green-500',
};

const FUNNEL_LABELS: Record<string, string> = {
  product_view: 'Lihat Produk',
  variant_select: 'Pilih Varian',
  add_to_cart: 'Tambah Keranjang',
  checkout_start: 'Mulai Checkout',
  payment_select: 'Pilih Pembayaran',
  payment_submit: 'Submit Bayar',
  order_created: 'Order Dibuat',
  order_paid: 'Order Lunas',
};

export default function AdminSearchAnalytics() {
  const [days, setDays] = useState(7);

  const { data: zeroResults = [], isLoading: loadingZero, refetch: refetchZero } = useQuery({
    queryKey: ['admin-zero-searches', days],
    queryFn: () => getZeroResultSearches(days, 20),
    staleTime: 2 * 60 * 1000,
  });

  const { data: popular = [], isLoading: loadingPopular, refetch: refetchPopular } = useQuery({
    queryKey: ['admin-popular-searches', days],
    queryFn: () => getPopularSearches(days, 20),
    staleTime: 2 * 60 * 1000,
  });

  const { data: funnel = [], isLoading: loadingFunnel, refetch: refetchFunnel } = useQuery({
    queryKey: ['admin-funnel', days],
    queryFn: () => getFunnelRates(days),
    staleTime: 2 * 60 * 1000,
  });

  const isLoading = loadingZero || loadingPopular || loadingFunnel;

  const handleRefresh = () => {
    refetchZero();
    refetchPopular();
    refetchFunnel();
  };

  // Funnel bar max width reference
  const maxFunnelCount = funnel.length > 0
    ? Math.max(...funnel.map(f => Number(f.unique_sessions)))
    : 1;

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-violet-600" />
            Search Analytics
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Revenue intelligence — zero results = produk yang perlu ditambahkan
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(days)} onValueChange={v => setDays(Number(v))}>
            <SelectTrigger className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DAYS_OPTIONS.map(o => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-1 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          {
            label: 'Zero-Result Queries',
            value: zeroResults.length,
            desc: 'Peluang produk baru',
            color: 'text-red-600',
            bg: 'bg-red-50',
            icon: AlertTriangle,
          },
          {
            label: 'Popular Searches',
            value: popular.length,
            desc: 'Queries teratas',
            color: 'text-blue-600',
            bg: 'bg-blue-50',
            icon: TrendingUp,
          },
          {
            label: 'Total Zero Searches',
            value: zeroResults.reduce((s, i) => s + Number(i.search_count), 0),
            desc: 'Total pencarian tak terjawab',
            color: 'text-orange-600',
            bg: 'bg-orange-50',
            icon: Search,
          },
          {
            label: 'Funnel Steps',
            value: funnel.length,
            desc: 'Steps tertracking',
            color: 'text-violet-600',
            bg: 'bg-violet-50',
            icon: Target,
          },
        ].map(stat => (
          <Card key={stat.label}>
            <CardContent className="py-4 px-4">
              <div className={`w-8 h-8 rounded-lg ${stat.bg} flex items-center justify-center mb-2`}>
                <stat.icon className={`w-4 h-4 ${stat.color}`} />
              </div>
              <div className={`text-2xl font-bold ${stat.color}`}>{stat.value.toLocaleString()}</div>
              <div className="text-xs font-medium text-gray-700 mt-0.5">{stat.label}</div>
              <div className="text-[10px] text-gray-400">{stat.desc}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Grid */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Zero-Result Searches — REVENUE OPPORTUNITY */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500" />
              Zero-Result Searches
              <span className="ml-auto text-xs font-normal text-gray-400 bg-red-50 text-red-500 px-2 py-0.5 rounded-full">
                {zeroResults.length} queries
              </span>
            </CardTitle>
            <p className="text-xs text-gray-500">
              Ini adalah produk yang dicari user tapi tidak ditemukan — tambahkan ke katalog!
            </p>
          </CardHeader>
          <CardContent>
            {loadingZero ? (
              <div className="space-y-2">
                {[1,2,3,4,5].map(i => (
                  <div key={i} className="h-9 bg-gray-50 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : zeroResults.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <Search className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">Belum ada data zero-result</p>
                <p className="text-xs mt-1">Tracking aktif setelah user melakukan pencarian</p>
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[400px] overflow-y-auto pr-1">
                {zeroResults.map((item: ZeroResultSearch, i) => {
                  const action = getZeroResultActionLink(item.query);
                  return (
                  <div
                    key={item.query}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-red-50/60 hover:bg-red-50 transition-colors group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[10px] text-red-300 font-mono w-5 flex-shrink-0 text-right">
                        {i + 1}.
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm text-gray-800 font-medium truncate">
                          "{item.query}"
                        </p>
                        <p className="text-[10px] text-gray-400">
                          {new Date(item.last_searched).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                          {action.isNokos && (
                            <span className="ml-1.5 text-violet-500 font-semibold bg-violet-50 px-1.5 py-0.5 rounded">
                              📱 nokos
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                      <span className="text-xs font-bold text-red-600 bg-red-100 px-2 py-0.5 rounded-full">
                        {Number(item.search_count)}×
                      </span>
                      <Link
                        to={action.href}
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1"
                        title={action.label}
                      >
                        <ExternalLink className={`w-3.5 h-3.5 ${action.isNokos ? 'text-violet-400 hover:text-violet-600' : 'text-red-400 hover:text-red-600'}`} />
                      </Link>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
            {zeroResults.length > 0 && (
              <div className="mt-3 pt-3 border-t flex items-center justify-between gap-2">
                <Link
                  to="/nokos/apps"
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-violet-600 hover:text-violet-700 bg-violet-50 hover:bg-violet-100 rounded-lg font-medium transition-colors"
                >
                  📱 Cek Nokos
                  <ArrowRight className="w-3 h-3" />
                </Link>
                <Link
                  to="/admin/products"
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-violet-600 hover:text-violet-700 font-medium transition-colors"
                >
                  <Package className="w-3.5 h-3.5" />
                  Tambah produk baru
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Popular Searches */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-500" />
              Popular Searches
              <span className="ml-auto text-xs font-normal bg-blue-50 text-blue-500 px-2 py-0.5 rounded-full">
                {days}d
              </span>
            </CardTitle>
            <p className="text-xs text-gray-500">
              Queries paling banyak dicari — pastikan produknya tersedia dan mudah ditemukan
            </p>
          </CardHeader>
          <CardContent>
            {loadingPopular ? (
              <div className="space-y-2">
                {[1,2,3,4,5].map(i => (
                  <div key={i} className="h-9 bg-gray-50 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : popular.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <TrendingUp className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">Belum ada data pencarian</p>
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[400px] overflow-y-auto pr-1">
                {popular.map((item: PopularSearch, i) => {
                  const isZeroResult = Number(item.avg_results) < 1;
                  return (
                    <div
                      key={item.query}
                      className={`flex items-center justify-between p-2.5 rounded-lg transition-colors ${
                        isZeroResult ? 'bg-orange-50/60 hover:bg-orange-50' : 'bg-blue-50/40 hover:bg-blue-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[10px] text-gray-300 font-mono w-5 flex-shrink-0 text-right">
                          {i + 1}.
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm text-gray-800 font-medium truncate">
                            "{item.query}"
                          </p>
                          <p className="text-[10px] text-gray-400">
                            avg {Number(item.avg_results).toFixed(0)} hasil
                            {isZeroResult && (
                              <span className="ml-1 text-orange-500 font-semibold">⚠ no results</span>
                            )}
                          </p>
                        </div>
                      </div>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${
                        isZeroResult ? 'bg-orange-100 text-orange-600' : 'bg-blue-100 text-blue-600'
                      }`}>
                        {Number(item.search_count)}×
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Conversion Funnel */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Target className="w-4 h-4 text-violet-500" />
            Conversion Funnel
            <span className="ml-auto text-xs font-normal text-gray-400">
              % dari product view
            </span>
          </CardTitle>
          <p className="text-xs text-gray-500">
            Identifikasi di mana user drop off dalam proses pembelian
          </p>
        </CardHeader>
        <CardContent>
          {loadingFunnel ? (
            <div className="space-y-3">
              {[1,2,3,4,5].map(i => (
                <div key={i} className="h-10 bg-gray-50 rounded animate-pulse" />
              ))}
            </div>
          ) : funnel.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <Target className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">Belum ada funnel data</p>
              <p className="text-xs mt-1">Data akan muncul setelah trackFunnelEvent dipanggil</p>
            </div>
          ) : (
            <div className="space-y-3">
              {funnel.map((step: FunnelRate) => {
                const Icon = FUNNEL_ICONS[step.event_name] || Target;
                const color = FUNNEL_COLORS[step.event_name] || 'bg-gray-400';
                const label = FUNNEL_LABELS[step.event_name] || step.event_name;
                const pct = Number(step.conversion_from_view);
                const width = maxFunnelCount > 0
                  ? Math.min((Number(step.unique_sessions) / maxFunnelCount) * 100, 100)
                  : 0;

                return (
                  <div key={step.event_name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <Icon className="w-3.5 h-3.5 text-gray-500" />
                        <span className="font-medium text-gray-700">{label}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-gray-500 font-mono">
                          {Number(step.unique_sessions).toLocaleString()} sessions
                        </span>
                        <span className={`font-bold tabular-nums min-w-[52px] text-right ${
                          pct >= 20 ? 'text-green-600' :
                          pct >= 10 ? 'text-yellow-600' :
                          'text-red-500'
                        }`}>
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2">
                      <div
                        className={`${color} h-2 rounded-full transition-all duration-500`}
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Implementation Note */}
      <div className="bg-violet-50 border border-violet-100 rounded-xl p-4 text-sm text-violet-700">
        <p className="font-semibold mb-1">📊 Cara Menggunakan Data Ini</p>
        <ul className="text-xs space-y-1 text-violet-600">
          <li>• <strong>Zero-Result:</strong> Tambahkan produk yang dicari user tapi tidak tersedia</li>
          <li>• <strong>Popular Searches + No Results:</strong> Prioritas tertinggi untuk produk baru</li>
          <li>• <strong>Funnel Drop-off:</strong> Jika banyak yang lihat produk tapi tidak add to cart — perbaiki halaman produk</li>
          <li>• <strong>Funnel Checkout-to-Paid:</strong> Jika rendah — perbaiki UX checkout dan tambah metode bayar</li>
        </ul>
      </div>
    </div>
  );
}
