import { useEffect, useMemo, useState, useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Search,
  Smartphone,
  Globe,
  TrendingUp,
  Zap,
  ArrowRight,
  ArrowLeft,
  Package,
  Star,
  CheckCircle,
  Sparkles,
  Filter,
  ShieldCheck,
  Award,
  Headphones,
  RefreshCw,
  X,
  ChevronDown,
  MessageCircle,
  Send,
  Gamepad2,
  Wallet,
  Tv,
  ShoppingCart,
  Briefcase,
  Heart,
  HelpCircle,
  Quote,
} from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent } from '@/shared/components/ui/card'
import { Badge } from '@/shared/components/ui/badge'
import { Input } from '@/shared/components/ui/input'
import { Header, Footer } from '@/shared/components'
import SEO from '@/shared/components/SEO'
import { getServiceIcon } from '../lib/nokos-api'
import { useQuery } from '@tanstack/react-query'

// ─── Catalog API helper — via server proxy, data di-cache React Query ──────────
async function fetchCatalogFull(): Promise<
  Array<{ product: string; country: string; stock: number; price_idr: number }>
> {
  const res = await fetch('/api/nokos/catalog?mode=catalog_full', {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout ? AbortSignal.timeout(20_000) : undefined,
  })
  if (!res.ok) throw new Error(`catalog_full HTTP ${res.status}`)
  const json = await res.json()
  return Array.isArray(json?.data) ? json.data : []
}

// ─── Pretty product name mapping ────────────────────────────
const PRODUCT_NAMES: Record<string, string> = {
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
  google: 'Google',
  instagram: 'Instagram',
  facebook: 'Facebook',
  twitter: 'Twitter / X',
  tiktok: 'TikTok',
  snapchat: 'Snapchat',
  discord: 'Discord',
  linkedin: 'LinkedIn',
  shopee: 'Shopee',
  tokopedia: 'Tokopedia',
  lazada: 'Lazada',
  bukalapak: 'Bukalapak',
  blibli: 'Blibli',
  gojek: 'GoJek',
  grab: 'Grab',
  ovo: 'OVO',
  dana: 'DANA',
  steam: 'Steam',
  epicgames: 'Epic Games',
  amazon: 'Amazon',
  netflix: 'Netflix',
  spotify: 'Spotify',
  apple: 'Apple',
  microsoft: 'Microsoft',
  binance: 'Binance',
  bybit: 'Bybit',
  coinbase: 'Coinbase',
  line: 'Line',
  viber: 'Viber',
  wechat: 'WeChat',
  yahoo: 'Yahoo',
  airbnb: 'Airbnb',
  ebay: 'eBay',
  uber: 'Uber',
  tinder: 'Tinder',
  zalo: 'Zalo',
  paypal: 'PayPal',
  skrill: 'Skrill',
  paysafecard: 'Paysafecard',
  youtube: 'YouTube',
  twitch: 'Twitch',
  reddit: 'Reddit',
  pinterest: 'Pinterest',
  bumble: 'Bumble',
  hinge: 'Hinge',
  badoo: 'Badoo',
  okru: 'OK.ru',
  yandex: 'Yandex',
  mailru: 'Mail.ru',
  vk: 'VK',
}

// Popular apps (manual order shown first)
const POPULAR_APPS = [
  'whatsapp',
  'telegram',
  'google',
  'instagram',
  'facebook',
  'twitter',
  'tiktok',
  'discord',
  'netflix',
  'spotify',
  'apple',
  'microsoft',
  'amazon',
  'youtube',
  'binance',
]

// ─── Category mapping ───────────────────────────────────────
type CategoryKey =
  | 'all'
  | 'messaging'
  | 'social'
  | 'gaming'
  | 'crypto'
  | 'streaming'
  | 'ecommerce'
  | 'finance'
  | 'productivity'
  | 'dating'
  | 'other'

const CATEGORY_DEFINITIONS: Array<{
  key: CategoryKey
  label: string
  icon: React.ComponentType<{ className?: string }>
  apps: string[]
}> = [
    {
      key: 'messaging',
      label: 'Pesan & Komunikasi',
      icon: MessageCircle,
      apps: ['whatsapp', 'telegram', 'viber', 'line', 'wechat', 'discord', 'zalo', 'kakaotalk', 'imo', 'signal'],
    },
    {
      key: 'social',
      label: 'Media Sosial',
      icon: Send,
      apps: [
        'facebook',
        'instagram',
        'twitter',
        'tiktok',
        'snapchat',
        'linkedin',
        'pinterest',
        'reddit',
        'vk',
        'okru',
        'tumblr',
        'youtube',
      ],
    },
    {
      key: 'gaming',
      label: 'Game & Hiburan',
      icon: Gamepad2,
      apps: ['steam', 'epicgames', 'blizzard', 'twitch', 'roblox', 'tencentqq', 'mihoyo', 'genshin', 'pubg', 'mobilelegends'],
    },
    {
      key: 'crypto',
      label: 'Crypto & Trading',
      icon: Wallet,
      apps: ['binance', 'bybit', 'coinbase', 'okx', 'kucoin', 'kraken', 'bitfinex', 'huobi', 'gateio', 'bitget'],
    },
    {
      key: 'streaming',
      label: 'Streaming',
      icon: Tv,
      apps: ['netflix', 'spotify', 'disney', 'hulu', 'youtube', 'amazonprime', 'hbomax', 'paramountplus', 'appletv'],
    },
    {
      key: 'ecommerce',
      label: 'E-Commerce',
      icon: ShoppingCart,
      apps: ['shopee', 'tokopedia', 'lazada', 'bukalapak', 'blibli', 'amazon', 'ebay', 'aliexpress', 'taobao', 'alibaba'],
    },
    {
      key: 'finance',
      label: 'Keuangan & Pembayaran',
      icon: Wallet,
      apps: ['paypal', 'skrill', 'paysafecard', 'ovo', 'dana', 'gopay', 'cashapp', 'venmo', 'wise', 'revolut'],
    },
    {
      key: 'productivity',
      label: 'Produktivitas',
      icon: Briefcase,
      apps: ['google', 'apple', 'microsoft', 'yahoo', 'mailru', 'yandex', 'protonmail', 'zoom', 'slack', 'dropbox', 'notion'],
    },
    {
      key: 'dating',
      label: 'Dating',
      icon: Heart,
      apps: ['tinder', 'bumble', 'hinge', 'badoo', 'okcupid', 'pof', 'happn', 'grindr', 'tantan', 'momo'],
    },
  ]

function getCategoryForProduct(product: string): CategoryKey {
  const p = product.toLowerCase()
  for (const cat of CATEGORY_DEFINITIONS) {
    if (cat.apps.includes(p)) return cat.key
  }
  return 'other'
}

// ─── Utils ──────────────────────────────────────────────────
function getProductDisplayName(product: string): string {
  return (
    PRODUCT_NAMES[product.toLowerCase()] ||
    product.charAt(0).toUpperCase() + product.slice(1)
  )
}

function generateAppSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim()
}

function formatIDR(price: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(price)
}

function compactNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}

interface AppItem {
  product: string
  label: string
  icon: string
  totalStock: number
  countryCount: number
  minPrice: number
  isPopular: boolean
  category: CategoryKey
  letter: string
}

// ─── Sort options ───────────────────────────────────────────
type SortOption = 'popular' | 'price-asc' | 'price-desc' | 'stock' | 'name'

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: 'popular', label: 'Paling Populer' },
  { value: 'price-asc', label: 'Harga Terendah' },
  { value: 'price-desc', label: 'Harga Tertinggi' },
  { value: 'stock', label: 'Stok Terbanyak' },
  { value: 'name', label: 'Nama (A-Z)' },
]

// ─── Trust & marketing data ─────────────────────────────────
const TRUST_SIGNALS = [
  { icon: Package, label: 'Aplikasi', getValue: (n: number) => `${n}+` },
  { icon: Globe, label: 'Negara', getValue: () => '180+' },
  { icon: Star, label: 'Rating', getValue: () => '4.9/5' },
  { icon: Award, label: 'Customer', getValue: () => '50K+' },
]

const FEATURES = [
  {
    icon: Zap,
    title: 'Aktif Instan',
    desc: 'Nomor langsung aktif dalam hitungan detik setelah pembayaran berhasil',
    color: 'from-yellow-500 to-orange-500',
  },
  {
    icon: ShieldCheck,
    title: 'Garansi 100%',
    desc: 'Refund otomatis penuh jika nomor gagal menerima OTP dalam 20 menit',
    color: 'from-emerald-500 to-green-500',
  },
  {
    icon: Globe,
    title: '180+ Negara',
    desc: 'Pilih nomor dari 180+ negara untuk kebutuhan verifikasi global',
    color: 'from-blue-500 to-cyan-500',
  },
  {
    icon: Headphones,
    title: 'Support 24/7',
    desc: 'Tim customer service siap membantu kapan pun via chat & WhatsApp',
    color: 'from-violet-500 to-purple-500',
  },
]

const TESTIMONIALS = [
  {
    name: 'Andi Pratama',
    role: 'Digital Marketer',
    text: 'Beli nokos WhatsApp untuk verifikasi WA Business, langsung aktif dalam 10 detik. Mantap!',
    rating: 5,
  },
  {
    name: 'Siti Nurhayati',
    role: 'E-Commerce Seller',
    text: 'Sudah langganan 1 tahun, harga paling murah dan paling cepat dibanding kompetitor.',
    rating: 5,
  },
  {
    name: 'Budi Santoso',
    role: 'Crypto Trader',
    text: 'Buat verifikasi Binance dan Bybit selalu pakai sini, garansinya benar-benar bekerja.',
    rating: 5,
  },
]

const FAQ_ITEMS = [
  {
    q: 'Apa itu nokos dan untuk apa?',
    a: 'Nokos (nomor virtual) adalah nomor telepon sementara yang digunakan untuk menerima SMS OTP dari berbagai aplikasi tanpa harus memakai nomor pribadi. Ideal untuk daftar akun baru, verifikasi bisnis, atau uji coba aplikasi.',
  },
  {
    q: 'Aplikasi apa saja yang didukung?',
    a: 'Kami mendukung ratusan aplikasi populer seperti WhatsApp, Telegram, Google, Instagram, Facebook, TikTok, Discord, Netflix, Spotify, Binance, dan banyak lagi. Lihat daftar lengkap di halaman ini.',
  },
  {
    q: 'Berapa lama nomor aktif?',
    a: 'Setiap nomor aktif selama 20 menit, cukup untuk menerima OTP dan menyelesaikan verifikasi. Jika OTP belum masuk, sistem akan otomatis refund.',
  },
  {
    q: 'Bagaimana cara pembayarannya?',
    a: 'Pembayaran tersedia via QRIS (semua bank & e-wallet), transfer bank, OVO, DANA, GoPay, dan saldo wallet Zuxop. Semua transaksi dienkripsi SSL dan aman.',
  },
  {
    q: 'Apakah aman menggunakan nokos?',
    a: 'Sangat aman. Nomor bersifat sementara dan hanya bisa diakses oleh Anda. Kami tidak menyimpan data SMS di server publik. Selain itu, semua transaksi terlindungi garansi 100% uang kembali.',
  },
  {
    q: 'Apakah nokos bisa dipakai berkali-kali?',
    a: 'Tidak. Setiap nomor hanya untuk 1 verifikasi (single use). Untuk verifikasi berbeda, beli nomor baru. Ini menjamin privasi dan keamanan akun Anda.',
  },
]

// ─── Main page ──────────────────────────────────────────────
export function NokosAppsPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [search, setSearch] = useState(() => searchParams.get('q') || '')
  const [activeCategory, setActiveCategory] = useState<CategoryKey>('all')
  const [activeLetter, setActiveLetter] = useState<string>('')
  const [sortBy, setSortBy] = useState<SortOption>('popular')
  const [showAllOther, setShowAllOther] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  // React Query cache — data tetap di memory saat navigate (gcTime 12 jam)
  // Tidak fetch ulang selama 3 jam (staleTime), selaras dengan sync 2x sehari
  const { data: catalogRows = [], isLoading: loading, error: queryError } = useQuery({
    queryKey: ['nokos', 'catalog_full'],
    queryFn: fetchCatalogFull,
    staleTime: 3 * 60 * 60 * 1000,   // 3 jam
    gcTime: 12 * 60 * 60 * 1000,   // 12 jam — tetap di memory seharian
    retry: 2,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  })

  const error = queryError ? (queryError as Error).message : null

  // Build app list dari catalog rows
  const apps = useMemo(() => {
    if (!catalogRows.length) return []

    const map = new Map<string, { totalStock: number; countries: Set<string>; minPrice: number }>()
    for (const row of catalogRows) {
      if (!row.product) continue
      if (!map.has(row.product)) map.set(row.product, { totalStock: 0, countries: new Set(), minPrice: row.price_idr })
      const entry = map.get(row.product)!
      entry.totalStock += row.stock
      entry.countries.add(row.country)
      if (row.price_idr > 0 && row.price_idr < entry.minPrice) entry.minPrice = row.price_idr
    }

    const list: AppItem[] = Array.from(map.entries()).map(([product, info]) => {
      const label = getProductDisplayName(product)
      return {
        product,
        label,
        icon: getServiceIcon(product),
        totalStock: info.totalStock,
        countryCount: info.countries.size,
        minPrice: info.minPrice,
        isPopular: POPULAR_APPS.includes(product.toLowerCase()),
        category: getCategoryForProduct(product),
        letter: label.charAt(0).toUpperCase().match(/[A-Z]/) ? label.charAt(0).toUpperCase() : '#',
      }
    })

    list.sort((a, b) => {
      if (a.isPopular && !b.isPopular) return -1
      if (!a.isPopular && b.isPopular) return 1
      if (a.isPopular && b.isPopular) {
        return POPULAR_APPS.indexOf(a.product.toLowerCase()) - POPULAR_APPS.indexOf(b.product.toLowerCase())
      }
      return b.totalStock - a.totalStock
    })

    return list
  }, [catalogRows])

  // Available alphabet letters
  const availableLetters = useMemo(() => {
    const set = new Set<string>()
    apps.forEach((a) => set.add(a.letter))
    return Array.from(set).sort((a, b) => {
      if (a === '#') return 1
      if (b === '#') return -1
      return a.localeCompare(b)
    })
  }, [apps])

  // Available categories with counts
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: apps.length }
    apps.forEach((a) => {
      counts[a.category] = (counts[a.category] || 0) + 1
    })
    return counts
  }, [apps])

  // Sort function
  const sortApps = useCallback(
    (list: AppItem[]): AppItem[] => {
      const arr = [...list]
      switch (sortBy) {
        case 'price-asc':
          arr.sort((a, b) => (a.minPrice || Infinity) - (b.minPrice || Infinity))
          break
        case 'price-desc':
          arr.sort((a, b) => (b.minPrice || 0) - (a.minPrice || 0))
          break
        case 'stock':
          arr.sort((a, b) => b.totalStock - a.totalStock)
          break
        case 'name':
          arr.sort((a, b) => a.label.localeCompare(b.label))
          break
        case 'popular':
        default:
          arr.sort((a, b) => {
            if (a.isPopular && !b.isPopular) return -1
            if (!a.isPopular && b.isPopular) return 1
            if (a.isPopular && b.isPopular) {
              const ai = POPULAR_APPS.indexOf(a.product.toLowerCase())
              const bi = POPULAR_APPS.indexOf(b.product.toLowerCase())
              return ai - bi
            }
            return b.totalStock - a.totalStock
          })
      }
      return arr
    },
    [sortBy],
  )

  // Filter chain
  const filteredApps = useMemo(() => {
    let list = apps
    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter(
        (a) => a.product.toLowerCase().includes(q) || a.label.toLowerCase().includes(q),
      )
    }
    if (activeCategory !== 'all') {
      list = list.filter((a) => a.category === activeCategory)
    }
    if (activeLetter) {
      list = list.filter((a) => a.letter === activeLetter)
    }
    return sortApps(list)
  }, [apps, search, activeCategory, activeLetter, sortApps])

  const popularApps = useMemo(
    () => apps.filter((a) => a.isPopular).slice(0, 12),
    [apps],
  )

  const hasFilter = !!(search.trim() || activeCategory !== 'all' || activeLetter || sortBy !== 'popular')

  const resetFilters = () => {
    setSearch('')
    setActiveCategory('all')
    setActiveLetter('')
    setSortBy('popular')
  }

  // ─── SEO ──────────────────────────────────────────────────
  const totalApps = apps.length
  const totalStock = apps.reduce((sum, a) => sum + a.totalStock, 0)
  const minPriceOverall = apps.length
    ? Math.min(...apps.filter((a) => a.minPrice > 0).map((a) => a.minPrice))
    : 2000

  const pageUrl = 'https://zuxop.com/nokos/apps'
  const seoTitle = 'Beli Nokos Murah dan Cepat Serta Bergaransi'
  const seoDesc = `Daftar lengkap ${totalApps || '500'}+ aplikasi yang didukung untuk verifikasi OTP via nomor virtual (nokos). WhatsApp, Telegram, Google, Instagram, Facebook, TikTok, dan ratusan layanan lainnya. Harga mulai ${formatIDR(minPriceOverall || 2000)}, aktif instan, garansi 100% uang kembali.`
  const seoKeywords =
    'nokos apps, daftar aplikasi nokos, nomor virtual semua app, otp whatsapp, otp telegram, otp google, otp instagram, otp tiktok, virtual number apps, nokos murah, nokos bergaransi, beli nokos cepat, nokos otp 2026, jual nokos online'

  // Top 30 apps for ItemList JSON-LD
  const topAppsForSchema = useMemo(() => apps.slice(0, 30), [apps])

  // Structured Data: ItemList + Service + FAQPage + BreadcrumbList + Organization + Product samples
  const structuredData = useMemo(() => {
    const breadcrumb = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Beranda', item: 'https://zuxop.com' },
        { '@type': 'ListItem', position: 2, name: 'Nokos', item: 'https://zuxop.com/nokos' },
        { '@type': 'ListItem', position: 3, name: 'Daftar Aplikasi', item: pageUrl },
      ],
    }

    const itemList = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Daftar Aplikasi Nokos Tersedia di Zuxop',
      numberOfItems: totalApps,
      itemListElement: topAppsForSchema.map((a, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: `https://zuxop.com/nokos/${generateAppSlug(a.label)}`,
        name: `Nokos ${a.label}`,
        image: a.icon,
      })),
    }

    const service = {
      '@context': 'https://schema.org',
      '@type': 'Service',
      serviceType: 'Virtual Number / OTP Verification',
      provider: {
        '@type': 'Organization',
        name: 'Zuxop',
        url: 'https://zuxop.com',
      },
      areaServed: 'Worldwide',
      description: seoDesc,
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'IDR',
        lowPrice: minPriceOverall || 2000,
        offerCount: totalStock || 1000,
        availability: 'https://schema.org/InStock',
      },
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: '4.9',
        ratingCount: '5184',
        bestRating: '5',
        worstRating: '1',
      },
    }

    const faq = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ_ITEMS.map((it) => ({
        '@type': 'Question',
        name: it.q,
        acceptedAnswer: { '@type': 'Answer', text: it.a },
      })),
    }

    const collectionPage = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: seoTitle,
      description: seoDesc,
      url: pageUrl,
      isPartOf: {
        '@type': 'WebSite',
        name: 'Zuxop',
        url: 'https://zuxop.com',
      },
    }

    return [breadcrumb, collectionPage, itemList, service, faq]
  }, [topAppsForSchema, totalApps, totalStock, minPriceOverall, seoDesc])

  return (
    <>
      <SEO
        title={seoTitle}
        description={seoDesc}
        keywords={seoKeywords}
        canonical={pageUrl}
        canonicalPath="/nokos/apps"
        ogType="website"
        productPrice={String(minPriceOverall || 2000)}
        productAvailability="InStock"
        jsonLd={structuredData as Record<string, unknown>[]}
      />

      <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white flex flex-col">
        <Header />

        <main className="flex-1">
          {/* ─── Hero ─────────────────────────────────────────────── */}
          <section className="relative bg-gradient-to-br from-violet-600 via-violet-700 to-indigo-800 text-white overflow-hidden">
            <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_30%_50%,white_1px,transparent_1px)] bg-[length:24px_24px]" />
            <div className="absolute top-10 -right-20 w-96 h-96 bg-violet-400/30 rounded-full blur-3xl" />
            <div className="absolute bottom-10 -left-20 w-[28rem] h-[28rem] bg-indigo-400/30 rounded-full blur-3xl" />

            <div className="container mx-auto px-4 sm:px-6 py-12 md:py-20 relative z-10">
              {/* Breadcrumb */}
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-2 text-sm text-white/70 mb-8"
              >
                <Link to="/" className="hover:text-white transition-colors">
                  Beranda
                </Link>
                <span aria-hidden>/</span>
                <Link to="/nokos" className="hover:text-white transition-colors">
                  Nokos
                </Link>
                <span aria-hidden>/</span>
                <span className="text-white font-medium">Daftar Aplikasi</span>
              </nav>

              <div className="grid md:grid-cols-2 gap-10 items-center max-w-6xl mx-auto">
                {/* Left content */}
                <div>
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 mb-5">
                    <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                    <span className="text-xs font-semibold uppercase tracking-wide">
                      {totalApps > 0 ? `${totalApps}+ Aplikasi Tersedia` : 'Memuat aplikasi…'}
                    </span>
                  </div>

                  <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold leading-tight mb-5">
                    Beli Nokos Murah
                    <br />
                    <span className="bg-gradient-to-r from-yellow-300 via-amber-300 to-orange-300 bg-clip-text text-transparent">
                      Cepat & Bergaransi
                    </span>
                  </h1>

                  <p className="text-base md:text-lg text-white/90 mb-6 max-w-xl">
                    Pilih dari ratusan aplikasi yang didukung. Verifikasi OTP{' '}
                    <strong className="text-yellow-300">WhatsApp</strong>,{' '}
                    <strong className="text-yellow-300">Telegram</strong>,{' '}
                    <strong className="text-yellow-300">Google</strong>,{' '}
                    <strong className="text-yellow-300">Instagram</strong>, dan banyak lagi.
                    Aktif instan, garansi 100% uang kembali.
                  </p>

                  <div className="flex flex-wrap gap-2 mb-6">
                    <Badge className="bg-white/15 text-white border-white/20 backdrop-blur-sm hover:bg-white/20">
                      <Zap className="w-3 h-3 mr-1 text-yellow-300" />
                      Aktif &lt;5 Detik
                    </Badge>
                    <Badge className="bg-white/15 text-white border-white/20 backdrop-blur-sm hover:bg-white/20">
                      <ShieldCheck className="w-3 h-3 mr-1 text-emerald-300" />
                      Garansi 100%
                    </Badge>
                    <Badge className="bg-white/15 text-white border-white/20 backdrop-blur-sm hover:bg-white/20">
                      <Globe className="w-3 h-3 mr-1 text-blue-300" />
                      180+ Negara
                    </Badge>
                    <Badge className="bg-white/15 text-white border-white/20 backdrop-blur-sm hover:bg-white/20">
                      <Headphones className="w-3 h-3 mr-1 text-purple-300" />
                      Support 24/7
                    </Badge>
                  </div>

                  {/* CTA Buttons */}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Button
                      size="lg"
                      onClick={() => {
                        document
                          .getElementById('apps-list')
                          ?.scrollIntoView({ behavior: 'smooth' })
                      }}
                      className="bg-yellow-400 text-gray-900 hover:bg-yellow-300 font-semibold"
                    >
                      <Search className="w-4 h-4 mr-2" />
                      Cari Aplikasi
                    </Button>
                    <Button
                      size="lg"
                      variant="outline"
                      onClick={() => navigate('/nokos')}
                      className="border-white/40 text-white bg-white/10 hover:bg-white hover:text-violet-700 font-semibold backdrop-blur-sm"
                    >
                      <Zap className="w-4 h-4 mr-2" />
                      Pesan Langsung
                    </Button>
                  </div>
                </div>

                {/* Right - icon collage / popular apps preview */}
                <div className="hidden md:block">
                  <div className="relative">
                    <div className="grid grid-cols-4 gap-3 max-w-md ml-auto">
                      {popularApps.slice(0, 12).map((app, i) => (
                        <div
                          key={app.product}
                          className="aspect-square rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-3 flex items-center justify-center hover:scale-110 hover:bg-white/20 transition-all duration-300"
                          style={{
                            animationDelay: `${i * 100}ms`,
                            transform: `translateY(${(i % 4) * 4}px)`,
                          }}
                        >
                          <img
                            src={app.icon}
                            alt={app.label}
                            className="w-full h-full object-contain drop-shadow-lg"
                            loading="lazy"
                            onError={(e) => {
                              const img = e.target as HTMLImageElement
                              img.onerror = null
                              img.src = '/images/logo-zuxop.svg'
                            }}
                          />
                        </div>
                      ))}
                    </div>
                    {popularApps.length > 0 && (
                      <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-yellow-400 text-gray-900 text-xs font-bold shadow-lg">
                        +{Math.max(0, totalApps - 12)} aplikasi lainnya
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Scroll cue */}
            <div className="container mx-auto px-4 pb-6 relative z-10">
              <div className="flex justify-center">
                <ChevronDown className="w-5 h-5 text-white/60 animate-bounce" />
              </div>
            </div>
          </section>

          {/* ─── Trust Stats Bar ──────────────────────────────────── */}
          <section className="bg-white border-b border-gray-200 py-6 sticky top-0 z-30 shadow-sm">
            <div className="container mx-auto px-4">
              <div className="grid grid-cols-4 gap-3 md:gap-6">
                {TRUST_SIGNALS.map((s) => (
                  <div key={s.label} className="flex items-center gap-2 md:gap-3 justify-center md:justify-start">
                    <div className="w-9 h-9 md:w-11 md:h-11 rounded-xl bg-gradient-to-br from-violet-100 to-indigo-100 flex items-center justify-center flex-shrink-0">
                      <s.icon className="w-4 h-4 md:w-5 md:h-5 text-violet-600" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-base md:text-xl font-bold text-gray-900 truncate">
                        {s.getValue(totalApps)}
                      </div>
                      <div className="text-[10px] md:text-xs text-gray-500 truncate">
                        {s.label}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* ─── Search & Filter Toolbar ──────────────────────────── */}
          <section id="apps-list" className="py-8 scroll-mt-20">
            <div className="container mx-auto px-4">
              {/* Search bar */}
              <div className="max-w-2xl mx-auto mb-6">
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
                  <Input
                    type="search"
                    placeholder="Cari aplikasi (WhatsApp, Telegram, Google...)"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-12 pr-12 h-14 bg-white text-gray-900 placeholder:text-gray-400 border border-gray-200 focus-visible:border-violet-400 shadow-sm rounded-2xl text-base"
                    aria-label="Cari aplikasi nokos"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg hover:bg-gray-100"
                      aria-label="Bersihkan pencarian"
                    >
                      <X className="w-4 h-4 text-gray-500" />
                    </button>
                  )}
                </div>
              </div>

              {/* Categories */}
              <div className="mb-5">
                <div className="flex items-center gap-2 mb-3">
                  <Filter className="w-4 h-4 text-violet-600" />
                  <h3 className="text-sm font-semibold text-gray-900">Kategori</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  <CategoryPill
                    active={activeCategory === 'all'}
                    onClick={() => setActiveCategory('all')}
                    label="Semua"
                    count={categoryCounts.all || 0}
                    icon={Package}
                  />
                  {CATEGORY_DEFINITIONS.map((cat) => {
                    const count = categoryCounts[cat.key] || 0
                    if (count === 0) return null
                    return (
                      <CategoryPill
                        key={cat.key}
                        active={activeCategory === cat.key}
                        onClick={() => setActiveCategory(cat.key)}
                        label={cat.label}
                        count={count}
                        icon={cat.icon}
                      />
                    )
                  })}
                  {(categoryCounts.other || 0) > 0 && (
                    <CategoryPill
                      active={activeCategory === 'other'}
                      onClick={() => setActiveCategory('other')}
                      label="Lainnya"
                      count={categoryCounts.other || 0}
                      icon={Sparkles}
                    />
                  )}
                </div>
              </div>

              {/* Alphabet Index + Sort */}
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-5">
                {/* Alphabet */}
                <div className="flex flex-wrap items-center gap-1.5 max-w-full">
                  <span className="text-xs font-semibold text-gray-500 mr-1">A-Z:</span>
                  <button
                    type="button"
                    onClick={() => setActiveLetter('')}
                    className={`px-2 py-1 rounded-md text-xs font-medium transition-colors ${activeLetter === ''
                      ? 'bg-violet-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                  >
                    All
                  </button>
                  {availableLetters.map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setActiveLetter(activeLetter === l ? '' : l)}
                      className={`w-7 h-7 rounded-md text-xs font-bold transition-colors ${activeLetter === l
                        ? 'bg-violet-600 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-violet-100 hover:text-violet-700'
                        }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>

                {/* Sort + Reset */}
                <div className="flex items-center gap-2">
                  {hasFilter && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={resetFilters}
                      className="text-gray-600 hover:text-violet-600"
                    >
                      <X className="w-3.5 h-3.5 mr-1" />
                      Reset
                    </Button>
                  )}
                  <div className="relative">
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      className="h-9 pl-3 pr-8 rounded-lg border border-gray-200 bg-white text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-violet-400 cursor-pointer appearance-none"
                      aria-label="Urutkan"
                    >
                      {SORT_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          Urutkan: {o.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* ─── Loading state ───────────────────────────── */}
              {loading && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                  {[...Array(18)].map((_, i) => (
                    <div
                      key={i}
                      className="h-36 bg-gray-100 rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              )}

              {/* ─── Error state ─────────────────────────────── */}
              {!loading && error && (
                <Card className="border-0 shadow-md max-w-lg mx-auto">
                  <CardContent className="p-8 text-center">
                    <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
                      <RefreshCw className="w-7 h-7 text-red-600" />
                    </div>
                    <h3 className="font-bold text-lg text-gray-900 mb-1">
                      Gagal Memuat Data
                    </h3>
                    <p className="text-sm text-gray-600 mb-4">{error}</p>
                    <Button onClick={() => window.location.reload()}>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Coba Lagi
                    </Button>
                  </CardContent>
                </Card>
              )}

              {/* ─── Results ─────────────────────────────────── */}
              {!loading && !error && (
                <>
                  {hasFilter ? (
                    <>
                      <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-bold text-gray-900">
                          Hasil Pencarian
                        </h2>
                        <span className="text-sm text-gray-500">
                          {filteredApps.length} aplikasi
                        </span>
                      </div>

                      {filteredApps.length === 0 ? (
                        <EmptyState search={search} onReset={resetFilters} />
                      ) : (
                        <AppGrid apps={filteredApps} />
                      )}
                    </>
                  ) : (
                    <>
                      {/* Popular */}
                      {popularApps.length > 0 && (
                        <div className="mb-10">
                          <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg md:text-xl font-bold text-gray-900 flex items-center gap-2">
                              <TrendingUp className="w-5 h-5 text-orange-500" />
                              Aplikasi Populer
                            </h2>
                            <Badge className="bg-orange-100 text-orange-700 hover:bg-orange-100 border-0">
                              <Star className="w-3 h-3 mr-1 fill-current" />
                              Top Pilihan
                            </Badge>
                          </div>
                          <AppGrid apps={popularApps} highlightPopular />
                        </div>
                      )}

                      {/* Other apps */}
                      {(() => {
                        const others = sortApps(apps.filter((a) => !a.isPopular))
                        if (others.length === 0) return null
                        const visible = showAllOther ? others : others.slice(0, 36)
                        return (
                          <div>
                            <div className="flex items-center justify-between mb-4">
                              <h2 className="text-lg md:text-xl font-bold text-gray-900 flex items-center gap-2">
                                <Smartphone className="w-5 h-5 text-violet-600" />
                                Semua Aplikasi
                              </h2>
                              <span className="text-sm text-gray-500">
                                {others.length} aplikasi
                              </span>
                            </div>

                            <AppGrid apps={visible} />

                            {others.length > 36 && (
                              <div className="text-center mt-6">
                                <Button
                                  variant="outline"
                                  size="lg"
                                  onClick={() => setShowAllOther(!showAllOther)}
                                  className="min-w-[240px] border-violet-200 hover:bg-violet-50"
                                >
                                  {showAllOther
                                    ? 'Tampilkan Lebih Sedikit'
                                    : `Lihat Semua ${others.length} Aplikasi`}
                                  {!showAllOther && <ArrowRight className="w-4 h-4 ml-2" />}
                                </Button>
                              </div>
                            )}
                          </div>
                        )
                      })()}

                      {apps.length === 0 && (
                        <EmptyState
                          search={search}
                          onReset={resetFilters}
                          message="Belum ada aplikasi yang tersedia. Silakan coba beberapa saat lagi."
                        />
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          </section>

          {/* ─── Why Choose Us ────────────────────────────────────── */}
          <section className="py-14 bg-gradient-to-b from-white to-gray-50">
            <div className="container mx-auto px-4">
              <div className="text-center max-w-2xl mx-auto mb-10">
                <Badge className="mb-3 bg-violet-100 text-violet-700 hover:bg-violet-100 border-0">
                  <Award className="w-3 h-3 mr-1" />
                  Kenapa Zuxop?
                </Badge>
                <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">
                  Platform Nokos Terpercaya untuk Semua Aplikasi
                </h2>
                <p className="text-gray-600">
                  Kami adalah pilihan utama 50.000+ pengguna untuk verifikasi OTP cepat,
                  murah, dan bergaransi.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {FEATURES.map((f) => (
                  <Card
                    key={f.title}
                    className="border-0 shadow-md hover:shadow-xl hover:-translate-y-1 transition-all overflow-hidden group"
                  >
                    <div className={`h-1 bg-gradient-to-r ${f.color}`} />
                    <CardContent className="p-5">
                      <div
                        className={`w-12 h-12 rounded-xl bg-gradient-to-br ${f.color} flex items-center justify-center mb-3 group-hover:scale-110 transition-transform`}
                      >
                        <f.icon className="w-6 h-6 text-white" />
                      </div>
                      <h3 className="font-bold text-gray-900 mb-1.5">{f.title}</h3>
                      <p className="text-sm text-gray-600 leading-relaxed">{f.desc}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </section>

          {/* ─── Testimonials ─────────────────────────────────────── */}
          <section className="py-14 bg-white">
            <div className="container mx-auto px-4">
              <div className="text-center max-w-2xl mx-auto mb-10">
                <Badge className="mb-3 bg-amber-100 text-amber-700 hover:bg-amber-100 border-0">
                  <Star className="w-3 h-3 mr-1 fill-current" />
                  Testimoni Pengguna
                </Badge>
                <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">
                  Apa Kata Mereka?
                </h2>
                <p className="text-gray-600">
                  Ribuan pengguna sudah membuktikan kualitas layanan kami.
                </p>
              </div>

              <div className="grid md:grid-cols-3 gap-5 max-w-5xl mx-auto">
                {TESTIMONIALS.map((t, i) => (
                  <Card
                    key={i}
                    className="border-0 shadow-md hover:shadow-lg transition-shadow relative overflow-hidden"
                  >
                    <CardContent className="p-6">
                      <Quote className="absolute top-4 right-4 w-8 h-8 text-violet-100" />
                      <div className="flex items-center gap-1 mb-3">
                        {[...Array(t.rating)].map((_, idx) => (
                          <Star
                            key={idx}
                            className="w-4 h-4 fill-amber-400 text-amber-400"
                          />
                        ))}
                      </div>
                      <p className="text-sm text-gray-700 mb-4 leading-relaxed">
                        &ldquo;{t.text}&rdquo;
                      </p>
                      <div className="flex items-center gap-3 pt-3 border-t border-gray-100">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-400 to-indigo-500 flex items-center justify-center text-white font-bold">
                          {t.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-semibold text-sm text-gray-900">
                            {t.name}
                          </p>
                          <p className="text-xs text-gray-500">{t.role}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </section>

          {/* ─── FAQ ──────────────────────────────────────────────── */}
          <section className="py-14 bg-gradient-to-b from-gray-50 to-white">
            <div className="container mx-auto px-4 max-w-3xl">
              <div className="text-center mb-10">
                <Badge className="mb-3 bg-blue-100 text-blue-700 hover:bg-blue-100 border-0">
                  <HelpCircle className="w-3 h-3 mr-1" />
                  FAQ
                </Badge>
                <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">
                  Pertanyaan yang Sering Diajukan
                </h2>
                <p className="text-gray-600">
                  Punya pertanyaan? Mungkin sudah ada jawabannya di sini.
                </p>
              </div>

              <div className="space-y-3">
                {FAQ_ITEMS.map((item, i) => (
                  <Card key={i} className="border-0 shadow-sm overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(openFaq === i ? null : i)}
                      className="w-full text-left flex items-center justify-between p-5 hover:bg-gray-50 transition-colors"
                      aria-expanded={openFaq === i}
                    >
                      <span className="font-semibold text-gray-900 pr-4">{item.q}</span>
                      <ChevronDown
                        className={`w-5 h-5 text-violet-600 flex-shrink-0 transition-transform ${openFaq === i ? 'rotate-180' : ''
                          }`}
                      />
                    </button>
                    {openFaq === i && (
                      <div className="px-5 pb-5 -mt-1">
                        <p className="text-sm text-gray-600 leading-relaxed border-l-2 border-violet-200 pl-4">
                          {item.a}
                        </p>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          </section>

          {/* ─── SEO Copy / About ─────────────────────────────────── */}
          <section className="py-12 bg-white border-t border-gray-200">
            <div className="container mx-auto px-4 max-w-4xl prose prose-sm md:prose-base prose-headings:text-gray-900 prose-p:text-gray-600">
              <h2 className="text-xl md:text-2xl font-bold text-gray-900 mb-4">
                Beli Nokos Murah, Cepat, dan Bergaransi untuk Semua Aplikasi
              </h2>
              <p className="text-sm md:text-base text-gray-600 leading-relaxed mb-3">
                Halaman ini menampilkan daftar lengkap aplikasi yang tersedia untuk pembelian
                nomor virtual (nokos) di Zuxop. Dengan{' '}
                <strong className="text-gray-900">{totalApps}+ aplikasi</strong> yang
                didukung, Anda dapat melakukan verifikasi OTP untuk WhatsApp, Telegram,
                Google, Instagram, Facebook, TikTok, Discord, Netflix, Spotify, Apple,
                Microsoft, Binance, dan ratusan layanan populer lainnya. Semua nomor virtual
                aktif instan setelah pembayaran dan dilengkapi garansi 100% uang kembali jika
                OTP tidak masuk dalam 20 menit.
              </p>
              <p className="text-sm md:text-base text-gray-600 leading-relaxed mb-3">
                Harga nokos di Zuxop sangat terjangkau, mulai dari{' '}
                <strong className="text-violet-600">
                  {formatIDR(minPriceOverall || 2000)}
                </strong>
                . Pilih aplikasi yang Anda butuhkan, lalu pilih negara dan operator sesuai
                preferensi. Proses pembayaran cepat via QRIS, transfer bank, OVO, DANA, atau
                e-wallet lainnya. Cocok untuk kebutuhan registrasi akun, verifikasi WhatsApp
                Business, akun trading kripto, hingga uji coba aplikasi internasional.
              </p>
              <p className="text-sm md:text-base text-gray-600 leading-relaxed">
                Zuxop telah dipercaya oleh{' '}
                <strong className="text-gray-900">50.000+ pelanggan</strong> di seluruh
                Indonesia dan luar negeri. Tim customer service kami siap melayani 24/7 via
                live chat, email, dan WhatsApp untuk memastikan setiap transaksi Anda berjalan
                lancar.
              </p>
            </div>
          </section>

          {/* ─── CTA ──────────────────────────────────────────────── */}
          <section className="py-16 bg-gradient-to-br from-violet-600 via-violet-700 to-indigo-800 text-white relative overflow-hidden">
            <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_70%_50%,white_1px,transparent_1px)] bg-[length:24px_24px]" />
            <div className="container mx-auto px-4 text-center relative z-10">
              <Badge className="mb-4 bg-white/20 text-white border-white/30 backdrop-blur-sm hover:bg-white/30">
                <Sparkles className="w-3 h-3 mr-1 text-yellow-300" />
                Mulai Sekarang
              </Badge>
              <h2 className="text-2xl md:text-4xl font-bold mb-4">
                Siap Beli Nokos untuk Aplikasi Favoritmu?
              </h2>
              <p className="text-white/90 mb-8 max-w-2xl mx-auto text-base md:text-lg">
                Bergabung dengan 50.000+ pengguna yang sudah mempercayai Zuxop untuk
                kebutuhan verifikasi OTP mereka.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Button
                  size="lg"
                  onClick={() => navigate('/nokos')}
                  className="bg-yellow-400 text-gray-900 hover:bg-yellow-300 font-bold px-8"
                >
                  <Zap className="w-5 h-5 mr-2" />
                  Pesan Nokos Sekarang
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => navigate('/nokos')}
                  className="border-white/40 text-white bg-white/10 hover:bg-white hover:text-violet-700 font-semibold backdrop-blur-sm"
                >
                  <ArrowLeft className="w-5 h-5 mr-2" />
                  Kembali ke Halaman Nokos
                </Button>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-4 mt-8 text-sm text-white/80">
                <span className="flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-green-300" />
                  Tanpa biaya tersembunyi
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-green-300" />
                  Refund otomatis
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-green-300" />
                  Support 24/7
                </span>
              </div>
            </div>
          </section>
        </main>

        <Footer />
      </div>
    </>
  )
}

// ─── Sub-components ────────────────────────────────────────
function CategoryPill({
  active,
  onClick,
  label,
  count,
  icon: Icon,
}: {
  active: boolean
  onClick: () => void
  label: string
  count: number
  icon: React.ComponentType<{ className?: string }>
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${active
        ? 'bg-violet-600 text-white border-violet-600 shadow-md'
        : 'bg-white text-gray-700 border-gray-200 hover:border-violet-300 hover:bg-violet-50'
        }`}
    >
      <Icon className="w-3.5 h-3.5" />
      {label}
      <span
        className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-white/20' : 'bg-gray-100 text-gray-600'
          }`}
      >
        {count}
      </span>
    </button>
  )
}

function AppGrid({
  apps,
  highlightPopular = false,
}: {
  apps: AppItem[]
  highlightPopular?: boolean
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
      {apps.map((app) => (
        <AppCard key={app.product} app={app} highlight={highlightPopular} />
      ))}
    </div>
  )
}

function AppCard({ app, highlight }: { app: AppItem; highlight?: boolean }) {
  const slug = generateAppSlug(app.label)

  return (
    <Link
      to={`/nokos/${slug}`}
      className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 rounded-xl"
      aria-label={`Beli nokos ${app.label} mulai ${formatIDR(app.minPrice)}`}
    >
      <Card
        className={`h-full border transition-all duration-300 hover:-translate-y-1 ${highlight
          ? 'border-orange-200 shadow-md bg-gradient-to-br from-orange-50 via-white to-amber-50 hover:shadow-xl'
          : 'border-gray-200 shadow-sm hover:shadow-md hover:border-violet-300 bg-white'
          }`}
      >
        <CardContent className="p-3.5 text-center relative">
          {highlight && (
            <Badge className="absolute top-2 right-2 bg-orange-500 text-white border-0 text-[9px] px-1.5 py-0 h-4">
              <TrendingUp className="w-2.5 h-2.5" />
            </Badge>
          )}

          <div className="relative w-12 h-12 mx-auto mb-2.5 rounded-xl bg-gray-50 group-hover:bg-violet-50 transition-colors flex items-center justify-center p-1.5">
            <img
              src={app.icon}
              alt={app.label}
              loading="lazy"
              className="w-full h-full object-contain"
              onError={(e) => {
                const img = e.target as HTMLImageElement
                img.onerror = null
                img.src = '/images/logo-zuxop.svg'
              }}
            />
          </div>

          <h3 className="text-sm font-semibold text-gray-900 line-clamp-1 group-hover:text-violet-600 transition-colors">
            {app.label}
          </h3>

          <div className="mt-1.5 space-y-0.5">
            {app.minPrice > 0 && (
              <p className="text-[11px] font-bold text-violet-600">
                Mulai {formatIDR(app.minPrice)}
              </p>
            )}
            <div className="flex items-center justify-center gap-2 text-[10px] text-gray-500">
              <span className="flex items-center gap-0.5" title={`${app.countryCount} negara`}>
                <Globe className="w-2.5 h-2.5" />
                {app.countryCount}
              </span>
              <span aria-hidden className="text-gray-300">•</span>
              <span
                className="flex items-center gap-0.5"
                title={`${app.totalStock.toLocaleString('id-ID')} stok`}
              >
                <Package className="w-2.5 h-2.5" />
                {compactNumber(app.totalStock)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}

function EmptyState({
  search,
  onReset,
  message,
}: {
  search: string
  onReset: () => void
  message?: string
}) {
  return (
    <Card className="border-0 shadow-sm max-w-lg mx-auto">
      <CardContent className="p-10 text-center">
        <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
          <Search className="w-8 h-8 text-gray-400" />
        </div>
        <h3 className="font-bold text-gray-900 mb-1">Tidak ada hasil</h3>
        <p className="text-sm text-gray-600 mb-4">
          {message || (search ? `Aplikasi "${search}" tidak ditemukan.` : 'Tidak ada aplikasi yang cocok.')}
        </p>
        <Button onClick={onReset} variant="outline">
          <RefreshCw className="w-4 h-4 mr-2" />
          Reset Filter
        </Button>
      </CardContent>
    </Card>
  )
}

export default NokosAppsPage
