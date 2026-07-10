/**
 * NokosSearchResults
 *
 * Renders inline Nokos app/country results inside ProductsPage when the
 * search query matches virtual number products.
 * Shows app cards (linking to /nokos/<slug>) and optionally country cards
 * (linking to /nokos/<country>).
 */

import { Link } from 'react-router-dom'
import { Smartphone, Globe, ChevronRight, Zap, ShieldCheck, Loader2 } from 'lucide-react'
import type { NokosAppResult, NokosCountryResult } from '@/hooks/useNokosSearch'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatIDR(price: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(price)
}

function compactNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`
  return String(n)
}

// ─── App Card ─────────────────────────────────────────────────────────────────

interface AppCardProps {
  app: NokosAppResult
}

function AppCard({ app }: AppCardProps) {
  return (
    <Link
      to={`/nokos/${app.slug}`}
      className="group flex flex-col items-center gap-2 p-3 rounded-xl border border-gray-100 bg-white hover:border-violet-300 hover:bg-violet-50 hover:shadow-md transition-all duration-200 text-center"
    >
      {/* Icon */}
      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-50 to-indigo-50 border border-violet-100 flex items-center justify-center overflow-hidden flex-shrink-0 group-hover:scale-105 transition-transform">
        <img
          src={app.icon}
          alt={app.label}
          className="w-9 h-9 object-contain"
          loading="lazy"
          onError={(e) => {
            const img = e.target as HTMLImageElement
            img.onerror = null
            img.src =
              'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22%238b5cf6%22><circle cx=%2212%22 cy=%2212%22 r=%2210%22/></svg>'
          }}
        />
      </div>

      {/* Name */}
      <span className="text-xs font-semibold text-gray-800 group-hover:text-violet-700 leading-tight line-clamp-1 w-full">
        {app.label}
      </span>

      {/* Price */}
      {app.minPrice > 0 && (
        <span className="text-[10px] font-bold text-violet-600 bg-violet-50 px-2 py-0.5 rounded-full border border-violet-100">
          ab {formatIDR(app.minPrice)}
        </span>
      )}

      {/* Countries */}
      <span className="text-[10px] text-gray-400">
        {app.countryCount} negara
      </span>
    </Link>
  )
}

// ─── Country Card ─────────────────────────────────────────────────────────────

interface CountryCardProps {
  country: NokosCountryResult
}

function CountryCard({ country }: CountryCardProps) {
  return (
    <Link
      to={`/nokos/negara/${country.slug}`}
      className="group flex items-center gap-3 p-3 rounded-xl border border-gray-100 bg-white hover:border-violet-300 hover:bg-violet-50 hover:shadow-md transition-all duration-200"
    >
      {/* Flag */}
      <img
        src={country.flag}
        alt={country.display}
        className="w-8 h-6 object-cover rounded shadow-sm flex-shrink-0"
        loading="lazy"
        onError={(e) => {
          const img = e.target as HTMLImageElement
          img.onerror = null
          img.style.display = 'none'
        }}
      />

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="text-xs font-semibold text-gray-800 group-hover:text-violet-700 truncate">
          {country.display}
        </div>
        <div className="text-[10px] text-gray-400">
          {country.appCount} app · stok {compactNumber(country.totalStock)}
        </div>
      </div>

      {/* Price */}
      {country.minPrice > 0 && (
        <span className="text-[10px] font-bold text-violet-600 whitespace-nowrap">
          ab {formatIDR(country.minPrice)}
        </span>
      )}

      <ChevronRight className="w-3 h-3 text-gray-400 group-hover:text-violet-500 flex-shrink-0" />
    </Link>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface NokosSearchResultsProps {
  apps: NokosAppResult[]
  countries: NokosCountryResult[]
  isLoading: boolean
  query: string
}

export function NokosSearchResults({ apps, countries, isLoading, query }: NokosSearchResultsProps) {
  const hasApps = apps.length > 0
  const hasCountries = countries.length > 0

  if (!isLoading && !hasApps && !hasCountries) return null

  return (
    <section
      aria-label="Hasil pencarian Nokos (Nomor Virtual)"
      className="mb-8 rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-indigo-50 overflow-hidden shadow-sm"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-violet-600 to-indigo-600 text-white">
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4" />
          <span className="text-sm font-semibold">Nomor Virtual (Nokos)</span>
          <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full">
            Verifikasi OTP instan
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden sm:flex items-center gap-1 text-xs text-white/80">
            <Zap className="w-3 h-3 text-yellow-300" />
            Aktif &lt;5 detik
          </span>
          <span className="hidden sm:flex items-center gap-1 text-xs text-white/80">
            <ShieldCheck className="w-3 h-3 text-emerald-300" />
            Garansi 100%
          </span>
          <Link
            to="/nokos"
            className="text-xs bg-white/20 hover:bg-white/30 px-3 py-1 rounded-full font-medium transition-colors"
          >
            Lihat Semua
          </Link>
        </div>
      </div>

      <div className="p-4 space-y-5">
        {/* Loading state */}
        {isLoading && (
          <div className="flex items-center justify-center py-6 gap-2 text-violet-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="text-sm">Mencari nomor virtual…</span>
          </div>
        )}

        {/* Apps section */}
        {!isLoading && hasApps && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-violet-500" />
                <h3 className="text-sm font-semibold text-gray-800">
                  Beli Nokos untuk Aplikasi
                </h3>
              </div>
              <Link
                to="/nokos/apps"
                className="text-xs text-violet-600 hover:text-violet-700 font-medium flex items-center gap-1"
              >
                Semua Aplikasi <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
              {apps.map((app) => (
                <AppCard key={app.product} app={app} />
              ))}
            </div>
          </div>
        )}

        {/* Countries section — only shown when search matches a country name */}
        {!isLoading && hasCountries && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-violet-500" />
                <h3 className="text-sm font-semibold text-gray-800">
                  Negara Tersedia
                </h3>
              </div>
              <Link
                to="/nokos/negara"
                className="text-xs text-violet-600 hover:text-violet-700 font-medium flex items-center gap-1"
              >
                180+ Negara <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {countries.map((country) => (
                <CountryCard key={country.country} country={country} />
              ))}
            </div>
          </div>
        )}

        {/* CTA footer */}
        {!isLoading && (hasApps || hasCountries) && (
          <div className="pt-1 border-t border-violet-100 flex flex-col sm:flex-row items-center justify-between gap-2">
            <p className="text-xs text-gray-500">
              Tidak menemukan yang dicari?
            </p>
            <div className="flex gap-2">
              <Link
                to="/nokos/apps"
                className="text-xs px-3 py-1.5 rounded-lg bg-violet-100 text-violet-700 hover:bg-violet-200 font-medium transition-colors"
              >
                Semua Aplikasi
              </Link>
              <Link
                to="/nokos/negara"
                className="text-xs px-3 py-1.5 rounded-lg bg-indigo-100 text-indigo-700 hover:bg-indigo-200 font-medium transition-colors"
              >
                Semua Negara
              </Link>
              <Link
                to="/nokos"
                className="text-xs px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 text-white hover:opacity-90 font-medium transition-opacity"
              >
                Order Sekarang
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
