import { useEffect, useMemo, useState, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Search,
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
  MapPin,
  Flag,
  HelpCircle,
  Quote,
} from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent } from '@/shared/components/ui/card'
import { Badge } from '@/shared/components/ui/badge'
import { Input } from '@/shared/components/ui/input'
import { Header, Footer } from '@/shared/components'
import SEO from '@/shared/components/SEO'
import { generateCountrySlug } from '@/utils/nokosCountrySEO'
import { useQuery } from '@tanstack/react-query'

// ─── Country display name mapping ──────────────────────────
const DISPLAY_NAMES: Record<string, string> = {
  indonesia: 'Indonesia',
  india: 'India',
  philippines: 'Filipina',
  vietnam: 'Vietnam',
  thailand: 'Thailand',
  malaysia: 'Malaysia',
  singapore: 'Singapura',
  japan: 'Jepang',
  korea: 'Korea Selatan',
  china: 'China',
  hongkong: 'Hong Kong',
  taiwan: 'Taiwan',
  cambodia: 'Kamboja',
  laos: 'Laos',
  myanmar: 'Myanmar',
  mongolia: 'Mongolia',
  nepal: 'Nepal',
  srilanka: 'Sri Lanka',
  bangladesh: 'Bangladesh',
  pakistan: 'Pakistan',
  afghanistan: 'Afganistan',
  usa: 'Amerika Serikat',
  unitedstates: 'Amerika Serikat',
  england: 'Inggris',
  unitedkingdom: 'Inggris',
  uk: 'Inggris',
  canada: 'Kanada',
  australia: 'Australia',
  newzealand: 'Selandia Baru',
  germany: 'Jerman',
  france: 'Prancis',
  netherlands: 'Belanda',
  italy: 'Italia',
  spain: 'Spanyol',
  portugal: 'Portugal',
  russia: 'Rusia',
  turkey: 'Turki',
  poland: 'Polandia',
  ukraine: 'Ukraina',
  romania: 'Rumania',
  czech: 'Ceko',
  hungary: 'Hungaria',
  austria: 'Austria',
  switzerland: 'Swiss',
  belgium: 'Belgium',
  sweden: 'Swedia',
  norway: 'Norwegia',
  denmark: 'Denmark',
  finland: 'Finlandia',
  ireland: 'Ireland',
  greece: 'Yunani',
  croatia: 'Kroasia',
  serbia: 'Serbia',
  bulgaria: 'Bulgaria',
  slovakia: 'Slovakia',
  slovenia: 'Slovenia',
  estonia: 'Estonia',
  latvia: 'Latvia',
  lithuania: 'Lithuania',
  iceland: 'Islandia',
  luxembourg: 'Luxembourg',
  malta: 'Malta',
  cyprus: 'Siprus',
  albania: 'Albania',
  montenegro: 'Montenegro',
  northmacedonia: 'Makedonia Utara',
  moldova: 'Moldova',
  belarus: 'Belarus',
  georgia: 'Georgia',
  armenia: 'Armenia',
  azerbaijan: 'Azerbaijan',
  kazakhstan: 'Kazakhstan',
  uzbekistan: 'Uzbekistan',
  kyrgyzstan: 'Kyrgyzstan',
  tajikistan: 'Tajikistan',
  turkmenistan: 'Turkmenistan',
  saudiarabia: 'Arab Saudi',
  uae: 'Uni Emirat Arab',
  israel: 'Israel',
  iran: 'Iran',
  iraq: 'Irak',
  kuwait: 'Kuwait',
  qatar: 'Qatar',
  oman: 'Oman',
  bahrain: 'Bahrain',
  jordan: 'Yordania',
  lebanon: 'Lebanon',
  egypt: 'Mesir',
  morocco: 'Maroko',
  algeria: 'Aljazair',
  tunisia: 'Tunisia',
  nigeria: 'Nigeria',
  southafrica: 'Afrika Selatan',
  kenya: 'Kenya',
  tanzania: 'Tanzania',
  uganda: 'Uganda',
  ghana: 'Ghana',
  ethiopia: 'Ethiopia',
  cameroon: 'Kamerun',
  senegal: 'Senegal',
  zimbabwe: 'Zimbabwe',
  zambia: 'Zambia',
  brazil: 'Brasil',
  mexico: 'Meksiko',
  argentina: 'Argentina',
  colombia: 'Kolombia',
  chile: 'Chili',
  peru: 'Peru',
  brunei: 'Brunei',
  timorleste: 'Timor Leste',
  maldives: 'Maladewa',
  fiji: 'Fiji',
}

// Popular countries (shown first)
const POPULAR_COUNTRIES = [
  'Indonesia', 'Amerika Serikat', 'Inggris', 'India', 'Singapura',
  'Malaysia', 'Thailand', 'Filipina', 'Australia', 'Kanada',
  'Jerman', 'Prancis', 'Belanda', 'Rusia', 'Brasil',
]

// ─── Region mapping ─────────────────────────────────────────
type RegionKey = 'all' | 'asia' | 'europe' | 'america' | 'middleeast' | 'africa' | 'oceania'

const REGION_DEFINITIONS: Array<{
  key: RegionKey
  label: string
  icon: React.ComponentType<{ className?: string }>
  countries: string[]
}> = [
    {
      key: 'asia',
      label: 'Asia',
      icon: Globe,
      countries: [
        'Indonesia', 'India', 'Filipina', 'Vietnam', 'Thailand', 'Malaysia', 'Singapura',
        'Jepang', 'Korea Selatan', 'China', 'Hong Kong', 'Taiwan', 'Kamboja', 'Laos',
        'Myanmar', 'Mongolia', 'Nepal', 'Sri Lanka', 'Bangladesh', 'Pakistan', 'Afganistan',
        'Kazakhstan', 'Uzbekistan', 'Kyrgyzstan', 'Tajikistan', 'Turkmenistan',
        'Brunei', 'Timor Leste', 'Maladewa',
      ],
    },
    {
      key: 'europe',
      label: 'Eropa',
      icon: Flag,
      countries: [
        'Inggris', 'Jerman', 'Prancis', 'Belanda', 'Italia', 'Spanyol', 'Portugal',
        'Rusia', 'Turki', 'Polandia', 'Ukraina', 'Rumania', 'Ceko', 'Hungaria',
        'Austria', 'Swiss', 'Belgium', 'Swedia', 'Norwegia', 'Denmark', 'Finlandia',
        'Ireland', 'Yunani', 'Kroasia', 'Serbia', 'Bulgaria', 'Slovakia', 'Slovenia',
        'Estonia', 'Latvia', 'Lithuania', 'Islandia', 'Luxembourg', 'Malta', 'Siprus',
        'Albania', 'Montenegro', 'Makedonia Utara', 'Moldova', 'Belarus', 'Georgia',
        'Armenia', 'Azerbaijan',
      ],
    },
    {
      key: 'america',
      label: 'Amerika',
      icon: Globe,
      countries: [
        'Amerika Serikat', 'Kanada', 'Brasil', 'Meksiko', 'Argentina', 'Kolombia',
        'Chili', 'Peru',
      ],
    },
    {
      key: 'middleeast',
      label: 'Timur Tengah',
      icon: MapPin,
      countries: [
        'Arab Saudi', 'Uni Emirat Arab', 'Israel', 'Iran', 'Irak', 'Kuwait',
        'Qatar', 'Oman', 'Bahrain', 'Yordania', 'Lebanon',
      ],
    },
    {
      key: 'africa',
      label: 'Afrika',
      icon: Globe,
      countries: [
        'Mesir', 'Maroko', 'Aljazair', 'Tunisia', 'Nigeria', 'Afrika Selatan',
        'Kenya', 'Tanzania', 'Uganda', 'Ghana', 'Ethiopia', 'Kamerun', 'Senegal',
        'Zimbabwe', 'Zambia',
      ],
    },
    {
      key: 'oceania',
      label: 'Oseania',
      icon: Globe,
      countries: ['Australia', 'Selandia Baru', 'Fiji'],
    },
  ]

function getRegionForCountry(countryDisplay: string): RegionKey {
  for (const region of REGION_DEFINITIONS) {
    if (region.countries.includes(countryDisplay)) return region.key
  }
  return 'asia'
}

// ─── Utils ──────────────────────────────────────────────────
function getCountryDisplayName(country: string): string {
  return DISPLAY_NAMES[country.toLowerCase().replace(/[\s\-_]/g, '')] || country.charAt(0).toUpperCase() + country.slice(1)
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

interface CountryItem {
  country: string
  display: string
  flag: string
  code: string
  totalStock: number
  appCount: number
  minPrice: number
  isPopular: boolean
  region: RegionKey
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
  { icon: Globe, label: 'Negara', getValue: (n: number) => `${n}+` },
  { icon: Package, label: 'Aplikasi', getValue: () => '500+' },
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
    text: 'Beli nokos dari negara US untuk verifikasi WA Business, langsung aktif dalam 10 detik!',
    rating: 5,
  },
  {
    name: 'Siti Nurhayati',
    role: 'E-Commerce Seller',
    text: 'Banyak pilihan negara dan harga paling murah dibanding kompetitor. Sudah langganan 1 tahun.',
    rating: 5,
  },
  {
    name: 'Budi Santoso',
    role: 'Crypto Trader',
    text: 'Buat verifikasi Binance pakai nomor UK dan Singapore, garansinya benar-benar bekerja.',
    rating: 5,
  },
]

const FAQ_ITEMS = [
  {
    q: 'Apa itu nomor virtual (nokos) dari negara lain?',
    a: 'Nokos (nomor virtual) adalah nomor telepon sementara dari berbagai negara yang digunakan untuk menerima SMS OTP tanpa harus memiliki SIM card fisik dari negara tersebut.',
  },
  {
    q: 'Negara apa saja yang tersedia?',
    a: 'Kami menyediakan nomor virtual dari 180+ negara termasuk Amerika Serikat, Inggris, India, Singapura, Malaysia, Australia, Kanada, Jerman, Prancis, dan banyak lagi.',
  },
  {
    q: 'Berapa harga nomor virtual dari luar negeri?',
    a: 'Harga bervariasi tergantung negara dan aplikasi. Mulai dari Rp 2.000 untuk negara tertentu. Negara populer seperti US dan UK biasanya mulai dari Rp 5.000.',
  },
  {
    q: 'Apakah nomor dari semua negara bisa untuk WhatsApp?',
    a: 'Tidak semua negara mendukung semua aplikasi. Ketersediaan layanan tergantung pada operator dan negara. Pilih negara untuk melihat aplikasi yang tersedia.',
  },
  {
    q: 'Bagaimana cara memilih negara yang tepat?',
    a: 'Pilih negara sesuai kebutuhan verifikasi. Untuk akun internasional, US, UK, atau Singapura biasanya memiliki tingkat keberhasilan tinggi. Untuk akun lokal, pilih Indonesia.',
  },
  {
    q: 'Apakah ada garansi untuk semua negara?',
    a: 'Ya, semua nomor virtual dari negara manapun dilengkapi garansi 100% uang kembali jika OTP tidak masuk dalam 20 menit.',
  },
]

// ─── Country code mapping ───────────────────────────────────
const COUNTRY_CODES: Record<string, string> = {
  indonesia: 'id', india: 'in', philippines: 'ph', vietnam: 'vn',
  thailand: 'th', malaysia: 'my', singapore: 'sg', japan: 'jp',
  korea: 'kr', china: 'cn', hongkong: 'hk', taiwan: 'tw',
  cambodia: 'kh', laos: 'la', myanmar: 'mm', mongolia: 'mn',
  nepal: 'np', srilanka: 'lk', bangladesh: 'bd', pakistan: 'pk',
  afghanistan: 'af', usa: 'us', unitedstates: 'us', england: 'gb',
  unitedkingdom: 'gb', uk: 'gb', canada: 'ca', australia: 'au',
  newzealand: 'nz', germany: 'de', france: 'fr', netherlands: 'nl',
  italy: 'it', spain: 'es', portugal: 'pt', russia: 'ru',
  turkey: 'tr', poland: 'pl', ukraine: 'ua', romania: 'ro',
  czech: 'cz', hungary: 'hu', austria: 'at', switzerland: 'ch',
  belgium: 'be', sweden: 'se', norway: 'no', denmark: 'dk',
  finland: 'fi', ireland: 'ie', greece: 'gr', croatia: 'hr',
  serbia: 'rs', bulgaria: 'bg', slovakia: 'sk', slovenia: 'si',
  estonia: 'ee', latvia: 'lv', lithuania: 'lt', iceland: 'is',
  luxembourg: 'lu', malta: 'mt', cyprus: 'cy', albania: 'al',
  montenegro: 'me', northmacedonia: 'mk', moldova: 'md', belarus: 'by',
  georgia: 'ge', armenia: 'am', azerbaijan: 'az', kazakhstan: 'kz',
  uzbekistan: 'uz', kyrgyzstan: 'kg', tajikistan: 'tj', turkmenistan: 'tm',
  saudiarabia: 'sa', uae: 'ae', israel: 'il', iran: 'ir',
  iraq: 'iq', kuwait: 'kw', qatar: 'qa', oman: 'om',
  bahrain: 'bh', jordan: 'jo', lebanon: 'lb', egypt: 'eg',
  morocco: 'ma', algeria: 'dz', tunisia: 'tn', nigeria: 'ng',
  southafrica: 'za', kenya: 'ke', tanzania: 'tz', uganda: 'ug',
  ghana: 'gh', ethiopia: 'et', cameroon: 'cm', senegal: 'sn',
  zimbabwe: 'zw', zambia: 'zm', brazil: 'br', mexico: 'mx',
  argentina: 'ar', colombia: 'co', chile: 'cl', peru: 'pe',
  brunei: 'bn', timorleste: 'tl', maldives: 'mv', fiji: 'fj',
}

function getCodeForCountry(country: string): string {
  const key = country.toLowerCase().replace(/[\s\-_]/g, '')
  return COUNTRY_CODES[key] || 'id'
}

// ─── Main page ──────────────────────────────────────────────
export function NokosNegaraPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [activeRegion, setActiveRegion] = useState<RegionKey>('all')
  const [activeLetter, setActiveLetter] = useState<string>('')
  const [sortBy, setSortBy] = useState<SortOption>('popular')
  const [showAllOther, setShowAllOther] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  useEffect(() => { window.scrollTo(0, 0) }, [])

  // React Query cache — sama queryKey dengan NokosAppsPage sehingga
  // jika user sudah buka /nokos/apps, /nokos/negara langsung dari cache (0ms)
  const { data: catalogRows = [], isLoading: loading, error: queryError } = useQuery({
    queryKey: ['nokos', 'catalog_full'],
    queryFn: async () => {
      const res = await fetch('/api/nokos/catalog?mode=catalog_full', {
        headers: { Accept: 'application/json' },
      })
      if (!res.ok) throw new Error(`catalog_full HTTP ${res.status}`)
      const json = await res.json()
      return Array.isArray(json?.data) ? json.data as Array<{ country: string; product: string; stock: number; price_idr: number }> : []
    },
    staleTime: 3 * 60 * 60 * 1000,   // 3 jam
    gcTime: 12 * 60 * 60 * 1000,   // 12 jam
    retry: 2,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  })

  const error = queryError ? (queryError as Error).message : null

  // Build country list dari catalog rows
  const countries = useMemo(() => {
    if (!catalogRows.length) return []

    const map = new Map<string, { totalStock: number; apps: Set<string>; minPrice: number }>()
    for (const row of catalogRows) {
      if (!row.country) continue
      if (!map.has(row.country)) map.set(row.country, { totalStock: 0, apps: new Set(), minPrice: row.price_idr })
      const entry = map.get(row.country)!
      entry.totalStock += row.stock
      entry.apps.add(row.product)
      if (row.price_idr < entry.minPrice) entry.minPrice = row.price_idr
    }

    const list: CountryItem[] = Array.from(map.entries()).map(([country, info]) => {
      const display = getCountryDisplayName(country)
      const code = getCodeForCountry(country)
      return {
        country,
        display,
        flag: `https://flagcdn.com/w80/${code}.png`,
        code,
        totalStock: info.totalStock,
        appCount: info.apps.size,
        minPrice: info.minPrice,
        isPopular: POPULAR_COUNTRIES.includes(display),
        region: getRegionForCountry(display),
        letter: display.charAt(0).toUpperCase().match(/[A-Z]/) ? display.charAt(0).toUpperCase() : '#',
      }
    })

    list.sort((a, b) => {
      if (a.isPopular && !b.isPopular) return -1
      if (!a.isPopular && b.isPopular) return 1
      if (a.isPopular && b.isPopular) {
        return POPULAR_COUNTRIES.indexOf(a.display) - POPULAR_COUNTRIES.indexOf(b.display)
      }
      return b.totalStock - a.totalStock
    })

    return list
  }, [catalogRows])

  // Available alphabet letters
  const availableLetters = useMemo(() => {
    const set = new Set<string>()
    countries.forEach((c) => set.add(c.letter))
    return Array.from(set).sort((a, b) => {
      if (a === '#') return 1
      if (b === '#') return -1
      return a.localeCompare(b)
    })
  }, [countries])

  // Available regions with counts
  const regionCounts = useMemo(() => {
    const counts: Record<string, number> = { all: countries.length }
    countries.forEach((c) => {
      counts[c.region] = (counts[c.region] || 0) + 1
    })
    return counts
  }, [countries])

  // Sort function
  const sortCountries = useCallback(
    (list: CountryItem[]): CountryItem[] => {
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
          arr.sort((a, b) => a.display.localeCompare(b.display))
          break
        case 'popular':
        default:
          arr.sort((a, b) => {
            if (a.isPopular && !b.isPopular) return -1
            if (!a.isPopular && b.isPopular) return 1
            if (a.isPopular && b.isPopular) {
              const ai = POPULAR_COUNTRIES.indexOf(a.display)
              const bi = POPULAR_COUNTRIES.indexOf(b.display)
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
  const filteredCountries = useMemo(() => {
    let list = countries
    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter(
        (c) => c.country.toLowerCase().includes(q) || c.display.toLowerCase().includes(q),
      )
    }
    if (activeRegion !== 'all') {
      list = list.filter((c) => c.region === activeRegion)
    }
    if (activeLetter) {
      list = list.filter((c) => c.letter === activeLetter)
    }
    return sortCountries(list)
  }, [countries, search, activeRegion, activeLetter, sortCountries])

  const popularCountriesList = useMemo(
    () => countries.filter((c) => c.isPopular).slice(0, 15),
    [countries],
  )

  const hasFilter = !!(search.trim() || activeRegion !== 'all' || activeLetter || sortBy !== 'popular')

  const resetFilters = () => {
    setSearch('')
    setActiveRegion('all')
    setActiveLetter('')
    setSortBy('popular')
  }

  // ─── SEO ──────────────────────────────────────────────────
  const totalCountries = countries.length
  const totalStock = countries.reduce((sum, c) => sum + c.totalStock, 0)
  const minPriceOverall = countries.length
    ? Math.min(...countries.filter((c) => c.minPrice > 0).map((c) => c.minPrice))
    : 2000

  const pageUrl = 'https://zuxop.com/nokos/negara'
  const seoTitle = `Daftar ${totalCountries || '180'}+ Negara Nomor Virtual (Nokos) Murah | Zuxop`
  const seoDesc = `Pilih dari ${totalCountries || '180'}+ negara untuk beli nomor virtual (nokos) murah. Indonesia, Amerika Serikat, Inggris, India, Singapura, dan banyak lagi. Harga mulai ${formatIDR(minPriceOverall || 2000)}, aktif instan, garansi 100%.`
  const seoKeywords = 'nokos negara, daftar negara nokos, nomor virtual semua negara, virtual number countries, nokos indonesia, nokos usa, nokos uk, nokos india, nokos singapore, beli nomor virtual luar negeri, nokos murah 2026'

  // Structured Data
  const structuredData = useMemo(() => {
    const breadcrumb = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Beranda', item: 'https://zuxop.com' },
        { '@type': 'ListItem', position: 2, name: 'Nokos', item: 'https://zuxop.com/nokos' },
        { '@type': 'ListItem', position: 3, name: 'Daftar Negara', item: pageUrl },
      ],
    }

    const topCountriesForSchema = countries.slice(0, 30)
    const itemList = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Daftar Negara Nokos Tersedia di Zuxop',
      numberOfItems: totalCountries,
      itemListElement: topCountriesForSchema.map((c, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: `https://zuxop.com/nokos/negara/${generateCountrySlug(c.display)}`,
        name: `Nokos ${c.display}`,
        image: c.flag,
      })),
    }

    const service = {
      '@context': 'https://schema.org',
      '@type': 'Service',
      serviceType: 'Virtual Number / OTP Verification',
      provider: { '@type': 'Organization', name: 'Zuxop', url: 'https://zuxop.com' },
      areaServed: 'Worldwide',
      description: seoDesc,
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'IDR',
        lowPrice: minPriceOverall || 2000,
        offerCount: totalStock || 1000,
        availability: 'https://schema.org/InStock',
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

    return [breadcrumb, itemList, service, faq]
  }, [countries, totalCountries, totalStock, minPriceOverall, seoDesc])

  return (
    <>
      <SEO
        title={seoTitle}
        description={seoDesc}
        keywords={seoKeywords}
        canonical={pageUrl}
        canonicalPath="/nokos/negara"
        ogType="website"
        productPrice={String(minPriceOverall || 2000)}
        productAvailability="InStock"
        jsonLd={structuredData as Record<string, unknown>[]}
      />

      <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white flex flex-col">
        <Header />

        <main className="flex-1">
          {/* ─── Hero ─────────────────────────────────────────────── */}
          <section className="relative bg-gradient-to-br from-emerald-600 via-teal-700 to-cyan-800 text-white overflow-hidden">
            <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_30%_50%,white_1px,transparent_1px)] bg-[length:24px_24px]" />
            <div className="absolute top-10 -right-20 w-96 h-96 bg-teal-400/30 rounded-full blur-3xl" />
            <div className="absolute bottom-10 -left-20 w-[28rem] h-[28rem] bg-cyan-400/30 rounded-full blur-3xl" />

            <div className="container mx-auto px-4 sm:px-6 py-12 md:py-20 relative z-10">
              {/* Breadcrumb */}
              <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-white/70 mb-8">
                <Link to="/" className="hover:text-white transition-colors">Beranda</Link>
                <span aria-hidden>/</span>
                <Link to="/nokos" className="hover:text-white transition-colors">Nokos</Link>
                <span aria-hidden>/</span>
                <span className="text-white font-medium">Daftar Negara</span>
              </nav>

              <div className="grid md:grid-cols-2 gap-10 items-center max-w-6xl mx-auto">
                {/* Left content */}
                <div>
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 mb-5">
                    <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                    <span className="text-xs font-semibold uppercase tracking-wide">
                      {totalCountries > 0 ? `${totalCountries}+ Negara Tersedia` : 'Memuat negara...'}
                    </span>
                  </div>

                  <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold leading-tight mb-5">
                    Nomor Virtual dari
                    <br />
                    <span className="bg-gradient-to-r from-yellow-300 via-amber-300 to-orange-300 bg-clip-text text-transparent">
                      180+ Negara
                    </span>
                  </h1>

                  <p className="text-base md:text-lg text-white/90 mb-6 max-w-xl">
                    Pilih negara sesuai kebutuhan verifikasi OTP Anda. Tersedia nomor dari{' '}
                    <strong className="text-yellow-300">Amerika Serikat</strong>,{' '}
                    <strong className="text-yellow-300">Inggris</strong>,{' '}
                    <strong className="text-yellow-300">India</strong>,{' '}
                    <strong className="text-yellow-300">Singapura</strong>, dan banyak lagi.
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
                      onClick={() => document.getElementById('countries-list')?.scrollIntoView({ behavior: 'smooth' })}
                      className="bg-yellow-400 text-gray-900 hover:bg-yellow-300 font-semibold"
                    >
                      <Search className="w-4 h-4 mr-2" />
                      Cari Negara
                    </Button>
                    <Button
                      size="lg"
                      variant="outline"
                      onClick={() => navigate('/nokos')}
                      className="border-white/40 text-white bg-white/10 hover:bg-white hover:text-teal-700 font-semibold backdrop-blur-sm"
                    >
                      <Zap className="w-4 h-4 mr-2" />
                      Pesan Langsung
                    </Button>
                  </div>
                </div>

                {/* Right - flag collage */}
                <div className="hidden md:block">
                  <div className="relative">
                    <div className="grid grid-cols-4 gap-3 max-w-md ml-auto">
                      {popularCountriesList.slice(0, 12).map((c, i) => (
                        <div
                          key={c.country}
                          className="aspect-square rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-3 flex items-center justify-center hover:scale-110 hover:bg-white/20 transition-all duration-300"
                          style={{ transform: `translateY(${(i % 4) * 4}px)` }}
                        >
                          <img
                            src={c.flag}
                            alt={c.display}
                            className="w-full h-full object-contain drop-shadow-lg rounded"
                            loading="lazy"
                            onError={(e) => {
                              const img = e.target as HTMLImageElement
                              if (!img.dataset.proxyTried) {
                                const originalSrc = img.src
                                img.dataset.proxyTried = '1'
                                if (!originalSrc.includes('/api/image-proxy')) {
                                  img.src = `/api/image-proxy?url=${encodeURIComponent(originalSrc)}`
                                  return
                                }
                              }
                              img.onerror = null
                              img.style.display = 'none'
                              const code = c.code || ''
                              const span = document.createElement('span')
                              span.textContent = code
                                ? String.fromCodePoint(...[...code.toUpperCase()].map(ch => 0x1F1E6 + ch.charCodeAt(0) - 65))
                                : '🌐'
                              span.style.cssText = 'font-size:2rem;display:flex;align-items:center;justify-content:center;width:100%;height:100%'
                              img.parentElement?.appendChild(span)
                            }}
                          />
                        </div>
                      ))}
                    </div>
                    {popularCountriesList.length > 0 && (
                      <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-yellow-400 text-gray-900 text-xs font-bold shadow-lg">
                        +{Math.max(0, totalCountries - 12)} negara lainnya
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
                    <div className="w-9 h-9 md:w-11 md:h-11 rounded-xl bg-gradient-to-br from-teal-100 to-emerald-100 flex items-center justify-center flex-shrink-0">
                      <s.icon className="w-4 h-4 md:w-5 md:h-5 text-teal-600" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-base md:text-xl font-bold text-gray-900 truncate">
                        {s.getValue(totalCountries)}
                      </div>
                      <div className="text-[10px] md:text-xs text-gray-500 truncate">{s.label}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* ─── Search & Filter Toolbar ──────────────────────────── */}
          <section id="countries-list" className="py-8 scroll-mt-20">
            <div className="container mx-auto px-4">
              {/* Search bar */}
              <div className="max-w-2xl mx-auto mb-6">
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
                  <Input
                    type="search"
                    placeholder="Cari negara (Indonesia, Amerika, Inggris...)"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-12 pr-12 h-14 bg-white text-gray-900 placeholder:text-gray-400 border border-gray-200 focus-visible:border-teal-400 shadow-sm rounded-2xl text-base"
                    aria-label="Cari negara nokos"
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

              {/* Regions */}
              <div className="mb-5">
                <div className="flex items-center gap-2 mb-3">
                  <Filter className="w-4 h-4 text-teal-600" />
                  <h3 className="text-sm font-semibold text-gray-900">Wilayah</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  <RegionPill
                    active={activeRegion === 'all'}
                    onClick={() => setActiveRegion('all')}
                    label="Semua"
                    count={regionCounts.all || 0}
                    icon={Globe}
                  />
                  {REGION_DEFINITIONS.map((region) => {
                    const count = regionCounts[region.key] || 0
                    if (count === 0) return null
                    return (
                      <RegionPill
                        key={region.key}
                        active={activeRegion === region.key}
                        onClick={() => setActiveRegion(region.key)}
                        label={region.label}
                        count={count}
                        icon={region.icon}
                      />
                    )
                  })}
                </div>
              </div>

              {/* Alphabet Index + Sort */}
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-5">
                <div className="flex flex-wrap items-center gap-1.5 max-w-full">
                  <span className="text-xs font-semibold text-gray-500 mr-1">A-Z:</span>
                  <button
                    type="button"
                    onClick={() => setActiveLetter('')}
                    className={`px-2 py-1 rounded-md text-xs font-medium transition-colors ${activeLetter === '' ? 'bg-teal-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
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
                        ? 'bg-teal-600 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-teal-100 hover:text-teal-700'
                        }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {hasFilter && (
                    <Button variant="ghost" size="sm" onClick={resetFilters} className="text-gray-600 hover:text-teal-600">
                      <X className="w-3.5 h-3.5 mr-1" />
                      Reset
                    </Button>
                  )}
                  <div className="relative">
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      className="h-9 pl-3 pr-8 rounded-lg border border-gray-200 bg-white text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-teal-400 cursor-pointer appearance-none"
                      aria-label="Urutkan"
                    >
                      {SORT_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>Urutkan: {o.label}</option>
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
                    <div key={i} className="h-36 bg-gray-100 rounded-xl animate-pulse" />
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
                    <h3 className="font-bold text-lg text-gray-900 mb-1">Gagal Memuat Data</h3>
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
                        <h2 className="text-lg font-bold text-gray-900">Hasil Pencarian</h2>
                        <span className="text-sm text-gray-500">{filteredCountries.length} negara</span>
                      </div>

                      {filteredCountries.length === 0 ? (
                        <EmptyState search={search} onReset={resetFilters} />
                      ) : (
                        <CountryGrid countries={filteredCountries} />
                      )}
                    </>
                  ) : (
                    <>
                      {/* Popular */}
                      {popularCountriesList.length > 0 && (
                        <div className="mb-10">
                          <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg md:text-xl font-bold text-gray-900 flex items-center gap-2">
                              <TrendingUp className="w-5 h-5 text-orange-500" />
                              Negara Populer
                            </h2>
                            <Badge className="bg-orange-100 text-orange-700 hover:bg-orange-100 border-0">
                              <Star className="w-3 h-3 mr-1 fill-current" />
                              Top Pilihan
                            </Badge>
                          </div>
                          <CountryGrid countries={popularCountriesList} highlightPopular />
                        </div>
                      )}

                      {/* Other countries */}
                      {(() => {
                        const others = sortCountries(countries.filter((c) => !c.isPopular))
                        if (others.length === 0) return null
                        const visible = showAllOther ? others : others.slice(0, 36)
                        return (
                          <div>
                            <div className="flex items-center justify-between mb-4">
                              <h2 className="text-lg md:text-xl font-bold text-gray-900 flex items-center gap-2">
                                <Globe className="w-5 h-5 text-teal-600" />
                                Semua Negara
                              </h2>
                              <span className="text-sm text-gray-500">{others.length} negara</span>
                            </div>

                            <CountryGrid countries={visible} />

                            {others.length > 36 && (
                              <div className="text-center mt-6">
                                <Button
                                  variant="outline"
                                  size="lg"
                                  onClick={() => setShowAllOther(!showAllOther)}
                                  className="min-w-[240px] border-teal-200 hover:bg-teal-50"
                                >
                                  {showAllOther
                                    ? 'Tampilkan Lebih Sedikit'
                                    : `Lihat Semua ${others.length} Negara`}
                                  {!showAllOther && <ArrowRight className="w-4 h-4 ml-2" />}
                                </Button>
                              </div>
                            )}
                          </div>
                        )
                      })()}

                      {countries.length === 0 && (
                        <EmptyState search={search} onReset={resetFilters} message="Belum ada negara yang tersedia. Silakan coba beberapa saat lagi." />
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
                <Badge className="mb-3 bg-teal-100 text-teal-700 hover:bg-teal-100 border-0">
                  <Award className="w-3 h-3 mr-1" />
                  Kenapa Zuxop?
                </Badge>
                <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">
                  Platform Nokos Terpercaya dari 180+ Negara
                </h2>
                <p className="text-gray-600">
                  Kami adalah pilihan utama 50.000+ pengguna untuk verifikasi OTP cepat, murah, dan bergaransi dari seluruh dunia.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {FEATURES.map((f) => (
                  <Card key={f.title} className="border-0 shadow-md hover:shadow-xl hover:-translate-y-1 transition-all overflow-hidden group">
                    <div className={`h-1 bg-gradient-to-r ${f.color}`} />
                    <CardContent className="p-5">
                      <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${f.color} flex items-center justify-center mb-3 group-hover:scale-110 transition-transform`}>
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
                <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">Apa Kata Mereka?</h2>
                <p className="text-gray-600">Ribuan pengguna sudah membuktikan kualitas layanan kami.</p>
              </div>

              <div className="grid md:grid-cols-3 gap-5 max-w-5xl mx-auto">
                {TESTIMONIALS.map((t, i) => (
                  <Card key={i} className="border-0 shadow-md hover:shadow-lg transition-shadow relative overflow-hidden">
                    <CardContent className="p-6">
                      <Quote className="absolute top-4 right-4 w-8 h-8 text-teal-100" />
                      <div className="flex items-center gap-1 mb-3">
                        {[...Array(t.rating)].map((_, idx) => (
                          <Star key={idx} className="w-4 h-4 fill-amber-400 text-amber-400" />
                        ))}
                      </div>
                      <p className="text-sm text-gray-700 mb-4 leading-relaxed">&ldquo;{t.text}&rdquo;</p>
                      <div className="flex items-center gap-3 pt-3 border-t border-gray-100">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-teal-400 to-emerald-500 flex items-center justify-center text-white font-bold">
                          {t.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-semibold text-sm text-gray-900">{t.name}</p>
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
                <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">Pertanyaan yang Sering Diajukan</h2>
                <p className="text-gray-600">Punya pertanyaan? Mungkin sudah ada jawabannya di sini.</p>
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
                      <ChevronDown className={`w-5 h-5 text-teal-600 flex-shrink-0 transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
                    </button>
                    {openFaq === i && (
                      <div className="px-5 pb-5 -mt-1">
                        <p className="text-sm text-gray-600 leading-relaxed border-l-2 border-teal-200 pl-4">{item.a}</p>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          </section>

          {/* ─── SEO Copy ─────────────────────────────────────────── */}
          <section className="py-12 bg-white border-t border-gray-200">
            <div className="container mx-auto px-4 max-w-4xl prose prose-sm md:prose-base prose-headings:text-gray-900 prose-p:text-gray-600">
              <h2 className="text-xl md:text-2xl font-bold text-gray-900 mb-4">
                Beli Nomor Virtual dari {totalCountries || '180'}+ Negara di Seluruh Dunia
              </h2>
              <p className="text-sm md:text-base text-gray-600 leading-relaxed mb-3">
                Halaman ini menampilkan daftar lengkap negara yang tersedia untuk pembelian nomor virtual (nokos) di Zuxop.
                Dengan <strong className="text-gray-900">{totalCountries}+ negara</strong> yang didukung, Anda dapat
                memilih nomor dari Indonesia, Amerika Serikat, Inggris, India, Singapura, Malaysia, Australia, Kanada,
                Jerman, Prancis, dan ratusan negara lainnya. Semua nomor virtual aktif instan dan dilengkapi garansi
                100% uang kembali.
              </p>
              <p className="text-sm md:text-base text-gray-600 leading-relaxed mb-3">
                Harga nomor virtual bervariasi tergantung negara dan aplikasi yang digunakan, mulai dari{' '}
                <strong className="text-teal-600">{formatIDR(minPriceOverall || 2000)}</strong>.
                Pilih negara yang Anda butuhkan, lalu pilih aplikasi dan operator sesuai preferensi.
                Cocok untuk verifikasi WhatsApp, Telegram, Google, Instagram, TikTok, dan ratusan platform lainnya.
              </p>
              <p className="text-sm md:text-base text-gray-600 leading-relaxed">
                Zuxop telah dipercaya oleh <strong className="text-gray-900">50.000+ pelanggan</strong> di seluruh
                Indonesia dan luar negeri. Tim customer service kami siap melayani 24/7 untuk memastikan setiap
                transaksi Anda berjalan lancar.
              </p>
            </div>
          </section>

          {/* ─── CTA ──────────────────────────────────────────────── */}
          <section className="py-16 bg-gradient-to-br from-emerald-600 via-teal-700 to-cyan-800 text-white relative overflow-hidden">
            <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_70%_50%,white_1px,transparent_1px)] bg-[length:24px_24px]" />
            <div className="container mx-auto px-4 text-center relative z-10">
              <Badge className="mb-4 bg-white/20 text-white border-white/30 backdrop-blur-sm hover:bg-white/30">
                <Sparkles className="w-3 h-3 mr-1 text-yellow-300" />
                Mulai Sekarang
              </Badge>
              <h2 className="text-2xl md:text-4xl font-bold mb-4">
                Siap Beli Nokos dari Negara Favoritmu?
              </h2>
              <p className="text-white/90 mb-8 max-w-2xl mx-auto text-base md:text-lg">
                Bergabung dengan 50.000+ pengguna yang sudah mempercayai Zuxop untuk kebutuhan verifikasi OTP dari seluruh dunia.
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
                  onClick={() => navigate('/nokos/apps')}
                  className="border-white/40 text-white bg-white/10 hover:bg-white hover:text-teal-700 font-semibold backdrop-blur-sm"
                >
                  <Package className="w-5 h-5 mr-2" />
                  Lihat Daftar Aplikasi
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
function RegionPill({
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
        ? 'bg-teal-600 text-white border-teal-600 shadow-md'
        : 'bg-white text-gray-700 border-gray-200 hover:border-teal-300 hover:bg-teal-50'
        }`}
    >
      <Icon className="w-3.5 h-3.5" />
      {label}
      <span className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-white/20' : 'bg-gray-100 text-gray-600'}`}>
        {count}
      </span>
    </button>
  )
}

function CountryGrid({
  countries,
  highlightPopular = false,
}: {
  countries: CountryItem[]
  highlightPopular?: boolean
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
      {countries.map((country) => (
        <CountryCard key={country.country} country={country} highlight={highlightPopular} />
      ))}
    </div>
  )
}

function CountryCard({ country, highlight }: { country: CountryItem; highlight?: boolean }) {
  const slug = generateCountrySlug(country.display)

  return (
    <Link
      to={`/nokos/negara/${slug}`}
      className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded-xl"
      aria-label={`Beli nokos ${country.display} mulai ${formatIDR(country.minPrice)}`}
    >
      <Card
        className={`h-full border transition-all duration-300 hover:-translate-y-1 ${highlight
          ? 'border-orange-200 shadow-md bg-gradient-to-br from-orange-50 via-white to-amber-50 hover:shadow-xl'
          : 'border-gray-200 shadow-sm hover:shadow-md hover:border-teal-300 bg-white'
          }`}
      >
        <CardContent className="p-3.5 text-center relative">
          {highlight && (
            <Badge className="absolute top-2 right-2 bg-orange-500 text-white border-0 text-[9px] px-1.5 py-0 h-4">
              <TrendingUp className="w-2.5 h-2.5" />
            </Badge>
          )}

          <div className="relative w-14 h-10 mx-auto mb-2.5 rounded-md overflow-hidden bg-gray-50 group-hover:bg-teal-50 transition-colors flex items-center justify-center shadow-sm">
            <img
              src={country.flag}
              alt={`Bendera ${country.display}`}
              loading="lazy"
              className="w-full h-full object-cover"
              onError={(e) => {
                const img = e.target as HTMLImageElement
                if (!img.dataset.proxyTried && country.flag.startsWith('http')) {
                  img.dataset.proxyTried = '1'
                  img.src = `/api/image-proxy?url=${encodeURIComponent(country.flag)}`
                } else {
                  img.onerror = null
                  const code = country.code || ''
                  img.style.display = 'none'
                  const span = document.createElement('span')
                  span.textContent = code ? String.fromCodePoint(...[...code.toUpperCase()].map(ch => 0x1F1E6 + ch.charCodeAt(0) - 65)) : '🌐'
                  span.style.cssText = 'font-size:1.5rem;display:flex;align-items:center;justify-content:center;width:100%;height:100%'
                  img.parentElement?.appendChild(span)
                }
              }}
            />
          </div>

          <h3 className="text-sm font-semibold text-gray-900 line-clamp-1 group-hover:text-teal-600 transition-colors">
            {country.display}
          </h3>

          <div className="mt-1.5 space-y-0.5">
            {country.minPrice > 0 && (
              <p className="text-[11px] font-bold text-teal-600">
                Mulai {formatIDR(country.minPrice)}
              </p>
            )}
            <div className="flex items-center justify-center gap-2 text-[10px] text-gray-500">
              <span className="flex items-center gap-0.5" title={`${country.appCount} aplikasi`}>
                <Package className="w-2.5 h-2.5" />
                {country.appCount} app
              </span>
              <span aria-hidden className="text-gray-300">&bull;</span>
              <span className="flex items-center gap-0.5" title={`${country.totalStock.toLocaleString('id-ID')} stok`}>
                <ArrowRight className="w-2.5 h-2.5" />
                {compactNumber(country.totalStock)}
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
          {message || (search ? `Negara "${search}" tidak ditemukan.` : 'Tidak ada negara yang cocok.')}
        </p>
        <Button onClick={onReset} variant="outline">
          <RefreshCw className="w-4 h-4 mr-2" />
          Reset Filter
        </Button>
      </CardContent>
    </Card>
  )
}

export default NokosNegaraPage
