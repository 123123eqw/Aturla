import { useParams } from 'react-router-dom'
import { useEffect, useState, lazy, Suspense } from 'react'
import { nokosApi } from '../lib/nokos-api'
import { generateCountrySlug } from '@/utils/nokosCountrySEO'

// Lazy load the heavy page components
const NokosCountryPage = lazy(() => import('../pages/NokosCountryPage').then(m => ({ default: m.NokosCountryPage })))
const NokosAppPage = lazy(() => import('../pages/NokosAppPage'))

/**
 * Smart resolver for /nokos/:slug
 * Automatically detects if slug is a service/app or a country by checking the API.
 * - Checks countries list first (fast, cached)
 * - If not a country → it's a service → show NokosAppPage
 * - If it's a country → show NokosCountryPage
 */
export function NokosSlugResolver() {
  const { countrySlug } = useParams<{ countrySlug: string }>()
  const [resolved, setResolved] = useState<'country' | 'service' | 'loading'>('loading')

  useEffect(() => {
    if (!countrySlug) {
      setResolved('country')
      return
    }

    const resolve = async () => {
      try {
        const countries = await nokosApi.getCountries()
        const isCountry = countries.some(c => generateCountrySlug(c.display) === countrySlug)
        setResolved(isCountry ? 'country' : 'service')
      } catch {
        setResolved('country')
      }
    }

    resolve()
  }, [countrySlug])

  if (resolved === 'loading') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-violet-600" />
      </div>
    )
  }

  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-violet-600" />
      </div>
    }>
      {resolved === 'service' ? <NokosAppPage /> : <NokosCountryPage />}
    </Suspense>
  )
}

export default NokosSlugResolver
