import { useState, useEffect, useRef } from 'react'
import { Helmet } from 'react-helmet-async'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Copy, Check, RefreshCw, Smartphone, Clock,
  CheckCircle2, XCircle, AlertCircle, RotateCcw, Wallet,
  ChevronDown, ChevronUp, Search, Filter,
} from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Badge } from '@/shared/components/ui/badge'
import { Header, Footer } from '@/shared/components'
import { useAuth } from '@/features/auth/auth.provider'
import { getServiceIcon } from '../lib/nokos-api'
import { useNokosHistory } from '../hooks/useNokosHistory'
import type { NokosOrder } from '../types/nokos.types'

type FilterStatus = 'ALL' | 'PENDING' | 'RECEIVED' | 'CANCELED' | 'TIMEOUT' | 'FINISHED' | 'BANNED'

const STATUS_CONFIG: Record<string, {
  label: string
  bg: string
  text: string
  border: string
  dot: string
  icon: React.ElementType
}> = {
  PENDING:  { label: 'Menunggu', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', dot: 'bg-amber-400', icon: Clock },
  RECEIVED: { label: 'Nomor Aktif', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', dot: 'bg-emerald-400', icon: CheckCircle2 },
  CANCELED: { label: 'Dibatalkan', bg: 'bg-slate-50', text: 'text-slate-600', border: 'border-slate-200', dot: 'bg-slate-400', icon: XCircle },
  TIMEOUT:  { label: 'Kadaluarsa', bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200', dot: 'bg-orange-400', icon: Clock },
  FINISHED: { label: 'Selesai', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', dot: 'bg-blue-400', icon: CheckCircle2 },
  BANNED:   { label: 'Diblokir', bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200', dot: 'bg-red-400', icon: AlertCircle },
}

const FILTER_TABS: { value: FilterStatus; label: string }[] = [
  { value: 'ALL', label: 'Semua' },
  { value: 'PENDING', label: 'Aktif' },
  { value: 'RECEIVED', label: 'OTP' },
  { value: 'FINISHED', label: 'Selesai' },
  { value: 'CANCELED', label: 'Batal' },
  { value: 'TIMEOUT', label: 'Expired' },
  { value: 'BANNED', label: 'Blokir' },
]

const COUNTRY_FLAGS: Record<string, string> = {
  indonesia: '🇮🇩', russia: '🇷🇺', philippines: '🇵🇭', india: '🇮🇳',
  vietnam: '🇻🇳', thailand: '🇹🇭', malaysia: '🇲🇾', cambodia: '🇰🇭',
  myanmar: '🇲🇲', china: '🇨🇳', hongkong: '🇭🇰', taiwan: '🇹🇼',
  japan: '🇯🇵', southkorea: '🇰🇷', singapore: '🇸🇬', ukraine: '🇺🇦',
  kazakhstan: '🇰🇿', usa: '🇺🇸', england: '🇬🇧', france: '🇫🇷',
  germany: '🇩🇪', brazil: '🇧🇷', mexico: '🇲🇽', nigeria: '🇳🇬',
  egypt: '🇪🇬', saudiarabia: '🇸🇦', uae: '🇦🇪', turkey: '🇹🇷',
  pakistan: '🇵🇰', bangladesh: '🇧🇩', nepal: '🇳🇵',
}

function getFlag(country: string) {
  return COUNTRY_FLAGS[country.toLowerCase()] ?? '🌐'
}

function formatIDR(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR', minimumFractionDigits: 0,
  }).format(amount)
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffMins < 1) return 'Baru saja'
  if (diffMins < 60) return `${diffMins} menit lalu`
  if (diffHours < 24) return `${diffHours} jam lalu`
  if (diffDays < 7) return `${diffDays} hari lalu`

  return d.toLocaleDateString('id-ID', {
    day: 'numeric', month: 'short', year: diffDays > 365 ? 'numeric' : undefined,
  })
}

// Service icon with fallback
function ServiceIcon({ service, size = 44 }: { service: string; size?: number }) {
  const [err, setErr] = useState(false)
  const [triedProxy, setTriedProxy] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const iconUrl = getServiceIcon(service)

  if (err) {
    return (
      <div
        className="flex items-center justify-center rounded-xl bg-gradient-to-br from-violet-100 to-violet-200 text-violet-600 font-bold text-lg shrink-0"
        style={{ width: size, height: size }}
      >
        {service.charAt(0).toUpperCase()}
      </div>
    )
  }

  return (
    <div
      className="relative rounded-xl overflow-hidden bg-white border border-slate-100 shrink-0 shadow-sm"
      style={{ width: size, height: size }}
    >
      {!loaded && <div className="absolute inset-0 bg-slate-100 animate-pulse" />}
      <img
        src={triedProxy ? `/api/image-proxy?url=${encodeURIComponent(iconUrl)}` : iconUrl}
        alt={service}
        className={`w-full h-full object-contain p-1 transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        onError={() => {
          if (!triedProxy && iconUrl.startsWith('http')) {
            setTriedProxy(true)
          } else {
            setErr(true)
          }
        }}
        onLoad={() => setLoaded(true)}
        loading="lazy"
      />
    </div>
  )
}

// OTP display with copy
function OtpBox({ otp, smsText }: { otp: string; smsText?: string | null }) {
  const [copied, setCopied] = useState(false)

  const copy = () => {
    navigator.clipboard.writeText(otp)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="mt-3 rounded-xl bg-emerald-50 border border-emerald-200 p-3">
      <p className="text-[10px] font-medium text-emerald-600 uppercase tracking-wide mb-1.5">Kode OTP</p>
      <div className="flex items-center justify-between gap-2">
        <span className="text-2xl font-bold tracking-[0.2em] text-slate-900 font-mono">{otp}</span>
        <button
          onClick={copy}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 active:scale-95 transition-all"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Disalin' : 'Salin'}
        </button>
      </div>
      {smsText && (
        <p className="text-xs text-slate-500 mt-2 leading-relaxed border-t border-emerald-200 pt-2">{smsText}</p>
      )}
    </div>
  )
}

// Phone number with copy
function PhoneRow({ phone }: { phone: string | null }) {
  const [copied, setCopied] = useState(false)
  if (!phone) return null

  const copy = () => {
    navigator.clipboard.writeText(phone)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button
      onClick={copy}
      className="inline-flex items-center gap-1.5 text-sm font-mono text-slate-700 hover:text-violet-600 transition-colors group"
    >
      <span>{phone}</span>
      {copied
        ? <Check className="w-3.5 h-3.5 text-emerald-500" />
        : <Copy className="w-3 h-3 opacity-0 group-hover:opacity-60 transition-opacity" />
      }
    </button>
  )
}

// Single order card
function OrderCard({
  order,
  onRefund,
  onCancel,
  isProcessing,
}: {
  order: NokosOrder
  onRefund?: (id: string) => void
  onCancel?: (id: string) => void
  isProcessing?: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const cfg = STATUS_CONFIG[order.status] ?? STATUS_CONFIG.PENDING
  const StatusIcon = cfg.icon

  const isRefundable = ['CANCELED', 'TIMEOUT', 'BANNED'].includes(order.status) && !order.refunded_at
  const isRefunded = !!order.refunded_at
  const isActive = order.status === 'PENDING' || order.status === 'RECEIVED'

  return (
    <div className={`bg-white rounded-2xl border shadow-sm overflow-hidden transition-shadow hover:shadow-md ${isActive ? 'border-violet-200' : 'border-slate-200'}`}>
      {/* Active indicator strip */}
      {isActive && <div className="h-0.5 bg-gradient-to-r from-violet-500 to-purple-500" />}

      <div className="p-4">
        {/* Top row */}
        <div className="flex items-start gap-3">
          <ServiceIcon service={order.service} size={44} />

          <div className="flex-1 min-w-0">
            {/* Service name + status */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-slate-900 capitalize text-sm">{order.service}</span>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot} ${isActive ? 'animate-pulse' : ''}`} />
                {cfg.label}
              </span>
              {isRefunded && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <Wallet className="w-3 h-3" />
                  Refunded
                </span>
              )}
            </div>

            {/* Country + phone */}
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="text-sm">{getFlag(order.country)}</span>
              <span className="text-xs text-slate-500 capitalize">{order.country}</span>
              {order.phone && (
                <>
                  <span className="text-slate-300">·</span>
                  <PhoneRow phone={order.phone} />
                </>
              )}
            </div>

            {/* Price + time */}
            <div className="flex items-center gap-3 mt-1.5">
              <span className="text-sm font-semibold text-violet-600">{formatIDR(order.price_idr)}</span>
              <span className="text-xs text-slate-400">{formatDate(order.created_at)}</span>
            </div>
          </div>

          {/* Expand toggle */}
          <button
            onClick={() => setExpanded(v => !v)}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors shrink-0"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {/* OTP — always visible if present */}
        {order.otp && <OtpBox otp={order.otp} smsText={order.sms_text} />}

        {/* Waiting for OTP */}
        {!order.otp && order.status === 'RECEIVED' && (
          <div className="mt-3 flex items-center gap-2 px-3 py-2.5 rounded-xl bg-amber-50 border border-amber-200">
            <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
            <span className="text-sm text-amber-700">Menunggu kode SMS masuk...</span>
          </div>
        )}

        {/* Cancel button for active orders without OTP */}
        {isActive && !order.otp && onCancel && (
          <div className="mt-3 flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-red-50 border border-red-200">
            <div>
              <p className="text-sm font-medium text-red-700">Batalkan Order</p>
              <p className="text-xs text-red-500">Saldo akan otomatis dikembalikan</p>
            </div>
            <button
              onClick={() => onCancel(order.id)}
              disabled={isProcessing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 disabled:opacity-60 active:scale-95 transition-all shrink-0"
            >
              <XCircle className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
              {isProcessing ? 'Proses...' : 'Batalkan'}
            </button>
          </div>
        )}

        {/* Refund available */}
        {isRefundable && onRefund && (
          <div className="mt-3 flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-blue-50 border border-blue-200">
            <div>
              <p className="text-sm font-medium text-blue-700">Refund Tersedia</p>
              <p className="text-xs text-blue-500">Order gagal — saldo akan dikembalikan</p>
            </div>
            <button
              onClick={() => onRefund(order.id)}
              disabled={isProcessing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-60 active:scale-95 transition-all shrink-0"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
              {isProcessing ? 'Proses...' : 'Refund'}
            </button>
          </div>
        )}

        {/* Refunded confirmation */}
        {isRefunded && (
          <div className="mt-3 flex items-center gap-2 px-3 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
            <Wallet className="w-4 h-4 text-emerald-600 shrink-0" />
            <div>
              <p className="text-sm font-medium text-emerald-700">Refund Berhasil</p>
              <p className="text-xs text-emerald-600">
                {formatIDR(order.price_idr)} dikembalikan ke wallet
                {order.refunded_at && ` · ${formatDate(order.refunded_at)}`}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div className="border-t border-slate-100 bg-slate-50 px-4 py-3 space-y-2">
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            <div>
              <span className="text-slate-400">Order ID</span>
              <p className="font-mono text-slate-700 truncate">{order.id}</p>
            </div>
            {order.external_id && (
              <div>
                <span className="text-slate-400">External ID</span>
                <p className="font-mono text-slate-700">{order.external_id}</p>
              </div>
            )}
            <div>
              <span className="text-slate-400">Layanan</span>
              <p className="text-slate-700 capitalize">{order.service}</p>
            </div>
            <div>
              <span className="text-slate-400">Negara</span>
              <p className="text-slate-700 capitalize">{order.country}</p>
            </div>
            <div>
              <span className="text-slate-400">Harga</span>
              <p className="text-slate-700 font-medium">{formatIDR(order.price_idr)}</p>
            </div>
            <div>
              <span className="text-slate-400">Waktu</span>
              <p className="text-slate-700">
                {new Date(order.created_at).toLocaleString('id-ID', {
                  day: 'numeric', month: 'short', year: 'numeric',
                  hour: '2-digit', minute: '2-digit',
                })}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Skeleton loader
function SkeletonCard() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 animate-pulse">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-xl bg-slate-200 shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="flex gap-2">
            <div className="h-4 bg-slate-200 rounded w-24" />
            <div className="h-4 bg-slate-200 rounded w-16" />
          </div>
          <div className="h-3 bg-slate-200 rounded w-32" />
          <div className="h-3 bg-slate-200 rounded w-20" />
        </div>
      </div>
    </div>
  )
}

// Main page
export function NokosHistory() {
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const [filter, setFilter] = useState<FilterStatus>('ALL')
  const [search, setSearch] = useState('')
  const [showFilterMenu, setShowFilterMenu] = useState(false)
  const [page] = useState(1)

  const { orders, loading, error, totalCount, refresh, processRefund, cancelOrder, syncAllOrders, syncingIds } = useNokosHistory(filter, page, 20)

  const hasSyncedRef = useRef(false)
  useEffect(() => {
    if (user && !hasSyncedRef.current && !loading && orders.length > 0) {
      hasSyncedRef.current = true
      const hasActive = orders.some(o => o.status === 'PENDING' || o.status === 'RECEIVED')
      if (hasActive) syncAllOrders().catch(console.error)
    }
  }, [user, loading, orders, syncAllOrders])

  const handleRefund = async (orderId: string) => {
    try { await processRefund(orderId) } catch (err) { console.error(err) }
  }

  const handleCancel = async (orderId: string) => {
    try { await cancelOrder(orderId) } catch (err) { console.error(err) }
  }

  // Filter by search
  const filtered = search.trim()
    ? orders.filter(o =>
        o.service.toLowerCase().includes(search.toLowerCase()) ||
        o.country.toLowerCase().includes(search.toLowerCase()) ||
        (o.phone && o.phone.includes(search))
      )
    : orders

  // Not logged in
  if (!authLoading && !user) {
    return (
      <>
        <Header />
        <main className="flex-1 container mx-auto px-4 py-16 max-w-md text-center">
          <div className="w-16 h-16 rounded-2xl bg-violet-100 flex items-center justify-center mx-auto mb-4">
            <Smartphone className="w-8 h-8 text-violet-600" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Login Diperlukan</h2>
          <p className="text-slate-500 mb-6 text-sm">Silakan login untuk melihat riwayat order nokos Anda.</p>
          <Button
            onClick={() => navigate('/login', { state: { from: '/nokos/riwayat' } })}
            className="bg-violet-600 hover:bg-violet-700"
          >
            Login Sekarang
          </Button>
        </main>
        <Footer />
      </>
    )
  }

  return (
    <>
      <Helmet>
        <title>Riwayat Nokos | Zuxop Store</title>
        <meta name="description" content="Riwayat pembelian nomor virtual (nokos) di Zuxop Store" />
      </Helmet>

      <div className="min-h-screen bg-slate-50 flex flex-col">
        <Header />

        <main className="flex-1 w-full max-w-2xl mx-auto px-3 sm:px-4 py-4 sm:py-6 pb-8">

          {/* ── Page Header ── */}
          <div className="flex items-center gap-3 mb-5">
            <button
              onClick={() => navigate('/nokos')}
              className="p-2 rounded-xl hover:bg-white border border-transparent hover:border-slate-200 text-slate-500 hover:text-slate-700 transition-all"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex-1 min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">Riwayat Nokos</h1>
              <p className="text-xs text-slate-400">
                {loading ? 'Memuat...' : `${totalCount} order`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => { syncAllOrders().catch(console.error) }}
                disabled={loading || syncingIds.includes('sync-all')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingIds.includes('sync-all') ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Sync</span>
              </button>
              <button
                onClick={refresh}
                disabled={loading}
                className="p-2 rounded-xl bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* ── Search ── */}
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari layanan, negara, atau nomor..."
              className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400 transition-all"
            />
          </div>

          {/* ── Filter Tabs — scrollable on mobile ── */}
          <div className="relative mb-5">
            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide snap-x">
              {FILTER_TABS.map(tab => (
                <button
                  key={tab.value}
                  onClick={() => setFilter(tab.value)}
                  className={`flex-none snap-start px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                    filter === tab.value
                      ? 'bg-violet-600 text-white shadow-sm shadow-violet-200'
                      : 'bg-white border border-slate-200 text-slate-600 hover:border-violet-300 hover:text-violet-600'
                  }`}
                >
                  {tab.label}
                  {tab.value !== 'ALL' && filter === tab.value && orders.length > 0 && (
                    <span className="ml-1.5 bg-white/30 text-white rounded-full px-1.5 py-0.5 text-[10px]">
                      {orders.length}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* ── Error ── */}
          {error && (
            <div className="mb-4 flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200">
              <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-red-700">Gagal memuat data</p>
                <p className="text-xs text-red-500 mt-0.5">{error}</p>
              </div>
              <button onClick={refresh} className="ml-auto text-xs text-red-600 hover:underline shrink-0">
                Coba lagi
              </button>
            </div>
          )}

          {/* ── Loading skeletons ── */}
          {loading && (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}
            </div>
          )}

          {/* ── Empty state ── */}
          {!loading && !error && filtered.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
                <Smartphone className="w-8 h-8 text-slate-400" />
              </div>
              <h3 className="font-semibold text-slate-700 mb-1">
                {search ? 'Tidak ditemukan' : filter === 'ALL' ? 'Belum Ada Order' : `Tidak ada order "${filter}"`}
              </h3>
              <p className="text-sm text-slate-400 mb-5">
                {search
                  ? `Tidak ada hasil untuk "${search}"`
                  : filter === 'ALL'
                    ? 'Anda belum pernah membeli nomor virtual.'
                    : 'Coba filter lain atau beli nomor baru.'}
              </p>
              {!search && (
                <button
                  onClick={() => navigate('/nokos')}
                  className="px-5 py-2.5 rounded-xl bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 transition-colors"
                >
                  Beli Nomor Sekarang
                </button>
              )}
            </div>
          )}

          {/* ── Orders list ── */}
          {!loading && !error && filtered.length > 0 && (
            <div className="space-y-3">
              {/* Active orders first */}
              {filtered
                .slice()
                .sort((a, b) => {
                  const aActive = a.status === 'PENDING' || a.status === 'RECEIVED' ? 0 : 1
                  const bActive = b.status === 'PENDING' || b.status === 'RECEIVED' ? 0 : 1
                  if (aActive !== bActive) return aActive - bActive
                  return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
                })
                .map(order => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    onRefund={handleRefund}
                    onCancel={handleCancel}
                    isProcessing={syncingIds.includes(order.id)}
                  />
                ))}
            </div>
          )}

          {/* ── Bottom padding for mobile nav ── */}
          <div className="h-6" />
        </main>

        <Footer />
      </div>
    </>
  )
}

export default NokosHistory
