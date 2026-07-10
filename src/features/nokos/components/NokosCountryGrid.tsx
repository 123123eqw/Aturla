import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Globe, ArrowRight, TrendingUp, MapPin } from 'lucide-react'
import { Card, CardContent } from '@/shared/components/ui/card'
import { Button } from '@/shared/components/ui/button'
import { Badge } from '@/shared/components/ui/badge'
import { useQuery } from '@tanstack/react-query'
import { nokosApi } from '../lib/nokos-api'
import { generateCountrySlug } from '@/utils/nokosCountrySEO'
import type { CountryOption } from '../types/nokos.types'

// Popular countries to show first
const POPULAR_COUNTRIES = [
  'Indonesia', 'Amerika Serikat', 'Inggris', 'India', 'Singapura',
  'Malaysia', 'Thailand', 'Filipina', 'Australia', 'Kanada'
]

function sortCountries(data: CountryOption[]) {
  return [...data].sort((a, b) => {
    const aIdx = POPULAR_COUNTRIES.indexOf(a.display)
    const bIdx = POPULAR_COUNTRIES.indexOf(b.display)
    if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx
    if (aIdx !== -1) return -1
    if (bIdx !== -1) return 1
    return a.display.localeCompare(b.display)
  })
}

export function NokosCountryGrid() {
  const [showAll, setShowAll] = useState(false)

  const { data: countries = [], isLoading } = useQuery({
    queryKey: ['nokos-countries'],
    queryFn: async () => {
      const data = await nokosApi.getCountries()
      return sortCountries(data)
    },
    staleTime: 10 * 60 * 1000,   // 10 min — country list barely changes
    gcTime: 30 * 60 * 1000,   // 30 min — keep across navigations
    retry: 2,
  })

  const displayedCountries = showAll ? countries : countries.slice(0, 24)
  const popularCountries = countries.filter(c => POPULAR_COUNTRIES.includes(c.display))

  if (isLoading) {
    return (
      <section className="py-12 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {[...Array(12)].map((_, i) => (
              <div key={i} className="h-20 bg-gray-200 rounded-xl animate-pulse" />
            ))}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="py-12 bg-gray-50">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-10">
          <Badge className="mb-4 bg-violet-100 text-violet-700 hover:bg-violet-100">
            <Globe className="w-3 h-3 mr-1" />
            {countries.length}+ Negara Tersedia
          </Badge>
          <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">
            Pilih Negara untuk Nomor Virtual
          </h2>
          <p className="text-gray-600 max-w-2xl mx-auto">
            Kami menyediakan nomor virtual dari {countries.length}+ negara di seluruh dunia.
            Pilih negara sesuai kebutuhan verifikasi OTP Anda.
          </p>
        </div>

        {/* Popular Countries - Highlighted */}
        {popularCountries.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="w-5 h-5 text-orange-500" />
              <h3 className="font-semibold text-gray-900">Negara Populer</h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {popularCountries.slice(0, 10).map((country) => (
                <CountryCard key={country.value} country={country} isPopular />
              ))}
            </div>
          </div>
        )}

        {/* All Countries Grid */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-4">
            <MapPin className="w-5 h-5 text-violet-500" />
            <h3 className="font-semibold text-gray-900">
              {showAll ? 'Semua Negara' : 'Negara Lainnya'}
            </h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {displayedCountries.map((country) => (
              <CountryCard key={country.value} country={country} />
            ))}
          </div>
        </div>

        {/* Show More/Less Button */}
        {countries.length > 24 && (
          <div className="text-center">
            <Button
              variant="outline"
              onClick={() => setShowAll(!showAll)}
              className="min-w-[200px]"
            >
              {showAll ? (
                <>Tampilkan Lebih Sedikit</>
              ) : (
                <>
                  Lihat Semua Negara ({countries.length})
                  <ArrowRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          </div>
        )}

        {/* SEO Text for Search Engines */}
        <div className="mt-12 p-6 bg-white rounded-xl border border-gray-200">
          <h3 className="font-semibold text-gray-900 mb-3">
            Nomor Virtual Internasional untuk Semua Kebutuhan
          </h3>
          <p className="text-sm text-gray-600 leading-relaxed">
            Zuxop menyediakan layanan nomor virtual (nokos) dari {countries.length}+ negara di seluruh dunia.
            Anda dapat membeli nomor virtual Amerika Serikat (US), Inggris (UK), India, Singapura,
            Malaysia, Australia, Kanada, dan banyak negara lainnya dengan harga murah mulai dari Rp 2.000.
            Semua nomor virtual aktif instan dan dapat digunakan untuk verifikasi OTP WhatsApp, Telegram,
            Google, Facebook, Instagram, TikTok, Twitter/X, Discord, serta ratusan platform lainnya.
            Setiap pembelian dilengkapi dengan garansi 100% uang kembali jika nomor tidak berfungsi.
          </p>
        </div>
      </div>
    </section>
  )
}

// Individual Country Card Component
function CountryCard({
  country,
  isPopular = false
}: {
  country: CountryOption
  isPopular?: boolean
}) {
  const countrySlug = generateCountrySlug(country.display)

  // Country detail pages live under `/nokos/negara/:slug` so the bare
  // `/nokos/:slug` path can be used by the `NokosSlugResolver` to
  // disambiguate services (apps) vs. countries.
  return (
    <Link to={`/nokos/negara/${countrySlug}`}>
      <Card className={`group hover:shadow-lg transition-all duration-300 cursor-pointer border-0 ${isPopular
        ? 'shadow-md bg-gradient-to-br from-orange-50 to-amber-50 hover:from-orange-100 hover:to-amber-100'
        : 'shadow-sm hover:bg-violet-50'
        }`}>
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <div className="relative">
              <img
                src={country.flag}
                data-original-src={country.flag}
                alt={`Bendera ${country.display}`}
                className="w-10 h-7 object-cover rounded shadow-sm"
                loading="lazy"
                onError={(e) => {
                  const img = e.target as HTMLImageElement
                  if (!img.dataset.proxyTried) {
                    img.dataset.proxyTried = '1'
                    const originalSrc = img.getAttribute('data-original-src') || img.src
                    if (!originalSrc.includes('/api/image-proxy')) {
                      img.src = `/api/image-proxy?url=${encodeURIComponent(originalSrc)}`
                    } else {
                      // already proxied and failed — show emoji flag
                      img.onerror = null
                      const code = country.code || ''
                      img.style.display = 'none'
                      const span = document.createElement('span')
                      span.textContent = code
                        ? String.fromCodePoint(...[...code.toUpperCase()].map(ch => 0x1F1E6 + ch.charCodeAt(0) - 65))
                        : '🌐'
                      span.style.cssText = 'font-size:1.2rem;display:flex;align-items:center;justify-content:center;width:100%;height:100%'
                      img.parentElement?.appendChild(span)
                    }
                  } else {
                    img.onerror = null
                    const code = country.code || ''
                    img.style.display = 'none'
                    const span = document.createElement('span')
                    span.textContent = code
                      ? String.fromCodePoint(...[...code.toUpperCase()].map(ch => 0x1F1E6 + ch.charCodeAt(0) - 65))
                      : '🌐'
                    span.style.cssText = 'font-size:1.2rem;display:flex;align-items:center;justify-content:center;width:100%;height:100%'
                    img.parentElement?.appendChild(span)
                  }
                }}
              />
              {isPopular && (
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-orange-500 rounded-full border-2 border-white" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-semibold text-gray-900 text-sm truncate group-hover:text-violet-700 transition-colors">
                {country.display}
              </h4>
              <p className="text-xs text-gray-500">
                {isPopular ? '🔥 Populer' : 'Tersedia'}
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-violet-600 group-hover:translate-x-1 transition-all" />
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}

export default NokosCountryGrid
