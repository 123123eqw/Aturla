import { useEffect, useState } from 'react'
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
  Star,
  Smartphone,
  Share2,
  Send,
  Link2,
  ShoppingCart,
  Users,
  TrendingUp,
} from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent } from '@/shared/components/ui/card'
import { Badge } from '@/shared/components/ui/badge'
import { Header, Footer } from '@/shared/components'
import { NokosOrderWidget } from '../components/NokosOrderWidget'
import SEO from '@/shared/components/SEO'
import { generateCountrySlug, getCountryCode, generateNokosServiceSEO } from '@/utils/nokosCountrySEO'
import { nokosApi, getServiceIcon, proxyImg } from '../lib/nokos-api'
import type { CountryOption } from '../types/nokos.types'
import { toast } from 'sonner'

interface CountryData {
  value: string
  display: string
  flag: string
  code: string
}

interface ServiceData {
  value: string
  label: string
  icon: string
  operators: Array<{ value: string; name: string; stock: number; price_idr: number }>
  totalStock: number
  minPrice?: number
}

// Generate service slug from service name
function generateServiceSlug(serviceName: string): string {
  return serviceName
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim()
}

// Format price to IDR
function formatIDR(price: number): string {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price)
}

export function NokosServicePage() {
  const { countrySlug, serviceSlug } = useParams<{ countrySlug: string; serviceSlug: string }>()
  const navigate = useNavigate()
  const [countryData, setCountryData] = useState<CountryData | null>(null)
  const [serviceData, setServiceData] = useState<ServiceData | null>(null)
  const [allServices, setAllServices] = useState<ServiceData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true)
        setError(null)

        // 1. Fetch countries to find the matching one
        const countries = await nokosApi.getCountries()
        const foundCountry = countries.find(c => generateCountrySlug(c.display) === countrySlug)

        if (!foundCountry) {
          setError('Negara tidak ditemukan')
          setLoading(false)
          return
        }

        const country: CountryData = {
          value: foundCountry.value,
          display: foundCountry.display,
          flag: foundCountry.flag,
          code: foundCountry.code || getCountryCode(foundCountry.display),
        }
        setCountryData(country)

        // 2. Fetch services for this country
        const services = await nokosApi.getServices(foundCountry.value)
        setAllServices(services)

        // 3. Find the matching service by slug
        const foundService = services.find(s => generateServiceSlug(s.label || s.value) === serviceSlug || generateServiceSlug(s.value) === serviceSlug)

        if (!foundService) {
          setError('Layanan tidak ditemukan untuk negara ini')
          setLoading(false)
          return
        }

        setServiceData(foundService)
      } catch (err: any) {
        setError(err?.error || 'Gagal memuat data')
      } finally {
        setLoading(false)
      }
    }

    if (countrySlug && serviceSlug) {
      fetchData()
    }
  }, [countrySlug, serviceSlug])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  // Loading
  if (loading) {
    return (
      <>
        <SEO title="Memuat..." description="Memuat data..." canonical={`https://zuxop.com/nokos/${countrySlug}/${serviceSlug}`} />
        <Header />
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-violet-600" />
        </div>
        <Footer />
      </>
    )
  }

  // Error
  if (error || !countryData || !serviceData) {
    return (
      <>
        <SEO title="Tidak Ditemukan" description="Layanan tidak tersedia." canonical="https://zuxop.com/nokos" noIndex />
        <Header />
        <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
          <AlertCircle className="h-16 w-16 text-red-500 mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Layanan Tidak Ditemukan</h1>
          <p className="text-gray-600 mb-6 text-center max-w-md">{error || 'Layanan yang Anda cari tidak tersedia.'}</p>
          <div className="flex gap-3">
            <Button onClick={() => navigate(`/nokos/negara/${countrySlug}`)} variant="default">
              Kembali ke {countryData?.display || 'Negara'}
            </Button>
            <Button onClick={() => navigate('/nokos')} variant="outline">
              Semua Negara
            </Button>
          </div>
        </div>
        <Footer />
      </>
    )
  }

  const serviceName = serviceData.label || serviceData.value
  const serviceIcon = serviceData.icon || getServiceIcon(serviceData.value)
  const minPrice = serviceData.minPrice || (serviceData.operators.length > 0 ? Math.min(...serviceData.operators.map(o => o.price_idr)) : 0)
  const maxStock = serviceData.totalStock
  const operatorCount = serviceData.operators.length
  const pageUrl = `https://zuxop.com/nokos/${countrySlug}/${serviceSlug}`

  // SEO — pakai generateNokosServiceSEO dari utility
  const svcSEO = generateNokosServiceSEO({
    appName: serviceName,
    appSlug: serviceSlug!,
    appIcon: serviceIcon || undefined,
    country: countryData.display,
    countryCode: countryData.code,
    countrySlug: countrySlug!,
    minPrice,
    totalStock: maxStock,
    operatorCount,
  })

  const seoTitle = svcSEO.title
  const seoDesc = svcSEO.description
  const seoKeywords = svcSEO.keywords
  const structuredData = svcSEO.structuredData

  // Related services (other apps in same country)
  const relatedServices = allServices
    .filter(s => s.value !== serviceData.value && s.totalStock > 0)
    .slice(0, 8)

  return (
    <>
      <SEO
        title={seoTitle}
        description={seoDesc}
        keywords={seoKeywords}
        canonical={pageUrl}
        ogImage={serviceIcon || undefined}
        ogType="product"
        productPrice={minPrice > 0 ? String(minPrice) : undefined}
        productAvailability={maxStock > 0 ? 'InStock' : 'OutOfStock'}
        jsonLd={structuredData as Record<string, unknown>[]}
      />

      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Header />

        <main className="flex-1">
          {/* Hero */}
          <section className="relative bg-gradient-to-br from-violet-600 via-violet-700 to-indigo-800 text-white py-10 md:py-14 overflow-hidden">
            <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_30%_50%,white_1px,transparent_1px)] bg-[length:20px_20px]" />
            <div className="container mx-auto px-4 relative z-10">
              {/* Breadcrumb */}
              <nav className="flex items-center gap-2 text-sm text-white/70 mb-6 flex-wrap">
                <button onClick={() => navigate('/')} className="hover:text-white transition-colors">Beranda</button>
                <span>/</span>
                <button onClick={() => navigate('/nokos')} className="hover:text-white transition-colors">Nokos</button>
                <span>/</span>
                <button onClick={() => navigate(`/nokos/negara/${countrySlug}`)} className="hover:text-white transition-colors">{countryData.display}</button>
                <span>/</span>
                <span className="text-white font-medium">{serviceName}</span>
              </nav>

              <div className="flex flex-col md:flex-row items-center gap-6">
                {/* Service Icon + Country Flag */}
                <div className="relative">
                  <div className="w-20 h-20 md:w-24 md:h-24 rounded-2xl overflow-hidden shadow-2xl border-4 border-white/20 bg-white flex items-center justify-center p-3">
                    <img src={serviceIcon} alt={serviceName} className="w-full h-full object-contain" onError={(e) => { const img = e.target as HTMLImageElement; if (!img.dataset.proxyTried && serviceIcon.startsWith('http')) { img.dataset.proxyTried = '1'; img.src = `/api/image-proxy?url=${encodeURIComponent(serviceIcon)}`; } else { img.onerror = null; img.src = 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22%239ca3af%22><circle cx=%2212%22 cy=%2212%22 r=%2210%22/></svg>'; } }} />
                  </div>
                  <img
                    src={countryData.flag}
                    alt={countryData.display}
                    className="absolute -bottom-2 -right-2 w-8 h-6 rounded shadow-md border border-white object-cover"
                    onError={(e) => {
                      const img = e.target as HTMLImageElement
                      if (!img.dataset.proxyTried && countryData.flag?.startsWith('http')) {
                        img.dataset.proxyTried = '1'
                        img.src = `/api/image-proxy?url=${encodeURIComponent(countryData.flag)}`
                      } else {
                        img.onerror = null
                        img.style.display = 'none'
                        const span = document.createElement('span')
                        span.textContent = countryData.code ? String.fromCodePoint(0x1F1E6 + countryData.code.toUpperCase().charCodeAt(0) - 65, 0x1F1E6 + countryData.code.toUpperCase().charCodeAt(1) - 65) : '🏳️'
                        span.className = 'absolute -bottom-2 -right-2 w-8 h-6 flex items-center justify-center text-lg'
                        img.parentElement?.appendChild(span)
                      }
                    }}
                  />
                </div>

                {/* Title */}
                <div className="text-center md:text-left flex-1">
                  <div className="flex items-center justify-center md:justify-start gap-2 mb-2 flex-wrap">
                    <Badge className="bg-white/20 text-white border-white/30">
                      <MapPin className="w-3 h-3 mr-1" />{countryData.display}
                    </Badge>
                    {maxStock > 100 && (
                      <Badge className="bg-green-400/20 text-green-200 border-green-300/30">
                        <CheckCircle className="w-3 h-3 mr-1" />Stok Tersedia
                      </Badge>
                    )}
                  </div>

                  <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-2 leading-tight">
                    Beli Nokos {countrySlug} {serviceSlug}<br />
                    <span className="text-yellow-300">Nomor Virtual {serviceName} {countryData.display} Murah</span>
                  </h1>

                  {/* Rating bar */}
                  <div className="flex items-center justify-center md:justify-start gap-2 mb-3">
                    <div className="flex items-center gap-0.5" aria-label="Rating 4.9 dari 5">
                      {[1, 2, 3, 4, 5].map(i => (
                        <Star key={i} className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                      ))}
                    </div>
                    <span className="text-white font-semibold text-sm">4.9</span>
                    <span className="text-white/60 text-xs">({operatorCount} operator tersedia)</span>
                  </div>

                  <p className="speakable-summary text-white/90 text-base max-w-2xl">
                    Beli nokos {serviceName} {countryData.display} untuk verifikasi OTP.
                    Nokos {serviceName} aktif instan, harga mulai dari Rp 1.000, garansi 100%.
                  </p>

                  {/* Quick Stats */}
                  <div className="flex flex-wrap justify-center md:justify-start gap-4 mt-4">
                    <span className="flex items-center gap-1.5 text-sm text-white/80">
                      <ShoppingCart className="w-4 h-4 text-yellow-300" />
                      Harga Terjangkau
                    </span>
                    <span className="flex items-center gap-1.5 text-sm text-white/80">
                      <Users className="w-4 h-4 text-green-300" />
                      {maxStock}+ stok
                    </span>
                    <span className="flex items-center gap-1.5 text-sm text-white/80">
                      <Zap className="w-4 h-4 text-blue-300" />
                      Aktif instan
                    </span>
                  </div>

                  {/* Share */}
                  <div className="flex flex-wrap justify-center md:justify-start items-center gap-2 mt-5">
                    <span className="text-xs text-white/60 flex items-center gap-1"><Share2 className="w-3 h-3" />Bagikan:</span>
                    <button
                      onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Nokos ${serviceName} ${countryData.display} Murah di Zuxop!\n${pageUrl}`)}`, '_blank')}
                      className="px-2 py-1 rounded bg-[#25D366] text-white text-[10px] font-medium hover:scale-105 transition-transform"
                    >WA</button>
                    <button
                      onClick={() => window.open(`https://t.me/share/url?url=${encodeURIComponent(pageUrl)}&text=${encodeURIComponent(`Nokos ${serviceName} ${countryData.display} Murah - Zuxop`)}`, '_blank')}
                      className="px-2 py-1 rounded bg-[#229ED9] text-white text-[10px] font-medium hover:scale-105 transition-transform"
                    >TG</button>
                    <button
                      onClick={() => { navigator.clipboard.writeText(pageUrl); toast.success('Link disalin!') }}
                      className="px-2 py-1 rounded bg-white/10 border border-white/20 text-white text-[10px] font-medium hover:scale-105 transition-transform"
                    ><Link2 className="w-3 h-3 inline mr-0.5" />Copy</button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Main Content */}
          <div className="container mx-auto px-4 py-8">
            <div className="grid lg:grid-cols-3 gap-8">
              {/* Left - Order Widget + Operators */}
              <div className="lg:col-span-2 space-y-6">
                {/* Order Widget */}
                <Card className="border-0 shadow-lg overflow-hidden">
                  <CardContent className="p-0">
                    <div className="bg-gradient-to-r from-violet-50 to-purple-50 dark:from-violet-900/20 dark:to-purple-900/20 p-5 border-b border-violet-100">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center">
                          <Phone className="w-5 h-5 text-violet-600" />
                        </div>
                        <div>
                          <h2 className="text-lg font-bold text-gray-900">
                            Pesan Nokos {serviceName} {countryData.display}
                          </h2>
                          <p className="text-sm text-gray-600">Pilih operator dan langsung beli</p>
                        </div>
                      </div>
                    </div>
                    <div className="p-5">
                      <NokosOrderWidget preselectedCountry={countryData.value} preselectedService={serviceData.value} />
                    </div>
                  </CardContent>
                </Card>

                {/* Operator Pricing Table */}
                {serviceData.operators.length > 0 && (
                  <Card className="border-0 shadow-md">
                    <CardContent className="p-5">
                      <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-violet-600" />
                        Harga Nokos {serviceName} per Operator ({operatorCount} tersedia)
                      </h3>
                      <div className="space-y-2">
                        {serviceData.operators
                          .sort((a, b) => a.price_idr - b.price_idr)
                          .map((op) => (
                            <div key={op.value} className="flex items-center justify-between p-3 rounded-lg bg-gray-50 hover:bg-violet-50 transition-colors">
                              <div>
                                <p className="font-medium text-sm text-gray-900">{op.name || op.value}</p>
                                <p className="text-xs text-gray-500">Stok: {op.stock} nomor</p>
                              </div>
                              <div className="text-right">
                                <p className="font-bold text-violet-600">{formatIDR(op.price_idr)}</p>
                                {op.stock > 50 && (
                                  <Badge className="bg-green-100 text-green-700 text-[9px]">Tersedia</Badge>
                                )}
                                {op.stock > 0 && op.stock <= 50 && (
                                  <Badge className="bg-orange-100 text-orange-700 text-[9px]">Terbatas</Badge>
                                )}
                              </div>
                            </div>
                          ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* FAQ */}
                <Card className="border-0 shadow-md">
                  <CardContent className="p-5">
                    <h3 className="font-bold text-gray-900 mb-4">Pertanyaan Umum</h3>
                    <div className="space-y-3">
                      <div className="p-3 rounded-lg bg-gray-50">
                        <h4 className="font-semibold text-sm text-gray-900 mb-1">
                          Bagaimana cara beli nokos {serviceName} {countryData.display}?
                        </h4>
                        <p className="text-sm text-gray-600">
                          Pilih operator di atas, klik beli, bayar via QRIS/Transfer, dan nomor akan aktif dalam hitungan detik. Gunakan nomor tersebut untuk menerima OTP {serviceName}.
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-gray-50">
                        <h4 className="font-semibold text-sm text-gray-900 mb-1">
                          Berapa lama nokos {serviceName} aktif?
                        </h4>
                        <p className="text-sm text-gray-600">
                          Nokos {serviceName} aktif selama 20 menit setelah pembelian. Waktu ini cukup untuk menerima SMS OTP dari {serviceName}.
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-gray-50">
                        <h4 className="font-semibold text-sm text-gray-900 mb-1">
                          Bagaimana jika nokos {serviceName} tidak menerima OTP?
                        </h4>
                        <p className="text-sm text-gray-600">
                          Jika nomor tidak menerima SMS dalam 20 menit, uang Anda akan dikembalikan 100% secara otomatis ke saldo wallet.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Related Services */}
                {relatedServices.length > 0 && (
                  <div>
                    <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-violet-600" />
                      Nokos Lain di {countryData.display}
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {relatedServices.map((svc) => {
                        const svcSlug = generateServiceSlug(svc.label || svc.value)
                        const svcIcon = svc.icon || getServiceIcon(svc.value)
                        const svcMinPrice = svc.operators.length > 0 ? Math.min(...svc.operators.map(o => o.price_idr)) : 0

                        return (
                          <Link
                            key={svc.value}
                            to={`/nokos/${countrySlug}/${svcSlug}`}
                            className="group p-3 rounded-xl bg-white border border-gray-200 hover:border-violet-300 hover:shadow-md transition-all text-center"
                          >
                            <img src={svcIcon} alt={svc.label} className="w-8 h-8 mx-auto mb-2 object-contain" loading="lazy" onError={(e) => { const img = e.target as HTMLImageElement; if (!img.dataset.proxyTried && svcIcon.startsWith('http')) { img.dataset.proxyTried = '1'; img.src = `/api/image-proxy?url=${encodeURIComponent(svcIcon)}`; } else { img.onerror = null; img.src = 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22%239ca3af%22><circle cx=%2212%22 cy=%2212%22 r=%2210%22/></svg>'; } }} />
                            <p className="text-xs font-medium text-gray-900 group-hover:text-violet-600 line-clamp-1">{svc.label || svc.value}</p>
                            {svcMinPrice > 0 && <p className="text-[10px] text-gray-500 mt-0.5">{formatIDR(svcMinPrice)}</p>}
                          </Link>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Internal link — lihat app ini di negara lain */}
                <Card className="border-0 shadow-sm bg-violet-50 dark:bg-violet-900/20">
                  <CardContent className="p-4">
                    <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      Nokos {serviceName} di negara lain:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {['indonesia', 'india', 'rusia', 'amerika-serikat', 'inggris', 'malaysia'].filter(s => s !== countrySlug).slice(0, 5).map(cs => {
                        const labels: Record<string, string> = {
                          'indonesia': 'Indonesia', 'india': 'India', 'rusia': 'Rusia',
                          'amerika-serikat': 'USA', 'inggris': 'UK', 'malaysia': 'Malaysia'
                        }
                        return (
                          <Link key={cs} to={`/nokos/${cs}/${serviceSlug}`}
                            className="text-xs px-2.5 py-1 rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-violet-400 hover:text-violet-600 transition-colors">
                            {labels[cs] || cs}
                          </Link>
                        )
                      })}
                      <Link to={`/nokos/${serviceSlug}`}
                        className="text-xs px-2.5 py-1 rounded-full bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 hover:bg-violet-200 transition-colors font-medium">
                        Semua Negara →
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Right Sidebar */}
              <div className="space-y-5">
                {/* Quick Info */}
                <Card className="border-0 shadow-lg bg-gradient-to-br from-violet-600 to-indigo-700 text-white">
                  <CardContent className="p-5">
                    <div className="flex items-center gap-3 mb-4">
                      <img src={serviceIcon} alt={serviceName} className="w-10 h-10 rounded-lg bg-white p-1.5 object-contain" onError={(e) => { const img = e.target as HTMLImageElement; if (!img.dataset.proxyTried && serviceIcon.startsWith('http')) { img.dataset.proxyTried = '1'; img.src = `/api/image-proxy?url=${encodeURIComponent(serviceIcon)}`; } else { img.onerror = null; img.src = 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22%239ca3af%22><circle cx=%2212%22 cy=%2212%22 r=%2210%22/></svg>'; } }} />
                      <div>
                        <h3 className="font-bold">Nokos {serviceName}</h3>
                        <p className="text-xs text-white/70">{countryData.display}</p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-white/80">Harga Mulai</span>
                        <span className="font-bold text-yellow-300">dari Rp 1.000</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-white/80">Stok</span>
                        <span className="font-bold">{maxStock}+</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-white/80">Operator</span>
                        <span className="font-bold">{operatorCount}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-white/80">Waktu Aktif</span>
                        <span className="font-bold">20 menit</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-white/80">Garansi</span>
                        <span className="font-bold text-green-300">100% Refund</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Features */}
                <Card className="border-0 shadow-md">
                  <CardContent className="p-5 space-y-3">
                    <h3 className="font-bold text-gray-900 text-sm">Keunggulan</h3>
                    {[
                      { icon: Zap, text: 'Nokos aktif dalam hitungan detik' },
                      { icon: Shield, text: 'Garansi 100% uang kembali' },
                      { icon: Clock, text: 'Valid 20 menit untuk OTP' },
                      { icon: Smartphone, text: `Khusus verifikasi ${serviceName}` },
                    ].map((f, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <f.icon className="w-4 h-4 text-violet-600 flex-shrink-0" />
                        <span className="text-xs text-gray-700">{f.text}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                {/* Back Buttons */}
                <div className="space-y-2">
                  <Button variant="outline" className="w-full text-sm" onClick={() => navigate(`/nokos/negara/${countrySlug}`)}>
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Semua Layanan {countryData.display}
                  </Button>
                  <Button variant="ghost" className="w-full text-sm text-gray-500" onClick={() => navigate('/nokos')}>
                    <Globe className="w-4 h-4 mr-2" />
                    Lihat Semua Negara
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </main>

        <Footer />
      </div>
    </>
  )
}

export default NokosServicePage
