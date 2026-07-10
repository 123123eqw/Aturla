/**
 * useNokosSearch
 *
 * Searches nokos catalog for apps and countries matching a search query.
 * Uses a prefix-index for O(1) instant lookup — no network roundtrip after
 * the initial catalog load at app boot.
 *
 * Catalog is preloaded by calling initNokosSearchIndex() from App.tsx on mount.
 *
 * ─── IMPORTANT ────────────────────────────────────────────────────────────────
 * Data now comes from /api/nokos/catalog?mode=catalog_full (server-side proxy).
 * Direct Supabase REST calls from the browser caused CORS errors and 503s
 * when the Supabase project was paused.
 * ──────────────────────────────────────────────────────────────────────────────
 */

import { useEffect, useState, useMemo } from 'react'
import { getServiceIcon } from '@/features/nokos/lib/nokos-api'

// ─── Product display name map ──────────────────────────────────────────────────
const PRODUCT_NAMES: Record<string, string> = {
  whatsapp: 'WhatsApp', telegram: 'Telegram', google: 'Google',
  instagram: 'Instagram', facebook: 'Facebook', twitter: 'Twitter / X',
  tiktok: 'TikTok', snapchat: 'Snapchat', discord: 'Discord',
  linkedin: 'LinkedIn', shopee: 'Shopee', tokopedia: 'Tokopedia',
  lazada: 'Lazada', bukalapak: 'Bukalapak', blibli: 'Blibli',
  gojek: 'GoJek', grab: 'Grab', ovo: 'OVO', dana: 'DANA',
  steam: 'Steam', epicgames: 'Epic Games', amazon: 'Amazon',
  netflix: 'Netflix', spotify: 'Spotify', apple: 'Apple',
  microsoft: 'Microsoft', binance: 'Binance', bybit: 'Bybit',
  coinbase: 'Coinbase', line: 'Line', viber: 'Viber',
  wechat: 'WeChat', yahoo: 'Yahoo', airbnb: 'Airbnb',
  ebay: 'eBay', uber: 'Uber', tinder: 'Tinder', zalo: 'Zalo',
  paypal: 'PayPal', skrill: 'Skrill', paysafecard: 'Paysafecard',
  youtube: 'YouTube', twitch: 'Twitch', reddit: 'Reddit',
  pinterest: 'Pinterest', bumble: 'Bumble', hinge: 'Hinge',
  badoo: 'Badoo', okru: 'OK.ru', yandex: 'Yandex',
  mailru: 'Mail.ru', vk: 'VK', chatgpt: 'ChatGPT', openai: 'OpenAI',
}

const COUNTRY_DISPLAY: Record<string, string> = {
  indonesia: 'Indonesia', india: 'India', philippines: 'Filipina',
  vietnam: 'Vietnam', thailand: 'Thailand', malaysia: 'Malaysia',
  singapore: 'Singapura', japan: 'Jepang', korea: 'Korea Selatan',
  china: 'Tiongkok', hongkong: 'Hong Kong', taiwan: 'Taiwan',
  usa: 'Amerika Serikat', unitedstates: 'Amerika Serikat',
  england: 'Inggris', unitedkingdom: 'Inggris', uk: 'Inggris',
  canada: 'Kanada', australia: 'Australia', germany: 'Jerman',
  france: 'Prancis', netherlands: 'Belanda', russia: 'Rusia',
  brazil: 'Brazil', mexico: 'Meksiko', turkey: 'Turki',
  sweden: 'Swedia', norway: 'Norwegia', denmark: 'Denmark',
  finland: 'Finlandia', poland: 'Polandia', italy: 'Italia',
  spain: 'Spanyol', portugal: 'Portugal', ukraine: 'Ukraina',
  saudiarabia: 'Arab Saudi', uae: 'Uni Emirat Arab', egypt: 'Mesir',
  nigeria: 'Nigeria', southafrica: 'Afrika Selatan', kenya: 'Kenya',
  ghana: 'Ghana', argentina: 'Argentina', colombia: 'Kolombia',
  chile: 'Chili', peru: 'Peru', newzealand: 'Selandia Baru',
  bangladesh: 'Bangladesh', pakistan: 'Pakistan', nepal: 'Nepal',
  srilanka: 'Sri Lanka', cambodia: 'Kamboja', myanmar: 'Myanmar',
  laos: 'Laos', mongolia: 'Mongolia',
}

const COUNTRY_CODES: Record<string, string> = {
  indonesia: 'id', india: 'in', philippines: 'ph', vietnam: 'vn',
  thailand: 'th', malaysia: 'my', singapore: 'sg', japan: 'jp',
  korea: 'kr', china: 'cn', hongkong: 'hk', taiwan: 'tw',
  usa: 'us', unitedstates: 'us', england: 'gb', unitedkingdom: 'gb',
  uk: 'gb', canada: 'ca', australia: 'au', germany: 'de',
  france: 'fr', netherlands: 'nl', russia: 'ru', brazil: 'br',
  mexico: 'mx', turkey: 'tr', sweden: 'se', norway: 'no',
  denmark: 'dk', finland: 'fi', poland: 'pl', italy: 'it',
  spain: 'es', portugal: 'pt', ukraine: 'ua', saudiarabia: 'sa',
  uae: 'ae', egypt: 'eg', nigeria: 'ng', southafrica: 'za',
  kenya: 'ke', ghana: 'gh', argentina: 'ar', colombia: 'co',
  chile: 'cl', peru: 'pe', newzealand: 'nz', bangladesh: 'bd',
  pakistan: 'pk', nepal: 'np', srilanka: 'lk', cambodia: 'kh',
  myanmar: 'mm', laos: 'la', mongolia: 'mn',
}

export interface NokosAppResult {
  product: string
  label: string
  icon: string
  minPrice: number
  countryCount: number
  totalStock: number
  slug: string
}

export interface NokosCountryResult {
  country: string
  display: string
  flag: string
  appCount: number
  minPrice: number
  totalStock: number
  slug: string
}

function getProductDisplay(product: string): string {
  return PRODUCT_NAMES[product.toLowerCase()] || product.charAt(0).toUpperCase() + product.slice(1)
}

function getCountryDisplay(country: string): string {
  const key = country.toLowerCase().replace(/[\s\-_]/g, '')
  return COUNTRY_DISPLAY[key] || country.charAt(0).toUpperCase() + country.slice(1)
}

function getCountryCode(country: string): string {
  const key = country.toLowerCase().replace(/[\s\-_]/g, '')
  return COUNTRY_CODES[key] || 'id'
}

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim()
}

// ─── Catalog Row ────────────────────────────────────────────────────────────────
type CatalogRow = { product: string; country: string; stock: number; price_idr: number }

// ─── Prefix Index ──────────────────────────────────────────────────────────────
interface PrefixEntry {
  apps: NokosAppResult[]
  countries: NokosCountryResult[]
}

const prefixIndex = new Map<string, PrefixEntry>()
let _indexReady = false
let _indexPromise: Promise<void> | null = null
let _indexError: Error | null = null

// ─── Fetch Catalog via server-side API (NO direct Supabase) ────────────────────
async function fetchCatalogViaApi(): Promise<CatalogRow[]> {
  // In dev mode Vite doesn't serve the /api routes, so return empty gracefully
  if (import.meta.env.DEV) {
    console.info('[NokosSearch] DEV mode — skipping catalog prefetch (no serverless functions)')
    return []
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10_000)

  try {
    const res = await fetch('/api/nokos/catalog?mode=catalog_full', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    clearTimeout(timeout)

    if (!res.ok) {
      console.warn('[NokosSearch] catalog_full returned', res.status)
      return []
    }

    const json = await res.json()
    return Array.isArray(json?.data) ? (json.data as CatalogRow[]) : []
  } catch (err: any) {
    clearTimeout(timeout)
    if (err?.name !== 'AbortError') {
      console.warn('[NokosSearch] catalog_full fetch failed:', err?.message)
    }
    return []
  }
}

// ─── Build prefix index ─────────────────────────────────────────────────────────
function buildPrefixIndex(rows: CatalogRow[]) {
  prefixIndex.clear()

  const appMap = new Map<string, { totalStock: number; countries: Set<string>; minPrice: number }>()
  const countryMap = new Map<string, { totalStock: number; apps: Set<string>; minPrice: number }>()

  for (const row of rows) {
    if (!row.product || !row.country) continue
    const productKey = row.product.toLowerCase()
    const countryKey = row.country.toLowerCase()

    // Aggregate apps
    if (!appMap.has(productKey)) {
      appMap.set(productKey, { totalStock: 0, countries: new Set(), minPrice: row.price_idr })
    }
    const app = appMap.get(productKey)!
    app.totalStock += row.stock
    app.countries.add(countryKey)
    if (row.price_idr < app.minPrice) app.minPrice = row.price_idr

    // Aggregate countries
    if (!countryMap.has(countryKey)) {
      countryMap.set(countryKey, { totalStock: 0, apps: new Set(), minPrice: row.price_idr })
    }
    const c = countryMap.get(countryKey)!
    c.totalStock += row.stock
    c.apps.add(productKey)
    if (row.price_idr < c.minPrice) c.minPrice = row.price_idr
  }

  const allApps: NokosAppResult[] = Array.from(appMap.entries()).map(([product, info]) => ({
    product,
    label: getProductDisplay(product),
    icon: getServiceIcon(product),
    minPrice: info.minPrice,
    countryCount: info.countries.size,
    totalStock: info.totalStock,
    slug: generateSlug(getProductDisplay(product)),
  }))

  const allCountries: NokosCountryResult[] = Array.from(countryMap.entries()).map(([country, info]) => ({
    country,
    display: getCountryDisplay(country),
    flag: `/api/image-proxy?url=${encodeURIComponent(`https://flagcdn.com/w40/${getCountryCode(country)}.png`)}`,
    appCount: info.apps.size,
    minPrice: info.minPrice,
    totalStock: info.totalStock,
    slug: country,
  }))

  const collectPrefixes = (text: string, maxLen = 10): string[] => {
    const prefixes: string[] = []
    for (let i = 1; i <= Math.min(text.length, maxLen); i++) {
      prefixes.push(text.slice(0, i))
    }
    return prefixes
  }

  for (const app of allApps) {
    const prefixes = new Set<string>()
    for (const p of collectPrefixes(app.product)) prefixes.add(p)
    for (const p of collectPrefixes(app.label.toLowerCase())) prefixes.add(p)
    for (const prefix of prefixes) {
      if (!prefixIndex.has(prefix)) prefixIndex.set(prefix, { apps: [], countries: [] })
      prefixIndex.get(prefix)!.apps.push(app)
    }
  }

  for (const country of allCountries) {
    const prefixes = new Set<string>()
    for (const p of collectPrefixes(country.country)) prefixes.add(p)
    for (const p of collectPrefixes(country.display.toLowerCase())) prefixes.add(p)
    for (const prefix of prefixes) {
      if (!prefixIndex.has(prefix)) prefixIndex.set(prefix, { apps: [], countries: [] })
      prefixIndex.get(prefix)!.countries.push(country)
    }
  }

  // Sort buckets by stock
  for (const [, entry] of prefixIndex) {
    entry.apps.sort((a, b) => b.totalStock - a.totalStock)
    entry.countries.sort((a, b) => b.totalStock - a.totalStock)
  }

  // Wildcard bucket — returns everything
  prefixIndex.set('*', { apps: allApps, countries: allCountries })

  _indexReady = true
}

// ─── Public API ─────────────────────────────────────────────────────────────────

/**
 * Call ONCE at app boot (from App.tsx or main.tsx).
 * Preloads the catalog via /api/nokos/catalog & builds the prefix index in bg.
 */
export function initNokosSearchIndex(): void {
  if (_indexReady || _indexPromise) return

  _indexPromise = (async () => {
    const rows = await fetchCatalogViaApi()
    // Even if rows is empty (API down / dev mode), build an empty index
    // so the hook doesn't stay in "loading" state forever.
    buildPrefixIndex(rows)
  })()

  _indexPromise.catch((err) => {
    _indexError = err instanceof Error ? err : new Error(String(err))
    // Still mark as ready so UI doesn't spin forever
    _indexReady = true
  })
}

/** Returns true when the index is built and searches will be instant */
export function isNokosSearchReady(): boolean {
  return _indexReady
}

/** Legacy alias for Header's pre-warm call */
export function prewarmNokosSearch(): void {
  initNokosSearchIndex()
}

// ─── Hook ───────────────────────────────────────────────────────────────────────

interface UseNokosSearchOptions {
  query: string
  enabled?: boolean
  maxApps?: number
  maxCountries?: number
}

interface UseNokosSearchResult {
  apps: NokosAppResult[]
  countries: NokosCountryResult[]
  isLoading: boolean
  hasResults: boolean
}

const NOKOS_TRIGGER_KEYWORDS = ['nokos', 'nomor', 'noko', 'nom', 'otp', 'virtual', 'sms', 'verif']

/**
 * Subscribes to index-ready state so the component re-renders when the
 * background catalog load completes.
 */
function useNokosIndexVersion(): number {
  const [version, setVersion] = useState(_indexReady ? 1 : 0)
  useEffect(() => {
    if (_indexReady) {
      setVersion((v) => (v === 0 ? 1 : v))
      return
    }
    let cancelled = false
    const tick = () => {
      if (cancelled) return
      if (_indexReady || _indexError) {
        setVersion((v) => v + 1)
      } else {
        setTimeout(tick, 80)
      }
    }
    tick()
    return () => { cancelled = true }
  }, [])
  return version
}

export function useNokosSearch({
  query,
  enabled = true,
  maxApps = 8,
  maxCountries = 6,
}: UseNokosSearchOptions): UseNokosSearchResult {
  const trimmed = query.trim().toLowerCase()

  // Minimum 2 karakter untuk trigger search biasa.
  // Kata kunci nokos (otp, sms, dll) tetap trigger dari 1 karakter.
  const isNokosKeyword = NOKOS_TRIGGER_KEYWORDS.some((kw) => trimmed.includes(kw))
  const active = enabled && (isNokosKeyword ? trimmed.length >= 1 : trimmed.length >= 2)

  useNokosIndexVersion()

  const isLoading = active && !_indexReady && !_indexError

  const { apps, countries } = useMemo(() => {
    if (!active || !_indexReady) return { apps: [], countries: [] }

    const q = trimmed

    let appsResult: NokosAppResult[] = []
    let countriesResult: NokosCountryResult[] = []

    if (isNokosKeyword) {
      // Query seperti "otp", "sms", "nomor" → tampilkan semua populer
      const wildcard = prefixIndex.get('*')
      if (wildcard) {
        appsResult = wildcard.apps
        countriesResult = wildcard.countries
      }
    } else {
      // Prefix match — ambil dari index
      const entry = prefixIndex.get(q)
      if (entry) {
        appsResult = entry.apps
        countriesResult = entry.countries
      } else {
        // Fallback: cari entry yang DIAWALI oleh query (prefix search)
        // Jangan pakai includes() dua arah — itu yang menyebabkan 'w' match semua
        for (const [prefix, entryData] of prefixIndex) {
          if (prefix === '*') continue
          // Hanya match jika prefix DIAWALI oleh query atau query DIAWALI oleh prefix
          if (prefix.startsWith(q) || q.startsWith(prefix)) {
            appsResult.push(...entryData.apps)
            countriesResult.push(...entryData.countries)
          }
        }
        // Deduplicate
        appsResult = appsResult.filter(
          (a, i, arr) => arr.findIndex(x => x.product === a.product) === i
        )
        countriesResult = countriesResult.filter(
          (c, i, arr) => arr.findIndex(x => x.country === c.country) === i
        )
      }

      // Sort: exact prefix match dulu, lalu by stock
      appsResult = appsResult
        .filter(a => a.product.startsWith(q) || a.label.toLowerCase().startsWith(q))
        .sort((a, b) => {
          const aExact = a.product === q || a.label.toLowerCase() === q ? 0 : 1
          const bExact = b.product === q || b.label.toLowerCase() === q ? 0 : 1
          if (aExact !== bExact) return aExact - bExact
          return b.totalStock - a.totalStock
        })

      countriesResult = countriesResult
        .filter(c => c.country.startsWith(q) || c.display.toLowerCase().startsWith(q))
        .sort((a, b) => {
          const aExact = a.country === q || a.display.toLowerCase() === q ? 0 : 1
          const bExact = b.country === q || b.display.toLowerCase() === q ? 0 : 1
          if (aExact !== bExact) return aExact - bExact
          return b.totalStock - a.totalStock
        })
    }

    return {
      apps: appsResult.slice(0, maxApps),
      countries: countriesResult.slice(0, maxCountries),
    }
  }, [trimmed, active, isNokosKeyword, maxApps, maxCountries])

  return {
    apps,
    countries,
    isLoading,
    hasResults: apps.length > 0 || countries.length > 0,
  }
}
