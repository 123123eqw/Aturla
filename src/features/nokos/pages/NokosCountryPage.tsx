import { useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  Globe,
  Zap,
  Shield,
  ArrowLeft,
  MapPin,
  Phone,
  Clock,
  CheckCircle,
  AlertCircle,
  TrendingUp,
  Star,
  Smartphone,
  Facebook,
  Send,
  Link2,
  Share2
} from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent } from '@/shared/components/ui/card'
import { Badge } from '@/shared/components/ui/badge'
import { Header, Footer } from '@/shared/components'
import { NokosOrderWidget } from '../components/NokosOrderWidget'
import SEO from '@/shared/components/SEO'
import { generateNokosCountrySEO, getCountryCode, generateCountrySlug } from '@/utils/nokosCountrySEO'
import { nokosApi } from '../lib/nokos-api'
import { useState } from 'react'
import { toast } from 'sonner'

interface CountryData {
  value: string
  display: string
  flag: string
  code: string
}

const FEATURES = [
  { icon: Zap, title: 'Proses Instan', description: 'Nomor aktif dalam hitungan detik setelah pembayaran' },
  { icon: Shield, title: 'Garansi 100%', description: 'Uang kembali jika nomor tidak berfungsi' },
  { icon: Clock, title: 'Valid 20 Menit', description: 'Waktu cukup untuk verifikasi OTP' },
  { icon: Smartphone, title: 'Multi Platform', description: 'WhatsApp, Telegram, Google, dan lainnya' },
]

// Deskripsi ringkas per negara untuk konten deskriptif (thin content fix)
const COUNTRY_DESCRIPTIONS: Record<string, string> = {
  'Indonesia': 'Indonesia adalah pasar digital terbesar di Asia Tenggara dengan 270+ juta penduduk. Nomor virtual Indonesia sangat populer untuk verifikasi akun lokal seperti Tokopedia, Shopee, Gojek, OVO, dan platform internasional.',
  'Amerika Serikat': 'Amerika Serikat (USA) menawarkan nomor virtual dengan coverage tertinggi untuk platform global. Nomor US sangat dibutuhkan untuk verifikasi ChatGPT, OpenAI, Netflix, Amazon, PayPal, Binance, dan ribuan layanan berbasis AS.',
  'India': 'India memiliki ekosistem digital terbesar kedua di dunia. Nomor virtual India mendukung verifikasi OTP untuk WhatsApp, Google, Facebook, Paytm, Flipkart, dan ratusan aplikasi populer Asia Selatan.',
  'Rusia': 'Rusia menyediakan nomor virtual untuk verifikasi platform populer di Eropa Timur. Cocok untuk membuat akun Telegram, VK, Yandex, Avito, dan layanan kripto.',
  'Inggris': 'United Kingdom (UK) menawarkan nomor virtual premium untuk verifikasi layanan Eropa dan global. Nomor UK ideal untuk verifikasi Deliveroo, Monzo, Revolut, dan platform fintech Eropa.',
  'China': 'Nomor virtual China mendukung verifikasi WeChat, Alipay, Baidu, Taobao, Douyin, dan platform ekosistem digital Tiongkok yang besar.',
  'Malaysia': 'Malaysia adalah hub digital ASEAN. Nomor virtual Malaysia cocok untuk verifikasi platform lokal seperti Lazada, Grab, Touch \'n Go, dan aplikasi regional Asia Tenggara.',
  'Singapura': 'Singapura menjadi pusat fintech Asia. Nomor virtual Singapura sangat dibutuhkan untuk verifikasi DBS PayLah, GrabPay, Carousell, dan layanan fintech premium.',
  'Jepang': 'Jepang memiliki standar telekomunikasi tinggi. Nomor virtual Jepang mendukung verifikasi LINE, Mercari, Rakuten, PayPay, dan platform e-commerce Jepang terkemuka.',
  'Korea Selatan': 'Korea Selatan adalah pasar teknologi terdepan. Nomor virtual Korea Selatan mendukung verifikasi KakaoTalk, Naver, Coupang, Kakao Pay, dan platform K-Pop digital.',
  'Vietnam': 'Vietnam adalah salah satu ekonomi digital terpesat di Asia Tenggara. Nomor virtual Vietnam mendukung Zalo, MoMo, Tiki, Shopee Vietnam, dan aplikasi lokal.',
  'Thailand': 'Thailand memiliki penetrasi digital tinggi. Nomor virtual Thailand mendukung Line Thailand, True Money, Grab Thailand, dan platform e-commerce lokal.',
  'Filipina': 'Filipina memiliki komunitas digital yang aktif. Nomor virtual Filipina mendukung GCash, Maya, Shopee Philippines, Lazada PH, dan platform remitansi.',
  'Australia': 'Australia menawarkan nomor virtual untuk verifikasi layanan Oceania dan global. Ideal untuk verifikasi eBay Australia, Afterpay, Commonwealth Bank, dan platform lokal.',
  'Jerman': 'Jerman adalah ekonomi terbesar Eropa. Nomor virtual Jerman mendukung verifikasi IBAN transfer, N26, Commerzbank, OTTO, dan platform e-commerce Eropa.',
  'Prancis': 'Prancis memiliki ekosistem digital yang berkembang pesat. Nomor virtual Prancis mendukung verifikasi BlaBlaCar, Leboncoin, Lydia, dan layanan digital Eropa.',
  'Brasil': 'Brasil adalah pasar digital terbesar Amerika Latin. Nomor virtual Brasil mendukung verifikasi PIX, Nubank, Mercado Libre, iFood, dan platform fintech lokal.',
  'Turki': 'Turki menjadi hub teknologi Eurasia. Nomor virtual Turki mendukung verifikasi getir, Trendyol, BiP, Hepsiburada, dan platform lokal yang berkembang pesat.',
  'Belanda': 'Belanda adalah pusat data center Eropa. Nomor virtual Belanda mendukung verifikasi Bol.com, Tikkie, ABN AMRO, dan layanan digital Eropa.',
  'Pakistan': 'Pakistan memiliki populasi muda digital. Nomor virtual Pakistan mendukung verifikasi JazzCash, EasyPaisa, Daraz, dan layanan keuangan digital.',
  'Bangladesh': 'Bangladesh adalah pasar berkembang yang pesat. Nomor virtual Bangladesh mendukung bKash, Nagad, Shajgoj, dan layanan digital lokal.',
  'Arab Saudi': 'Arab Saudi adalah pasar premium Timur Tengah. Nomor virtual Arab Saudi mendukung verifikasi STC Pay, Hungerstation, Careem, dan platform MENA.',
  'Uni Emirat Arab': 'UAE adalah hub bisnis global. Nomor virtual UAE mendukung verifikasi Careem, Talabat, du, Etisalat, dan layanan fintech premium.',
  'Mesir': 'Mesir adalah pasar terbesar Afrika Utara. Nomor virtual Mesir mendukung verifikasi Fawry, Vodafone Cash, Talabat, Jumia, dan platform MENA.',
  'Nigeria': 'Nigeria adalah hub teknologi Afrika. Nomor virtual Nigeria mendukung verifikasi Flutterwave, Paystack, Kuda Bank, Piggyvest, dan fintech Afrika.',
  'Hong Kong': 'Hong Kong adalah pusat keuangan Asia. Nomor virtual Hong Kong mendukung verifikasi Octopus, PayMe, HKTVmall, dan layanan fintech Asia.',
  'Taiwan': 'Taiwan memiliki infrastruktur digital kelas dunia. Nomor virtual Taiwan mendukung verifikasi LINE Pay, JKopay, PChome, dan platform lokal.',
  'Myanmar': 'Myanmar adalah pasar berkembang Asia Tenggara. Nomor virtual Myanmar mendukung verifikasi Wave Money, KBZPay, dan aplikasi digital lokal.',
  'Kamboja': 'Kamboja memiliki pertumbuhan digital pesat. Nomor virtual Kamboja mendukung verifikasi ABA Bank, Wing, dan platform lokal ASEAN.',
}

// Popular apps untuk internal linking
const POPULAR_APPS_LINKS = [
  { slug: 'whatsapp', name: 'WhatsApp' },
  { slug: 'telegram', name: 'Telegram' },
  { slug: 'google', name: 'Google' },
  { slug: 'instagram', name: 'Instagram' },
  { slug: 'facebook', name: 'Facebook' },
  { slug: 'tiktok', name: 'TikTok' },
]

export function NokosCountryPage() {
  const { countrySlug } = useParams<{ countrySlug: string }>()
  const navigate = useNavigate()
  const [countryData, setCountryData] = useState<CountryData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Fetch country data from API
  useEffect(() => {
    const fetchCountry = async () => {
      try {
        setLoading(true)
        const countries = await nokosApi.getCountries()

        // Find country by slug
        const found = countries.find(c => generateCountrySlug(c.display) === countrySlug)

        if (found) {
          setCountryData({
            value: found.value,
            display: found.display,
            flag: found.flag,
            code: found.code || getCountryCode(found.display)
          })
        } else {
          setError('Negara tidak ditemukan')
        }
      } catch (err) {
        setError('Gagal memuat data negara')
      } finally {
        setLoading(false)
      }
    }

    if (countrySlug) {
      fetchCountry()
    }
  }, [countrySlug])

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  // Generate SEO if country data available
  const seoData = countryData
    ? generateNokosCountrySEO({
      country: countryData.display,
      countryCode: countryData.code,
      countrySlug: countrySlug!,
      price: 'Rp 2.000',
      appCount: 100,
      totalStock: 500,
    })
    : null

  // Loading state
  if (loading) {
    return (
      <>
        <SEO
          title="Loading... | Zuxop Nokos"
          description="Memuat data negara..."
          canonical={`https://zuxop.com/nokos/negara/${countrySlug}`}
        />
        <Header />
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-violet-600" />
        </div>
        <Footer />
      </>
    )
  }

  // Error or country not found
  if (error || !countryData || !seoData) {
    return (
      <>
        <SEO
          title="Negara Tidak Ditemukan | Zuxop Nokos"
          description="Maaf, negara yang Anda cari tidak tersedia."
          canonical="https://zuxop.com/nokos"
          noIndex
        />
        <Header />
        <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
          <AlertCircle className="h-16 w-16 text-red-500 mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Negara Tidak Ditemukan</h1>
          <p className="text-gray-600 mb-6">Maaf, negara yang Anda cari tidak tersedia di sistem kami.</p>
          <div className="flex gap-3">
            <Button onClick={() => navigate('/nokos')} variant="default">
              Kembali ke Nokos
            </Button>
            <Button onClick={() => navigate('/')} variant="outline">
              Ke Beranda
            </Button>
          </div>
        </div>
        <Footer />
      </>
    )
  }

  const { id: idSEO, en: enSEO, structuredData, geoMeta } = seoData
  const canonicalUrl = `https://zuxop.com/nokos/negara/${countrySlug}`

  // Build geo schema tambahan untuk inject lewat jsonLd
  const geoSchema = geoMeta.position ? [{
    '@context': 'https://schema.org',
    '@type': 'Place',
    name: geoMeta.placename,
    geo: {
      '@type': 'GeoCoordinates',
      latitude: geoMeta.position.split(';')[0],
      longitude: geoMeta.position.split(';')[1],
    },
  }] : []

  const allSchemas = [...(structuredData as Record<string, unknown>[]), ...geoSchema]

  return (
    <>
      <SEO
        title={idSEO.title}
        description={idSEO.description}
        keywords={idSEO.keywords}
        canonical={canonicalUrl}
        ogImage={`https://flagcdn.com/w320/${countryData.code.toLowerCase()}.png`}
        ogType="product"
        jsonLd={allSchemas}
        canonicalPath={`/nokos/negara/${countrySlug}`}
      />

      {/* Hidden English SEO content for international crawlers */}
      <div hidden aria-hidden="true">
        <span lang="en">{enSEO.title}</span>
        <span lang="en">{enSEO.description}</span>
      </div>

      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Header />

        <main className="flex-1">
          {/* Hero Section with Country Flag */}
          <section className="relative bg-gradient-to-br from-violet-600 via-violet-700 to-indigo-800 text-white py-12 md:py-16 overflow-hidden">
            <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg%20width%3D%2260%22%20height%3D%2260%22%20viewBox%3D%220%200%2060%2060%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20fill%3D%22none%22%20fill-rule%3D%22evenodd%22%3E%3Cg%20fill%3D%22%23ffffff%22%20fill-opacity%3D%220.03%22%3E%3Cpath%20d%3D%22M36%2034v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6%2034v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6%204V0H4v4H0v2h4v4h2V6h4V4H6z%22%2F%3E%3C%2Fg%3E%3C%2Fg%3E%3C%2Fsvg%3E')] opacity-30" />

            <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
              {/* Breadcrumb — canonical /nokos/negara/ */}
              <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-white/70 mb-6 flex-wrap">
                <button onClick={() => navigate('/')} className="hover:text-white transition-colors">Beranda</button>
                <span aria-hidden="true">/</span>
                <button onClick={() => navigate('/nokos')} className="hover:text-white transition-colors">Nokos</button>
                <span aria-hidden="true">/</span>
                <button onClick={() => navigate('/nokos/negara')} className="hover:text-white transition-colors">Negara</button>
                <span aria-hidden="true">/</span>
                <span className="text-white font-medium" aria-current="page">{countryData.display}</span>
              </nav>

              <div className="flex flex-col md:flex-row items-center gap-6">
                {/* Flag */}
                <div className="relative flex-shrink-0">
                  <div className="w-24 h-24 md:w-32 md:h-32 rounded-2xl overflow-hidden shadow-2xl border-4 border-white/20">
                    <img
                      src={countryData.flag}
                      alt={`Bendera ${countryData.display}`}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        const img = e.target as HTMLImageElement
                        img.onerror = null
                        if (!img.src.includes('/api/image-proxy')) {
                          img.src = `/api/image-proxy?url=${encodeURIComponent(countryData.flag)}`
                        } else {
                          img.style.display = 'none'
                          const span = document.createElement('span')
                          span.textContent = countryData.code ? String.fromCodePoint(...[...countryData.code.toUpperCase()].map(c => 0x1F1E6 + c.charCodeAt(0) - 65)) : '🌐'
                          span.style.cssText = 'font-size:3rem;display:flex;align-items:center;justify-content:center;width:100%;height:100%'
                          img.parentElement?.appendChild(span)
                        }
                      }}
                      loading="eager"
                    />
                  </div>
                  <Badge className="absolute -bottom-2 -right-2 bg-yellow-400 text-gray-900 border-0">
                    <Star className="w-3 h-3 mr-1 fill-current" />
                    Top Rated
                  </Badge>
                </div>                {/* Title */}
                <div className="text-center md:text-left flex-1">
                  <Badge className="mb-3 bg-white/20 text-white border-white/30 backdrop-blur-sm">
                    <MapPin className="w-3 h-3 mr-1" />
                    {countryData.display}
                  </Badge>

                  <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-3 leading-tight">
                    Beli Nokos {countryData.display}<br />
                    <span className="text-yellow-300">Nomor Virtual {countryData.display} Murah & Cepat</span>
                  </h1>

                  {/* Rating bar — visible trust signal */}
                  <div className="flex items-center justify-center md:justify-start gap-2 mb-3">
                    <div className="flex items-center gap-0.5" aria-label="Rating 4.8 dari 5">
                      {[1, 2, 3, 4, 5].map(i => (
                        <Star key={i} className={`w-4 h-4 ${i <= 4 ? 'text-yellow-400 fill-yellow-400' : 'text-yellow-400/50 fill-yellow-400/30'}`} />
                      ))}
                    </div>
                    <span className="text-white font-semibold text-sm">4.8</span>
                    <span className="text-white/60 text-xs">(1.250+ ulasan)</span>
                  </div>

                  <p className="speakable-summary text-base md:text-lg text-white/90 max-w-2xl">
                    Beli nokos {countryData.display} murah mulai Rp 2.000 untuk verifikasi OTP WhatsApp, Telegram,
                    Google, dan 100+ platform. Aktif instan, garansi 100% uang kembali.
                  </p>

                  <div className="flex flex-wrap justify-center md:justify-start gap-3 mt-4">
                    <span className="flex items-center gap-1 text-sm text-white/80">
                      <CheckCircle className="w-4 h-4 text-green-400" />
                      Proses &lt;5 detik
                    </span>
                    <span className="flex items-center gap-1 text-sm text-white/80">
                      <CheckCircle className="w-4 h-4 text-green-400" />
                      Stok Melimpah
                    </span>
                    <span className="flex items-center gap-1 text-sm text-white/80">
                      <CheckCircle className="w-4 h-4 text-green-400" />
                      Garansi Refund
                    </span>
                  </div>

                  {/* Share Buttons */}
                  <div className="flex flex-wrap justify-center md:justify-start items-center gap-2 mt-6">
                    <span className="text-sm text-white/70 mr-1 flex items-center gap-1">
                      <Share2 className="w-3.5 h-3.5" />
                      Bagikan:
                    </span>

                    {/* WhatsApp */}
                    <button
                      onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`🌍 Nomor Virtual ${countryData.display} Murah di Zuxop!\n\nBeli nomor virtual ${countryData.display} mulai dari Rp 2.000. Aktif instan untuk verifikasi WhatsApp, Telegram, Google, dan 100+ platform.\n\n👉 https://zuxop.com/nokos/${countrySlug}`)}`, '_blank', 'noopener,noreferrer')}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#25D366] text-white text-xs font-medium transform transition-all duration-200 hover:scale-105 hover:shadow-md active:scale-95"
                    >
                      <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                      </svg>
                      WhatsApp
                    </button>

                    {/* Facebook */}
                    <button
                      onClick={() => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`https://zuxop.com/nokos/${countrySlug}`)}&quote=${encodeURIComponent(`Nomor Virtual ${countryData.display} Murah - Zuxop`)}`, '_blank', 'noopener,noreferrer')}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1877F2] text-white text-xs font-medium transform transition-all duration-200 hover:scale-105 hover:shadow-md active:scale-95"
                    >
                      <Facebook className="w-3.5 h-3.5" />
                      Facebook
                    </button>

                    {/* X (Twitter) */}
                    <button
                      onClick={() => window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(`🌍 Nomor Virtual ${countryData.display} Murah! Mulai Rp 2.000 - Aktif instan untuk verifikasi OTP`)}&url=${encodeURIComponent(`https://zuxop.com/nokos/${countrySlug}`)}`, '_blank', 'noopener,noreferrer')}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-black text-white text-xs font-medium transform transition-all duration-200 hover:scale-105 hover:shadow-md active:scale-95 border border-gray-700"
                    >
                      <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                      </svg>
                      X
                    </button>

                    {/* Telegram */}
                    <button
                      onClick={() => window.open(`https://t.me/share/url?url=${encodeURIComponent(`https://zuxop.com/nokos/${countrySlug}`)}&text=${encodeURIComponent(`🌍 Nomor Virtual ${countryData.display} Murah di Zuxop!\n\nMulai dari Rp 2.000. Aktif instan untuk WhatsApp, Telegram, Google, dan 100+ platform.`)}`, '_blank', 'noopener,noreferrer')}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#229ED9] text-white text-xs font-medium transform transition-all duration-200 hover:scale-105 hover:shadow-md active:scale-95"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Telegram
                    </button>

                    {/* Copy Link */}
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(`https://zuxop.com/nokos/${countrySlug}`).then(() => {
                          toast.success("Link halaman disalin!");
                        });
                      }}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 backdrop-blur-sm border border-white/20 text-white text-xs font-medium transform transition-all duration-200 hover:scale-105 hover:bg-white/20 active:scale-95"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      Salin Link
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Main Content */}
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="grid lg:grid-cols-3 gap-8">
              {/* Left Column - Order Widget */}
              <div className="lg:col-span-2">
                <Card className="border-0 shadow-lg overflow-hidden">
                  <CardContent className="p-0">
                    <div className="bg-gradient-to-r from-violet-50 to-purple-50 dark:from-violet-900/20 dark:to-purple-900/20 p-6 border-b border-violet-100 dark:border-violet-800">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-800/50 flex items-center justify-center">
                          <Phone className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                        </div>
                        <div>
                          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                            Pesan Nomor {countryData.display}
                          </h2>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            Pilih operator dan layanan yang Anda butuhkan
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="p-6">
                      <NokosOrderWidget preselectedCountry={countryData.value} />
                    </div>
                  </CardContent>
                </Card>

                {/* Available Services Grid */}
                <NokosServicesGrid countryValue={countryData.value} countrySlug={countrySlug!} />

                {/* Features */}
                <div className="mt-8">
                  <h3 className="text-lg font-bold text-gray-900 mb-4">Kenapa Beli di Zuxop?</h3>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {FEATURES.map((feature) => (
                      <Card key={feature.title} className="border-0 shadow-md hover:shadow-lg transition-shadow">
                        <CardContent className="p-4 flex items-start gap-3">
                          <div className="w-10 h-10 rounded-lg bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center flex-shrink-0">
                            <feature.icon className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                          </div>
                          <div>
                            <h4 className="font-semibold text-gray-900 dark:text-white text-sm">{feature.title}</h4>
                            <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">{feature.description}</p>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>

                {/* Country Description — konten deskriptif per negara (fix thin content) */}
                {COUNTRY_DESCRIPTIONS[countryData.display] && (
                  <div className="mt-6 p-4 rounded-xl bg-violet-50 dark:bg-violet-900/20 border border-violet-100 dark:border-violet-800">
                    <h3 className="text-sm font-semibold text-violet-700 dark:text-violet-300 mb-2 flex items-center gap-1.5">
                      <Globe className="w-4 h-4" />
                      Tentang Nokos {countryData.display}
                    </h3>
                    <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                      {COUNTRY_DESCRIPTIONS[countryData.display]}
                    </p>
                  </div>
                )}

                {/* Internal Links — popular apps for this country */}
                <div className="mt-6">
                  <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                    Nokos {countryData.display} populer untuk:
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {POPULAR_APPS_LINKS.map(app => (
                      <Link
                        key={app.slug}
                        to={`/nokos/${countrySlug}/${app.slug}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-violet-400 hover:text-violet-600 transition-colors"
                      >
                        <Smartphone className="w-3 h-3" />
                        Nokos {app.name} {countryData.display}
                      </Link>
                    ))}
                    <Link
                      to={`/nokos/negara/${countrySlug}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 hover:bg-violet-200 transition-colors"
                    >
                      Lihat Semua App →
                    </Link>
                  </div>
                </div>

                {/* FAQ Section */}
                <div className="mt-8">
                  <h3 className="text-lg font-bold text-gray-900 mb-4">Pertanyaan Umum</h3>
                  <div className="space-y-3">
                    <Card className="border-0 shadow-sm">
                      <CardContent className="p-4">
                        <h4 className="font-semibold text-gray-900 text-sm mb-2">
                          Apa itu nomor virtual {countryData.display}?
                        </h4>
                        <p className="text-sm text-gray-600">
                          Nomor virtual {countryData.display} adalah nomor telepon sementara dari negara{' '}
                          {countryData.display} yang dapat digunakan untuk menerima SMS OTP dan verifikasi akun
                          tanpa memerlukan SIM card fisik.
                        </p>
                      </CardContent>
                    </Card>

                    <Card className="border-0 shadow-sm">
                      <CardContent className="p-4">
                        <h4 className="font-semibold text-gray-900 text-sm mb-2">
                          Berapa harga nomor virtual {countryData.display}?
                        </h4>
                        <p className="text-sm text-gray-600">
                          Harga nomor virtual {countryData.display} di Zuxop mulai dari Rp 2.000.
                          Harga bervariasi tergantung pada operator dan aplikasi yang akan digunakan.
                        </p>
                      </CardContent>
                    </Card>

                    <Card className="border-0 shadow-sm">
                      <CardContent className="p-4">
                        <h4 className="font-semibold text-gray-900 text-sm mb-2">
                          Apakah nomor virtual {countryData.display} bisa untuk WhatsApp?
                        </h4>
                        <p className="text-sm text-gray-600">
                          Ya, nomor virtual {countryData.display} dapat digunakan untuk verifikasi WhatsApp,
                          Telegram, Google, Facebook, Instagram, TikTok, Twitter/X, Discord, dan ratusan aplikasi lainnya.
                        </p>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </div>

              {/* Right Column - Stats & Info */}
              <div className="space-y-6">
                {/* Stats Card */}
                <Card className="border-0 shadow-lg bg-gradient-to-br from-violet-600 to-indigo-700 text-white">
                  <CardContent className="p-6">
                    <h3 className="font-bold text-lg mb-4">Statistik {countryData.display}</h3>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-white/80 text-sm">Stok Tersedia</span>
                        <span className="font-bold">500+</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-white/80 text-sm">Operator</span>
                        <span className="font-bold">5+</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-white/80 text-sm">Layanan</span>
                        <span className="font-bold">100+</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-white/80 text-sm">Harga Mulai</span>
                        <span className="font-bold text-yellow-300">Rp 2.000</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* How to Order */}
                <Card className="border-0 shadow-md">
                  <CardContent className="p-5">
                    <h3 className="font-bold text-gray-900 mb-4">Cara Pesan</h3>
                    <div className="space-y-3">
                      {[
                        { step: 1, text: `Pilih negara ${countryData.display}` },
                        { step: 2, text: 'Pilih operator tersedia' },
                        { step: 3, text: 'Pilih aplikasi untuk verifikasi' },
                        { step: 4, text: 'Bayar via QRIS/Transfer' },
                        { step: 5, text: 'Nomor muncul otomatis' },
                      ].map((item) => (
                        <div key={item.step} className="flex items-center gap-3">
                          <div className="w-6 h-6 rounded-full bg-violet-100 text-violet-600 flex items-center justify-center text-xs font-bold">
                            {item.step}
                          </div>
                          <span className="text-sm text-gray-700">{item.text}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Trust Badge */}
                <Card className="border-0 shadow-md bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20">
                  <CardContent className="p-5">
                    <div className="flex items-center gap-3 mb-3">
                      <Shield className="w-8 h-8 text-green-600" />
                      <div>
                        <h3 className="font-bold text-gray-900">Garansi 100%</h3>
                        <p className="text-xs text-gray-600">Uang Kembali</p>
                      </div>
                    </div>
                    <p className="text-sm text-gray-600">
                      Jika nomor tidak berfungsi atau tidak menerima SMS dalam waktu 20 menit,
                      uang Anda akan dikembalikan 100%.
                    </p>
                  </CardContent>
                </Card>

                {/* Back Button */}
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => navigate('/nokos')}
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Lihat Semua Negara
                </Button>
              </div>
            </div>
          </div>
        </main>

        <Footer />
      </div>
    </>
  )
}

// Services Grid Component - shows all available apps for this country
function NokosServicesGrid({ countryValue, countrySlug }: { countryValue: string; countrySlug: string }) {
  const [services, setServices] = useState<Array<{ value: string; label: string; icon: string; operators: any[]; totalStock: number }>>([])
  const [loading, setLoading] = useState(true)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    const fetch = async () => {
      try {
        const data = await nokosApi.getServices(countryValue)
        // Sort by stock (most available first)
        const sorted = data.filter(s => s.totalStock > 0).sort((a, b) => b.totalStock - a.totalStock)
        setServices(sorted)
      } catch {
        // Silently fail - services grid is optional
      } finally {
        setLoading(false)
      }
    }
    if (countryValue) fetch()
  }, [countryValue])

  if (loading) {
    return (
      <div className="mt-8">
        <div className="h-6 w-48 bg-gray-200 rounded animate-pulse mb-4" />
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
          {[...Array(10)].map((_, i) => <div key={i} className="h-20 bg-gray-200 rounded-xl animate-pulse" />)}
        </div>
      </div>
    )
  }

  if (services.length === 0) return null

  const displayed = showAll ? services : services.slice(0, 15)

  const generateServiceSlug = (name: string) => name.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim()

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
          <Smartphone className="w-5 h-5 text-violet-600" />
          Nokos Tersedia ({services.length} Aplikasi)
        </h3>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
        {displayed.map((svc) => {
          const svcSlug = generateServiceSlug(svc.label || svc.value)
          const minPrice = svc.operators.length > 0 ? Math.min(...svc.operators.map((o: any) => o.price_idr)) : 0

          return (
            <Link
              key={svc.value}
              to={`/nokos/${countrySlug}/${svcSlug}`}
              className="group p-3 rounded-xl bg-white border border-gray-200 hover:border-violet-300 hover:shadow-md transition-all text-center"
            >
              <img
                src={svc.icon}
                alt={svc.label}
                className="w-8 h-8 mx-auto mb-1.5 object-contain"
                loading="lazy"
                onError={(e) => {
                  const img = e.target as HTMLImageElement
                  if (!img.dataset.proxyTried && svc.icon.startsWith('http')) {
                    img.dataset.proxyTried = '1'
                    img.src = `/api/image-proxy?url=${encodeURIComponent(svc.icon)}`
                  } else {
                    img.onerror = null
                    img.src = 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22%239ca3af%22><circle cx=%2212%22 cy=%2212%22 r=%2210%22/></svg>'
                  }
                }}
              />
              <p className="text-[10px] sm:text-xs font-medium text-gray-900 group-hover:text-violet-600 line-clamp-1">{svc.label || svc.value}</p>
              {minPrice > 0 && <p className="text-[9px] text-gray-500 mt-0.5">Rp {minPrice.toLocaleString()}</p>}
            </Link>
          )
        })}
      </div>
      {services.length > 15 && (
        <div className="text-center mt-4">
          <button
            onClick={() => setShowAll(!showAll)}
            className="text-sm text-violet-600 hover:text-violet-700 font-medium"
          >
            {showAll ? 'Tampilkan Lebih Sedikit' : `Lihat Semua ${services.length} Nokos`}
          </button>
        </div>
      )}
    </div>
  )
}

export default NokosCountryPage
