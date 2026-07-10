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
  Link2,
  Users,
  TrendingUp,
  ArrowRight,
} from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent } from '@/shared/components/ui/card'
import { Badge } from '@/shared/components/ui/badge'
import { Header, Footer } from '@/shared/components'
import { NokosOrderWidget } from '../components/NokosOrderWidget'
import SEO from '@/shared/components/SEO'
import { generateCountrySlug, generateNokosAppSEO } from '@/utils/nokosCountrySEO'
import { nokosApi, getServiceIcon, proxyImg } from '../lib/nokos-api'
import type { CountryOption } from '../types/nokos.types'
import { toast } from 'sonner'

interface CountryWithService {
  country: CountryOption
  stock: number
  minPrice: number
  operators: number
}

function generateServiceSlug(name: string): string {
  return name.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim()
}

function formatIDR(price: number): string {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price)
}

export function NokosAppPage() {
  const { serviceSlug, countrySlug } = useParams<{ serviceSlug?: string; countrySlug?: string }>()
  const navigate = useNavigate()
  // serviceSlug comes from /nokos/:countrySlug/:serviceSlug route
  // countrySlug comes from /nokos/:countrySlug route (when resolved as app)
  const actualSlug = serviceSlug || countrySlug || ''
  const [serviceName, setServiceName] = useState<string>('')
  const [serviceIcon, setServiceIcon] = useState<string>('')
  const [countriesWithService, setCountriesWithService] = useState<CountryWithService[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showAllCountries, setShowAllCountries] = useState(false)

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true)
        setError(null)

        // 1. Fetch all countries
        const countries = await nokosApi.getCountries()

        // 2. Fetch all countries (bukan hanya 30)
        const allCountries = countries
        const results: CountryWithService[] = []

        // Fetch services batched
        const batchSize = 5
        let foundServiceName = ''
        let foundServiceIcon = ''

        for (let i = 0; i < allCountries.length; i += batchSize) {
          const batch = allCountries.slice(i, i + batchSize)
          const promises = batch.map(async (country) => {
            try {
              const services = await nokosApi.getServices(country.value)
              const found = services.find(s =>
                generateServiceSlug(s.label || s.value) === actualSlug ||
                generateServiceSlug(s.value) === actualSlug
              )
              if (found) {
                if (!foundServiceName) {
                  foundServiceName = found.label || found.value
                  foundServiceIcon = found.icon || getServiceIcon(found.value)
                }
                const minPrice = found.operators.length > 0
                  ? Math.min(...found.operators.map(o => o.price_idr))
                  : 0
                return {
                  country,
                  stock: found.totalStock,
                  minPrice,
                  operators: found.operators.length,
                }
              }
              return null
            } catch {
              return null
            }
          })

          const batchResults = await Promise.all(promises)
          results.push(...batchResults.filter((r): r is CountryWithService => r !== null))

          // Set data as soon as we have some results
          if (results.length > 0 && i === 0) {
            setServiceName(foundServiceName)
            setServiceIcon(foundServiceIcon)
            setCountriesWithService([...results])
            setLoading(false)
          }
        }

        if (results.length === 0) {
          setError('Aplikasi tidak ditemukan')
          setLoading(false)
          return
        }

        // Sort by stock descending
        results.sort((a, b) => b.stock - a.stock)
        setServiceName(foundServiceName)
        setServiceIcon(foundServiceIcon)
        setCountriesWithService(results)
        setLoading(false)
      } catch (err: any) {
        setError(err?.error || 'Gagal memuat data')
        setLoading(false)
      }
    }

    if (actualSlug) fetchData()
  }, [actualSlug])

  useEffect(() => { window.scrollTo(0, 0) }, [])

  // Loading
  if (loading) {
    return (
      <>
        <SEO title="Memuat..." description="Memuat data nokos..." canonical={`https://zuxop.com/nokos/${actualSlug}`} />
        <Header />
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-violet-600 mx-auto mb-4" />
            <p className="text-gray-500 text-sm">Memuat data negara...</p>
          </div>
        </div>
        <Footer />
      </>
    )
  }

  // Error
  if (error || !serviceName) {
    return (
      <>
        <SEO title="Tidak Ditemukan" description="Aplikasi tidak tersedia." canonical="https://zuxop.com/nokos" noIndex />
        <Header />
        <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
          <AlertCircle className="h-16 w-16 text-red-500 mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Aplikasi Tidak Ditemukan</h1>
          <p className="text-gray-600 mb-6">{error || 'Aplikasi yang Anda cari tidak tersedia.'}</p>
          <Button onClick={() => navigate('/nokos')} variant="default">
            <ArrowLeft className="w-4 h-4 mr-2" />Kembali ke Nokos
          </Button>
        </div>
        <Footer />
      </>
    )
  }

  const totalStock = countriesWithService.reduce((sum, c) => sum + c.stock, 0)
  const totalCountries = countriesWithService.length
  const pageUrl = `https://zuxop.com/nokos/${actualSlug}`
  const minPriceAll = countriesWithService.length > 0
    ? Math.min(...countriesWithService.filter(c => c.minPrice > 0).map(c => c.minPrice))
    : 2000

  // SEO — pakai generateNokosAppSEO dari utility
  const appSEO = generateNokosAppSEO({
    appName: serviceName,
    appSlug: actualSlug,
    appIcon: serviceIcon || undefined,
    countryCount: totalCountries,
    totalStock,
    minPrice: minPriceAll,
  })

  const seoTitle = appSEO.title
  const seoDesc = appSEO.description
  const seoKeywords = appSEO.keywords
  const structuredData = appSEO.structuredData

  const displayedCountries = showAllCountries ? countriesWithService : countriesWithService.slice(0, 20)

  return (
    <>
      <SEO
        title={seoTitle}
        description={seoDesc}
        keywords={seoKeywords}
        canonical={pageUrl}
        ogImage={serviceIcon || undefined}
        ogType="product"
        productPrice={String(minPriceAll)}
        productAvailability={totalStock > 0 ? 'InStock' : 'OutOfStock'}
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
              <nav className="flex items-center gap-2 text-sm text-white/70 mb-6">
                <button onClick={() => navigate('/')} className="hover:text-white transition-colors">Beranda</button>
                <span>/</span>
                <button onClick={() => navigate('/nokos')} className="hover:text-white transition-colors">Nokos</button>
                <span>/</span>
                <span className="text-white font-medium">{serviceName}</span>
              </nav>

              <div className="flex flex-col md:flex-row items-center gap-6">
                {/* Service Icon */}
                <div className="w-20 h-20 md:w-24 md:h-24 rounded-2xl overflow-hidden shadow-2xl border-4 border-white/20 bg-white flex items-center justify-center p-3">
                  <img src={serviceIcon} alt={serviceName} className="w-full h-full object-contain" onError={(e) => { const img = e.target as HTMLImageElement; if (!img.dataset.proxyTried && serviceIcon.startsWith('http')) { img.dataset.proxyTried = '1'; img.src = `/api/image-proxy?url=${encodeURIComponent(serviceIcon)}`; } else { img.onerror = null; img.src = 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22%239ca3af%22><circle cx=%2212%22 cy=%2212%22 r=%2210%22/></svg>'; } }} />
                </div>

                {/* Title */}
                <div className="text-center md:text-left flex-1">
                  <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-2 leading-tight">
                    Beli Nokos {actualSlug}<br />
                    <span className="text-yellow-300">Nomor Virtual {serviceName} Murah & Cepat</span>
                  </h1>

                  {/* Rating bar */}
                  <div className="flex items-center justify-center md:justify-start gap-2 mb-3">
                    <div className="flex items-center gap-0.5" aria-label="Rating 4.9 dari 5">
                      {[1, 2, 3, 4, 5].map(i => (
                        <Star key={i} className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                      ))}
                    </div>
                    <span className="text-white font-semibold text-sm">4.9</span>
                    <span className="text-white/60 text-xs">(3.200+ ulasan)</span>
                  </div>

                  <p className="speakable-summary text-white/90 text-base max-w-2xl">
                    Beli nokos {serviceName} murah untuk verifikasi OTP. Tersedia di {totalCountries}+ negara, aktif instan, garansi 100%.
                  </p>

                  {/* Stats */}
                  <div className="flex flex-wrap justify-center md:justify-start gap-4 mt-4">
                    <span className="flex items-center gap-1.5 text-sm text-white/80">
                      <Globe className="w-4 h-4 text-yellow-300" />
                      {totalCountries}+ negara
                    </span>
                    <span className="flex items-center gap-1.5 text-sm text-white/80">
                      <Users className="w-4 h-4 text-green-300" />
                      {totalStock.toLocaleString()}+ stok
                    </span>
                    <span className="flex items-center gap-1.5 text-sm text-white/80">
                      <Zap className="w-4 h-4 text-blue-300" />
                      Aktif instan
                    </span>
                    <span className="flex items-center gap-1.5 text-sm text-white/80">
                      <Shield className="w-4 h-4 text-purple-300" />
                      Garansi 100%
                    </span>
                  </div>

                  {/* Share */}
                  <div className="flex flex-wrap justify-center md:justify-start items-center gap-2 mt-5">
                    <span className="text-xs text-white/60 flex items-center gap-1"><Share2 className="w-3 h-3" />Bagikan:</span>
                    <button
                      onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Nokos ${serviceName} Murah! Tersedia di ${totalCountries}+ negara\n${pageUrl}`)}`, '_blank')}
                      className="px-2 py-1 rounded bg-[#25D366] text-white text-[10px] font-medium hover:scale-105 transition-transform"
                    >WA</button>
                    <button
                      onClick={() => { navigator.clipboard.writeText(pageUrl); toast.success('Link disalin!') }}
                      className="px-2 py-1 rounded bg-white/10 border border-white/20 text-white text-[10px] font-medium hover:scale-105 transition-transform"
                    ><Link2 className="w-3 h-3 inline mr-0.5" />Copy</button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Countries Grid */}
          <div className="container mx-auto px-4 py-8">
            <div className="grid lg:grid-cols-3 gap-8">
              {/* Left - Countries */}
              <div className="lg:col-span-2 space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 mb-2 flex items-center gap-2">
                    <Globe className="w-5 h-5 text-violet-600" />
                    Pilih Negara untuk Nokos {serviceName}
                  </h2>
                  <p className="text-sm text-gray-600 mb-4">
                    Nokos {serviceName} tersedia di {totalCountries} negara. Pilih negara sesuai kebutuhan verifikasi Anda.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {displayedCountries.map((item) => {
                      const countrySlug = generateCountrySlug(item.country.display)
                      return (
                        <Link
                          key={item.country.value}
                          to={`/nokos/${countrySlug}/${actualSlug}`}
                          className="group flex items-center gap-3 p-4 rounded-xl bg-white border border-gray-200 hover:border-violet-300 hover:shadow-md transition-all"
                        >
                          <img
                            src={item.country.flag}
                            alt={item.country.display}
                            className="w-10 h-7 rounded shadow-sm object-cover flex-shrink-0"
                            loading="lazy"
                            onError={(e) => {
                              const img = e.target as HTMLImageElement
                              const code = item.country.value
                              if (!img.dataset.proxyTried && item.country.flag?.startsWith('http')) {
                                img.dataset.proxyTried = '1'
                                img.src = `/api/image-proxy?url=${encodeURIComponent(item.country.flag)}`
                              } else {
                                img.onerror = null
                                img.src = 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22%239ca3af%22><circle cx=%2212%22 cy=%2212%22 r=%2210%22/></svg>'
                              }
                            }}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm text-gray-900 group-hover:text-violet-600 transition-colors">
                              {item.country.display}
                            </p>
                            <p className="text-xs text-gray-500">
                              {item.stock}+ stok &bull; {item.operators} operator
                            </p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            {item.minPrice > 0 && (
                              <p className="text-xs font-bold text-violet-600">{formatIDR(item.minPrice)}</p>
                            )}
                            <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-violet-600 group-hover:translate-x-0.5 transition-all mt-0.5 ml-auto" />
                          </div>
                        </Link>
                      )
                    })}
                  </div>

                  {countriesWithService.length > 20 && (
                    <div className="text-center mt-4">
                      <Button
                        variant="outline"
                        onClick={() => setShowAllCountries(!showAllCountries)}
                      >
                        {showAllCountries ? 'Tampilkan Lebih Sedikit' : `Lihat Semua ${totalCountries} Negara`}
                        {!showAllCountries && <ArrowRight className="w-4 h-4 ml-2" />}
                      </Button>
                    </div>
                  )}
                </div>

                {/* FAQ */}
                <Card className="border-0 shadow-md">
                  <CardContent className="p-5">
                    <h3 className="font-bold text-gray-900 mb-4">Pertanyaan Umum tentang Nokos {serviceName}</h3>
                    <div className="space-y-3">
                      <div className="p-3 rounded-lg bg-gray-50">
                        <h4 className="font-semibold text-sm text-gray-900 mb-1">Apa itu Nokos {serviceName}?</h4>
                        <p className="text-sm text-gray-600">
                          Nokos {serviceName} adalah layanan nomor virtual sementara yang digunakan untuk menerima SMS OTP verifikasi akun {serviceName}. Nomor aktif selama 20 menit dan tersedia dari {totalCountries}+ negara.
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-gray-50">
                        <h4 className="font-semibold text-sm text-gray-900 mb-1">Bagaimana cara beli Nokos {serviceName}?</h4>
                        <p className="text-sm text-gray-600">
                          Pilih negara dari daftar di atas, pilih operator yang tersedia, bayar via QRIS/Transfer, dan nomor akan aktif dalam hitungan detik untuk menerima OTP {serviceName}.
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-gray-50">
                        <h4 className="font-semibold text-sm text-gray-900 mb-1">Apakah Nokos {serviceName} aman?</h4>
                        <p className="text-sm text-gray-600">
                          Ya, Nokos {serviceName} aman digunakan. Nomor bersifat sementara (20 menit) dan hanya Anda yang bisa melihat SMS yang masuk. Garansi 100% uang kembali jika tidak berfungsi.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Internal links — negara populer */}
                <Card className="border-0 shadow-sm bg-violet-50 dark:bg-violet-900/20">
                  <CardContent className="p-5">
                    <h3 className="font-semibold text-gray-900 dark:text-white text-sm mb-3 flex items-center gap-1.5">
                      <Globe className="w-4 h-4 text-violet-600" />
                      Nokos {serviceName} per Negara Populer
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {['indonesia', 'amerika-serikat', 'india', 'rusia', 'inggris', 'malaysia', 'singapura', 'china', 'vietnam', 'filipina'].map(cSlug => {
                        const labels: Record<string, string> = {
                          'indonesia': 'Indonesia', 'amerika-serikat': 'USA', 'india': 'India',
                          'rusia': 'Rusia', 'inggris': 'UK', 'malaysia': 'Malaysia',
                          'singapura': 'SG', 'china': 'China', 'vietnam': 'Vietnam', 'filipina': 'Filipina'
                        }
                        return (
                          <Link
                            key={cSlug}
                            to={`/nokos/${cSlug}/${actualSlug}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-violet-400 hover:text-violet-600 dark:hover:text-violet-400 transition-colors"
                          >
                            {labels[cSlug] || cSlug}
                          </Link>
                        )
                      })}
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
                        <p className="text-xs text-white/70">Semua Negara</p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-white/80">Negara</span>
                        <span className="font-bold">{totalCountries}+</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-white/80">Total Stok</span>
                        <span className="font-bold">{totalStock.toLocaleString()}+</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-white/80">Waktu Aktif</span>
                        <span className="font-bold">20 menit</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-white/80">Garansi</span>
                        <span className="font-bold text-green-300">100%</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Features */}
                <Card className="border-0 shadow-md">
                  <CardContent className="p-5 space-y-3">
                    <h3 className="font-bold text-gray-900 text-sm">Keunggulan Nokos {serviceName}</h3>
                    {[
                      { icon: Zap, text: 'Nomor aktif dalam hitungan detik' },
                      { icon: Shield, text: 'Garansi 100% uang kembali' },
                      { icon: Globe, text: `Tersedia di ${totalCountries}+ negara` },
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

                {/* How to */}
                <Card className="border-0 shadow-md">
                  <CardContent className="p-5">
                    <h3 className="font-bold text-gray-900 text-sm mb-3">Cara Beli Nokos {serviceName}</h3>
                    <div className="space-y-2.5">
                      {[
                        'Pilih negara dari daftar',
                        'Pilih operator tersedia',
                        'Bayar via QRIS/Transfer',
                        'Nomor aktif otomatis',
                        `Terima OTP ${serviceName}`,
                      ].map((step, i) => (
                        <div key={i} className="flex items-center gap-2.5">
                          <div className="w-5 h-5 rounded-full bg-violet-100 text-violet-600 flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                            {i + 1}
                          </div>
                          <span className="text-xs text-gray-700">{step}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Back */}
                <Button variant="outline" className="w-full text-sm" onClick={() => navigate('/nokos')}>
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Kembali ke Nokos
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

export default NokosAppPage
