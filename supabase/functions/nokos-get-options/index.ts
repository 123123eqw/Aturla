// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

/*
 * Returns available countries, operators, and products for the order widget
 * Queries nokos_catalog (5SIM) + nokosapi_catalog (NOKOS.CO.ID) — merged
 *
 * Modes:
 * 1. mode=countries  → all countries with data from either provider
 * 2. mode=services   → all services per country, merged from both providers
 * 3. mode=operators  → all operators per country (includes nokos:s2, nokos:s1)
 * 4. mode=products   → products for country+operator
 * 5. mode=search     → search across both providers
 *
 * Operator naming convention:
 *   5SIM  : virtualXX, telkomsel, indosat, etc. (unchanged)
 *   NOKOS : "nokos:s2" = Server Plus, "nokos:s1" = Server Express
 */

import { getCorsHeaders } from '../_shared/cors.ts'
import { getAdminClient } from '../_shared/supabase-admin.ts'

const FIVESIM_API_KEY = Deno.env.get('FIVESIM_API_KEY') || ''

// ─── Redis Cache (Upstash) ──────────────────────────────────────────
const REDIS_URL = Deno.env.get('UPSTASH_REDIS_REST_URL') || ''
const REDIS_TOKEN = Deno.env.get('UPSTASH_REDIS_REST_TOKEN') || ''
const CACHE_ENABLED = !!(REDIS_URL && REDIS_TOKEN)

async function cacheGet(key: string): Promise<any | null> {
  if (!CACHE_ENABLED) return null
  try {
    const res = await fetch(`${REDIS_URL}/get/${key}`, {
      headers: { Authorization: `Bearer ${REDIS_TOKEN}` }
    })
    const json = await res.json()
    if (json.result) return JSON.parse(json.result)
    return null
  } catch { return null }
}

async function cacheSet(key: string, value: any, ttlSeconds: number): Promise<void> {
  if (!CACHE_ENABLED) return
  try {
    await fetch(`${REDIS_URL}/set/${key}/${encodeURIComponent(JSON.stringify(value))}/ex/${ttlSeconds}`, {
      headers: { Authorization: `Bearer ${REDIS_TOKEN}` }
    })
  } catch { /* fail silently */ }
}

// Cache TTLs
const TTL = {
  COUNTRIES: 3600,      // 1 hour - countries rarely change
  SERVICES: 1800,       // 30 min - services per country
  OPERATORS: 1800,      // 30 min
  PRODUCTS: 900,        // 15 min - prices can change
  SEARCH: 600,          // 10 min
}

// 5SIM country code mapping (2 letter ISO) for flag CDN
// IMPORTANT: Keys must match exactly the values used in ALL_COUNTRIES array
const COUNTRY_CODE_MAP: Record<string, string> = {
  // A
  afghanistan: 'af', albania: 'al', algeria: 'dz', angola: 'ao', argentina: 'ar',
  armenia: 'am', aruba: 'aw', australia: 'au', austria: 'at', azerbaijan: 'az',
  // B
  bahamas: 'bs', bahrain: 'bh', bangladesh: 'bd', belarus: 'by', belize: 'bz',
  benin: 'bj', bhutan: 'bt', bolivia: 'bo', botswana: 'bw', brazil: 'br',
  brunei: 'bn', bulgaria: 'bg', burkinafaso: 'bf',
  // C
  cambodia: 'kh', cameroon: 'cm', canada: 'ca', capeverde: 'cv', chad: 'td',
  chile: 'cl', china: 'cn', colombia: 'co', comoros: 'km', congo: 'cd',
  costarica: 'cr', croatia: 'hr', cuba: 'cu', czech: 'cz',
  // D
  denmark: 'dk', djibouti: 'dj', dominican: 'do',
  // E
  ecuador: 'ec', egypt: 'eg', elsalvador: 'sv', england: 'gb', eritrea: 'er',
  estonia: 'ee', ethiopia: 'et',
  // F
  finland: 'fi', france: 'fr',
  // G
  gabon: 'ga', gambia: 'gm', georgia: 'ge', germany: 'de', ghana: 'gh',
  greece: 'gr', guadeloupe: 'gp', guatemala: 'gt', guinea: 'gn', guyana: 'gy',
  // H
  haiti: 'ht', honduras: 'hn', hongkong: 'hk', hungary: 'hu',
  // I
  iceland: 'is', india: 'in', indonesia: 'id', iraq: 'iq', ireland: 'ie',
  israel: 'il', italy: 'it', ivorycoast: 'ci',
  // J
  jamaica: 'jm', japan: 'jp', jordan: 'jo',
  // K
  kazakhstan: 'kz', kenya: 'ke', korea: 'kr', kuwait: 'kw', kyrgyzstan: 'kg',
  // L
  laos: 'la', latvia: 'lv', lesotho: 'ls', liberia: 'lr', libya: 'ly',
  lithuania: 'lt',
  // M
  macao: 'mo', macedonia: 'mk', madagascar: 'mg', malawi: 'mw', malaysia: 'my',
  mali: 'ml', mauritania: 'mr', mauritius: 'mu', mexico: 'mx', moldova: 'md',
  mongolia: 'mn', montenegro: 'me', morocco: 'ma', mozambique: 'mz', myanmar: 'mm',
  // N
  namibia: 'na', nepal: 'np', netherlands: 'nl', newzealand: 'nz', nicaragua: 'ni',
  niger: 'ne', nigeria: 'ng', norway: 'no',
  // O
  oman: 'om',
  // P
  pakistan: 'pk', palestine: 'ps', panama: 'pa', paraguay: 'py', peru: 'pe',
  philippines: 'ph', poland: 'pl', portugal: 'pt',
  // Q
  qatar: 'qa',
  // R
  romania: 'ro', russia: 'ru', rwanda: 'rw',
  // S
  samoa: 'ws', saudiarabia: 'sa', senegal: 'sn', serbia: 'rs', seychelles: 'sc',
  sierraleone: 'sl', singapore: 'sg', slovenia: 'si', solomonislands: 'sb',
  somalia: 'so', southafrica: 'za', spain: 'es', srilanka: 'lk', sudan: 'sd',
  suriname: 'sr', swaziland: 'sz', sweden: 'se', switzerland: 'ch',
  // T
  taiwan: 'tw', tajikistan: 'tj', tanzania: 'tz', thailand: 'th', togo: 'tg',
  tunisia: 'tn', turkey: 'tr', turkmenistan: 'tm',
  // U
  uae: 'ae', uganda: 'ug', uk: 'gb', ukraine: 'ua', uruguay: 'uy',
  usa: 'us', uzbekistan: 'uz',
  // V
  vanuatu: 'vu', venezuela: 've', vietnam: 'vn',
  // Z
  zambia: 'zm', zimbabwe: 'zw',
}

// Priority countries (shown first)
const PRIORITY_COUNTRIES = ['indonesia', 'russia', 'philippines', 'india', 'vietnam', 'thailand', 'malaysia', 'usa', 'uk', 'brazil', 'mexico', 'germany', 'france', 'japan', 'korea', 'singapore', 'china', 'hongkong', 'taiwan']

// Display names in Bahasa Indonesia
const DISPLAY_NAMES: Record<string, string> = {
  // A
  afghanistan: 'Afghanistan', albania: 'Albania', algeria: 'Aljazair', angola: 'Angola',
  argentina: 'Argentina', armenia: 'Armenia', aruba: 'Aruba', australia: 'Australia',
  austria: 'Austria', azerbaijan: 'Azerbaijan',
  // B
  bahamas: 'Bahama', bahrain: 'Bahrain', bangladesh: 'Bangladesh', belarus: 'Belarus',
  belize: 'Belize', benin: 'Benin', bhutan: 'Bhutan', bolivia: 'Bolivia',
  botswana: 'Botswana', brazil: 'Brasil', brunei: 'Brunei', bulgaria: 'Bulgaria',
  burkinafaso: 'Burkina Faso',
  // C
  cambodia: 'Kamboja', cameroon: 'Kamerun', canada: 'Kanada', capeverde: 'Tanjung Verde',
  chad: 'Chad', chile: 'Chili', china: 'China', colombia: 'Kolombia', comoros: 'Komoro',
  congo: 'Kongo', costarica: 'Kosta Rika', croatia: 'Kroasia', cuba: 'Kuba', czech: 'Ceko',
  // D
  denmark: 'Denmark', djibouti: 'Djibouti', dominican: 'Republik Dominika',
  // E
  ecuador: 'Ekuador', egypt: 'Mesir', elsalvador: 'El Salvador', england: 'Inggris',
  eritrea: 'Eritrea', estonia: 'Estonia', ethiopia: 'Ethiopia',
  // F
  finland: 'Finlandia', france: 'Prancis',
  // G
  gabon: 'Gabon', gambia: 'Gambia', georgia: 'Georgia', germany: 'Jerman', ghana: 'Ghana',
  greece: 'Yunani', guadeloupe: 'Guadeloupe', guatemala: 'Guatemala', guinea: 'Guinea',
  guyana: 'Guyana',
  // H
  haiti: 'Haiti', honduras: 'Honduras', hongkong: 'Hong Kong', hungary: 'Hongaria',
  // I
  iceland: 'Islandia', india: 'India', indonesia: 'Indonesia', iraq: 'Irak',
  ireland: 'Irlandia', israel: 'Israel', italy: 'Italia', ivorycoast: 'Pantai Gading',
  // J
  jamaica: 'Jamaika', japan: 'Jepang', jordan: 'Yordania',
  // K
  kazakhstan: 'Kazakhstan', kenya: 'Kenya', korea: 'Korea Selatan', kuwait: 'Kuwait',
  kyrgyzstan: 'Kirgizstan',
  // L
  laos: 'Laos', latvia: 'Latvia', lesotho: 'Lesotho', liberia: 'Liberia', libya: 'Libya',
  lithuania: 'Lithuania',
  // M
  macao: 'Makau', macedonia: 'Makedonia', madagascar: 'Madagaskar', malawi: 'Malawi',
  malaysia: 'Malaysia', mali: 'Mali', mauritania: 'Mauritania', mauritius: 'Mauritius',
  mexico: 'Meksiko', moldova: 'Moldova', mongolia: 'Mongolia', montenegro: 'Montenegro',
  morocco: 'Maroko', mozambique: 'Mozambik', myanmar: 'Myanmar',
  // N
  namibia: 'Namibia', nepal: 'Nepal', netherlands: 'Belanda', newzealand: 'Selandia Baru',
  nicaragua: 'Nikaragua', niger: 'Niger', nigeria: 'Nigeria', norway: 'Norwegia',
  // O
  oman: 'Oman',
  // P
  pakistan: 'Pakistan', palestine: 'Palestina', panama: 'Panama', paraguay: 'Paraguay',
  peru: 'Peru', philippines: 'Filipina', poland: 'Polandia', portugal: 'Portugal',
  // Q
  qatar: 'Qatar',
  // R
  romania: 'Rumania', russia: 'Rusia', rwanda: 'Rwanda',
  // S
  samoa: 'Samoa', saudiarabia: 'Arab Saudi', senegal: 'Senegal', serbia: 'Serbia',
  seychelles: 'Seychelles', sierraleone: 'Sierra Leone', singapore: 'Singapura',
  slovenia: 'Slovenia', solomonislands: 'Kepulauan Solomon', somalia: 'Somalia',
  southafrica: 'Afrika Selatan', spain: 'Spanyol', srilanka: 'Sri Lanka', sudan: 'Sudan',
  suriname: 'Suriname', swaziland: 'Eswatini', sweden: 'Swedia', switzerland: 'Swiss',
  // T
  taiwan: 'Taiwan', tajikistan: 'Tajikistan', tanzania: 'Tanzania', thailand: 'Thailand',
  togo: 'Togo', tunisia: 'Tunisia', turkey: 'Turki', turkmenistan: 'Turkmenistan',
  // U
  uae: 'Uni Emirat Arab', uganda: 'Uganda', uk: 'Inggris', ukraine: 'Ukraina',
  uruguay: 'Uruguay', usa: 'Amerika Serikat', uzbekistan: 'Uzbekistan',
  // V
  vanuatu: 'Vanuatu', venezuela: 'Venezuela', vietnam: 'Vietnam',
  // Z
  zambia: 'Zambia', zimbabwe: 'Zimbabwe',
}

function getCountryCode(country: string): string {
  const key = country.toLowerCase().replace(/[\s\-_]/g, '')
  return COUNTRY_CODE_MAP[key] || 'xx'
}

function getCountryInfo(country: string) {
  const key = country.toLowerCase().replace(/[\s\-_]/g, '')
  const code = getCountryCode(country)
  const display = DISPLAY_NAMES[key] || 
    country.charAt(0).toUpperCase() + country.slice(1).replace(/([a-z])([A-Z])/g, '$1 $2')
  const priority = PRIORITY_COUNTRIES.indexOf(key) + 1 || 999
  
  return {
    display,
    flag: `https://flagcdn.com/w40/${code}.png`,
    code,
    priority
  }
}

// Fetch countries from 5SIM API (180+ countries)
async function fetch5SimCountries(): Promise<any[]> {
  if (!FIVESIM_API_KEY) {
    console.log('[nokos-get-options] No FIVESIM_API_KEY, skipping 5SIM fetch')
    return []
  }
  
  try {
    const response = await fetch('https://5sim.net/v1/guest/countries', {
      headers: {
        'Authorization': `Bearer ${FIVESIM_API_KEY}`,
        'Accept': 'application/json'
      }
    })
    
    if (!response.ok) {
      console.log('[nokos-get-options] 5SIM API error:', response.status)
      return []
    }
    
    const data = await response.json()
    console.log('[nokos-get-options] 5SIM countries fetched:', Object.keys(data).length)
    
    return Object.entries(data).map(([key, info]: [string, any]) => {
      const infoData = getCountryInfo(key)
      return {
        value: key,
        display: infoData.display,
        flag: infoData.flag,
        code: infoData.code,
        priority: infoData.priority,
        product_count: info.products?.length || 0,
        // Include raw 5SIM data for reference
        _5sim_data: { category: info.category, image: info.image }
      }
    }).sort((a, b) => a.priority - b.priority)
  } catch (err) {
    console.error('[nokos-get-options] 5SIM fetch error:', err)
    return []
  }
}

// Product display names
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
  coinbase: 'Coinbase', line: 'Line', viber: 'Viber', wechat: 'WeChat',
}

function getProductName(product: string) {
  return PRODUCT_NAMES[product] ??
    product.charAt(0).toUpperCase() + product.slice(1)
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req.headers.get('origin'))

  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabase = getAdminClient()
    
    // Read from JSON body (supabase.functions.invoke sends body)
    let body: any = {}
    if (req.method === 'POST') {
      try {
        body = await req.json()
      } catch {
        body = {}
      }
    }
    
    // Fallback to URL params for GET requests
    const url = new URL(req.url)
    const mode = body.mode ?? url.searchParams.get('mode') ?? 'countries'
    const country = body.country ?? url.searchParams.get('country')
    const operator = body.operator ?? url.searchParams.get('operator')
    const q = (body.q ?? url.searchParams.get('q'))?.toLowerCase()

    let result: any

    // ─── Cache key based on mode + params ───────────────────────────
    const app = body.app ?? url.searchParams.get('app')   // for app-first flow

    const cacheKey = mode === 'countries' ? 'nokos:countries'
      : mode === 'apps' ? 'nokos:apps'
      : mode === 'countries-for-app' && app ? `nokos:countries-for-app:${app}`
      : mode === 'services' && country ? `nokos:services:${country}`
      : mode === 'operators' && country ? `nokos:operators:${country}`
      : mode === 'products' && country && operator ? `nokos:products:${country}:${operator}`
      : mode === 'search' && q ? `nokos:search:${q}`
      : null

    // Try cache first (skip for empty keys)
    if (cacheKey) {
      const cached = await cacheGet(cacheKey)
      if (cached) {
        console.log(`[nokos-get-options] Cache HIT: ${cacheKey}`)
        return new Response(
          JSON.stringify({ data: cached }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-Cache': 'HIT' } }
        )
      }
    }

    if (mode === 'apps') {
      // Return all unique app/product slugs from both providers
      // Used for "pick app first" flow
      // ⚠️ Explicit .limit() needed — Supabase defaults to 1000 rows
      const [res5, resN] = await Promise.allSettled([
        supabase.from('nokos_catalog').select('product').eq('is_active', true).gt('stock', 0).limit(50000),
        supabase.from('nokosapi_catalog').select('product').eq('is_active', true).gt('stock', 0).limit(50000),
      ])

      const appSet = new Set<string>()
      if (res5.status === 'fulfilled' && res5.value.data) {
        for (const r of res5.value.data) if (r.product) appSet.add(r.product)
      }
      if (resN.status === 'fulfilled' && resN.value.data) {
        for (const r of resN.value.data) if (r.product) appSet.add(r.product)
      }

      const POPULAR_APPS = ['whatsapp','telegram','google','facebook','instagram','tiktok','twitter',
        'discord','netflix','spotify','binance','amazon','apple','microsoft','steam',
        'shopee','tokopedia','grab','gojek','ovo','dana','bybit','coinbase','snapchat','linkedin']

      result = Array.from(appSet)
        .filter(p => !!p)
        .map(p => ({
          value: p,
          label: getProductName(p),
        }))
        .sort((a, b) => {
          const ai = POPULAR_APPS.indexOf(a.value)
          const bi = POPULAR_APPS.indexOf(b.value)
          if (ai !== -1 && bi !== -1) return ai - bi
          if (ai !== -1) return -1
          if (bi !== -1) return 1
          return a.label.localeCompare(b.label)
        })

      console.log('[nokos-get-options] Apps:', result.length)

    } else if (mode === 'countries-for-app' && app) {
      // Return countries that have this specific app/product
      // Used to filter country dropdown after user picks an app
      // ⚠️ Explicit .limit() needed — Supabase defaults to 1000 rows
      const [res5, resN] = await Promise.allSettled([
        supabase.from('nokos_catalog')
          .select('country').eq('product', app).eq('is_active', true).gt('stock', 0).limit(50000),
        supabase.from('nokosapi_catalog')
          .select('country').eq('product', app).eq('is_active', true).gt('stock', 0).limit(50000),
      ])

      const countrySet = new Set<string>()
      if (res5.status === 'fulfilled' && res5.value.data) {
        for (const r of res5.value.data) countrySet.add(r.country)
      }
      if (resN.status === 'fulfilled' && resN.value.data) {
        for (const r of resN.value.data) countrySet.add(r.country)
      }

      result = Array.from(countrySet).map(c => ({
        value: c,
        ...getCountryInfo(c),
        product_count: 0,
      })).sort((a, b) => a.priority - b.priority)

      console.log(`[nokos-get-options] Countries for app="${app}":`, result.length)

    } else if (mode === 'countries') {
      // Use RPC get_nokos_countries() — returns DISTINCT countries from both providers via SQL UNION
      // This is O(1) queries instead of paginated loops, and handles any table size
      const { data: countryRows, error: countryErr } = await supabase
        .rpc('get_nokos_countries')

      if (countryErr) {
        // Fallback: paginate both tables if RPC doesn't exist yet
        console.warn('[nokos-get-options] RPC get_nokos_countries not found, using fallback:', countryErr.message)

        async function getAllCountries(tableName: string): Promise<string[]> {
          const seen = new Set<string>()
          let page = 0
          const pageSize = 1000
          while (true) {
            const { data, error } = await supabase
              .from(tableName).select('country').eq('is_active', true).gt('stock', 0)
              .range(page * pageSize, (page + 1) * pageSize - 1)
            if (error || !data || data.length === 0) break
            for (const row of data) seen.add(row.country)
            if (data.length < pageSize) break
            page++
            if (page > 20) break
          }
          return Array.from(seen)
        }
        const [c5, cn] = await Promise.all([getAllCountries('nokos_catalog'), getAllCountries('nokosapi_catalog')])
        const countrySet = new Set<string>([...c5, ...cn])
        result = Array.from(countrySet).map(c => ({ value: c, ...getCountryInfo(c), product_count: 0 }))
          .sort((a, b) => a.priority - b.priority)
      } else {
        const countrySet = new Set<string>((countryRows || []).map((r: any) => r.country))
        result = Array.from(countrySet).map(c => ({ value: c, ...getCountryInfo(c), product_count: 0 }))
          .sort((a, b) => a.priority - b.priority)
      }

      console.log('[nokos-get-options] Countries (merged):', result.length)

    } else if (mode === 'services' && country) {
      // Merge services from nokos_catalog (5SIM) + nokosapi_catalog (NOKOS.ID)
      const pageSize = 1000

      // Helper: paginate nokos_catalog (5SIM) — has operator column
      async function fetchAll5sim(extraFilters?: (q: any) => any) {
        const rows: any[] = []
        let page = 0, hasMore = true
        while (hasMore) {
          let q = supabase
            .from('nokos_catalog')
            .select('product, operator, stock, price_idr, rate')
            .eq('country', country)
            .eq('is_active', true)
            .gt('stock', 0)
            .range(page * pageSize, (page + 1) * pageSize - 1)
          if (extraFilters) q = extraFilters(q)
          const { data, error } = await q
          if (error || !data || data.length === 0) { hasMore = false; break }
          rows.push(...data)
          hasMore = data.length === pageSize
          page++
        }
        return rows
      }

      // Helper: paginate nokosapi_catalog (NOKOS.CO.ID) — has server column instead of operator
      async function fetchAllNokosapi() {
        const rows: any[] = []
        let page = 0, hasMore = true
        while (hasMore) {
          const { data, error } = await supabase
            .from('nokosapi_catalog')
            .select('product, server, stock, price_idr')
            .eq('country', country)
            .eq('is_active', true)
            .gt('stock', 0)
            .range(page * pageSize, (page + 1) * pageSize - 1)
          if (error || !data || data.length === 0) { hasMore = false; break }
          rows.push(...data)
          hasMore = data.length === pageSize
          page++
        }
        return rows
      }

      // Fetch both providers — use direct paginated queries (more reliable than RPC)
      // RPC has 1000-row default limit which can miss popular products
      const [fivesimRows, nokosapiRows] = await Promise.all([
        fetchAll5sim(q => q.neq('operator', 'any')),
        fetchAllNokosapi(),
      ])

      console.log(`[nokos-get-options] ${country}: 5SIM=${fivesimRows.length}, NOKOS=${nokosapiRows.length}`)

      // Build unified service map
      // key: product slug → { operators: [...] }
      const serviceMap: Record<string, Array<{
        name: string; stock: number; price_idr: number; rate: number | null; provider: string
      }>> = {}

      // Add 5SIM rows — operator name unchanged (virtualXX, etc.)
      for (const row of fivesimRows) {
        if (!serviceMap[row.product]) serviceMap[row.product] = []
        serviceMap[row.product].push({
          name: row.operator,
          stock: row.stock,
          price_idr: row.price_idr,
          rate: row.rate ?? null,
          provider: '5sim',
        })
      }

      // Add NOKOS rows — server column ('s2'/'s1') prefixed with "nokos:"
      for (const row of nokosapiRows) {
        if (!serviceMap[row.product]) serviceMap[row.product] = []
        const opName = `nokos:${row.server}` // e.g. "nokos:s2", "nokos:s1"
        serviceMap[row.product].push({
          name: opName,
          stock: row.stock,
          price_idr: row.price_idr,
          rate: null,
          provider: 'nokos',
        })
      }

      const POPULAR_SERVICES = ['whatsapp', 'telegram', 'google', 'facebook', 'instagram', 'twitter', 'tiktok', 'netflix', 'spotify', 'discord']
      const SERVICE_ICONS: Record<string, string> = {
        whatsapp: 'https://cdn-icons-png.flaticon.com/512/733/733585.png',
        telegram: 'https://cdn-icons-png.flaticon.com/512/2111/2111646.png',
        google: 'https://cdn-icons-png.flaticon.com/512/300/300221.png',
        facebook: 'https://cdn-icons-png.flaticon.com/512/733/733547.png',
        instagram: 'https://cdn-icons-png.flaticon.com/512/2111/2111463.png',
        twitter: 'https://cdn-icons-png.flaticon.com/512/733/733579.png',
        tiktok: 'https://cdn-icons-png.flaticon.com/512/3046/3046121.png',
        netflix: 'https://cdn-icons-png.flaticon.com/512/732/732228.png',
        spotify: 'https://cdn-icons-png.flaticon.com/512/2111/2111624.png',
        discord: 'https://cdn-icons-png.flaticon.com/512/2111/2111370.png',
        youtube: 'https://cdn-icons-png.flaticon.com/512/1384/1384060.png',
        apple: 'https://cdn-icons-png.flaticon.com/512/731/731985.png',
        microsoft: 'https://cdn-icons-png.flaticon.com/512/732/732221.png',
        amazon: 'https://cdn-icons-png.flaticon.com/512/733/733609.png',
        yahoo: 'https://cdn-icons-png.flaticon.com/512/732/732223.png',
        steam: 'https://cdn-icons-png.flaticon.com/512/220/220218.png',
        airbnb: 'https://cdn-icons-png.flaticon.com/512/2111/2111432.png',
        ebay: 'https://cdn-icons-png.flaticon.com/512/888/888848.png',
        snapchat: 'https://cdn-icons-png.flaticon.com/512/2111/2111803.png',
        linkedin: 'https://cdn-icons-png.flaticon.com/512/733/733561.png',
        line: 'https://cdn-icons-png.flaticon.com/512/2111/2111424.png',
        wechat: 'https://cdn-icons-png.flaticon.com/512/2111/2111426.png',
        shopee: 'https://cdn-icons-png.flaticon.com/512/6125/6125000.png',
        gojek: 'https://cdn-icons-png.flaticon.com/512/5969/5969327.png',
        grab: 'https://cdn-icons-png.flaticon.com/512/5969/5969327.png',
        uber: 'https://cdn-icons-png.flaticon.com/512/5969/5969327.png',
        dana: 'https://cdn-icons-png.flaticon.com/512/2433/2433108.png',
        ovo: 'https://cdn-icons-png.flaticon.com/512/2920/2920276.png',
        zalo: 'https://cdn-icons-png.flaticon.com/512/2111/2111429.png',
        baidu: 'https://cdn-icons-png.flaticon.com/512/3125/3125254.png',
        alibaba: 'https://cdn-icons-png.flaticon.com/512/4447/4447075.png',
        taobao: 'https://cdn-icons-png.flaticon.com/512/4447/4447014.png',
        epicgames: 'https://cdn-icons-png.flaticon.com/512/220/220218.png',
        blizzard: 'https://cdn-icons-png.flaticon.com/512/220/220218.png',
        binance: 'https://cdn-icons-png.flaticon.com/512/5129/5129945.png',
        bybit: 'https://cdn-icons-png.flaticon.com/512/5129/5129945.png',
        coinbase: 'https://cdn-icons-png.flaticon.com/512/5129/5129945.png',
        viber: 'https://cdn-icons-png.flaticon.com/512/2111/2111421.png',
        tinder: 'https://cdn-icons-png.flaticon.com/512/2111/2111392.png',
        nike: 'https://cdn-icons-png.flaticon.com/512/732/732208.png',
        foodpanda: 'https://cdn-icons-png.flaticon.com/512/6356/6356318.png',
      }
      const GENERIC_ICON = 'https://cdn-icons-png.flaticon.com/512/1828/1828817.png'

      result = Object.entries(serviceMap).map(([serviceName, operators]) => {
        if (operators.length === 0) return null
        const totalStock = operators.reduce((sum, op) => sum + op.stock, 0)
        const minPrice = Math.min(...operators.map(op => op.price_idr))
        const bestRate = Math.max(...operators.map(op => op.rate ?? 0))
        // Sort: cheapest first
        const sorted = [...operators].sort((a, b) => a.price_idr - b.price_idr)
        return {
          value: serviceName,
          label: getProductName(serviceName),
          icon: SERVICE_ICONS[serviceName] || GENERIC_ICON,
          operators: sorted.map(op => ({
            value: op.name,
            // User-friendly label
            name: op.name === 'nokos:s2' ? 'NOKOS Server Plus'
                : op.name === 'nokos:s1' ? 'NOKOS Server Express'
                : op.name,
            stock: op.stock,
            price_idr: op.price_idr,
            rate: op.rate,
            provider: op.provider,
          })),
          totalStock,
          minPrice,
          bestRate,
        }
      }).filter(Boolean).sort((a, b) => {
        const ai = POPULAR_SERVICES.indexOf(a.value)
        const bi = POPULAR_SERVICES.indexOf(b.value)
        if (ai !== -1 && bi !== -1) return ai - bi
        if (ai !== -1) return -1
        if (bi !== -1) return 1
        return b.totalStock - a.totalStock
      })

      console.log('[nokos-get-options] Services (merged):', result.length)

    } else if (mode === 'operators' && country) {
      // Use RPC get_nokos_operators_combined — efficient GROUP BY from both tables
      const { data: opRows, error: opErr } = await supabase
        .rpc('get_nokos_operators_combined', { p_country: country })

      if (opErr) {
        console.warn('[nokos-get-options] RPC fallback for operators:', opErr.message)
        // Fallback to direct queries
        const [fivesimRes, nokosapiRes] = await Promise.all([
          supabase.from('nokos_catalog').select('operator, stock').eq('country', country)
            .eq('is_active', true).gt('stock', 0).neq('operator', 'any'),
          supabase.from('nokosapi_catalog').select('server, stock').eq('country', country)
            .eq('is_active', true).gt('stock', 0),
        ])
        const opMap: Record<string, { totalStock: number; productCount: number; provider: string }> = {}
        for (const row of fivesimRes.data ?? []) {
          if (!opMap[row.operator]) opMap[row.operator] = { totalStock: 0, productCount: 0, provider: '5sim' }
          opMap[row.operator].totalStock += row.stock; opMap[row.operator].productCount++
        }
        for (const row of nokosapiRes.data ?? []) {
          const key = `nokos:${row.server}`
          if (!opMap[key]) opMap[key] = { totalStock: 0, productCount: 0, provider: 'nokos' }
          opMap[key].totalStock += row.stock; opMap[key].productCount++
        }
        result = Object.entries(opMap).map(([op, info]) => ({
          value: op,
          label: op === 'nokos:s2' ? 'NOKOS Server Plus' : op === 'nokos:s1' ? 'NOKOS Server Express' : op.charAt(0).toUpperCase() + op.slice(1),
          total_stock: info.totalStock, product_count: info.productCount, provider: info.provider,
        })).sort((a, b) => b.product_count - a.product_count)
      } else {
        result = (opRows || []).map((row: any) => ({
          value: row.operator_key,
          label: row.operator_key === 'nokos:s2' ? 'NOKOS Server Plus'
               : row.operator_key === 'nokos:s1' ? 'NOKOS Server Express'
               : row.operator_key.charAt(0).toUpperCase() + row.operator_key.slice(1),
          total_stock: Number(row.total_stock),
          product_count: Number(row.product_count),
          provider: row.provider,
        }))
      }

    } else if (mode === 'products' && country && operator) {
      // Route to correct table based on operator prefix
      const isNokos = operator.startsWith('nokos:')

      if (isNokos) {
        // NOKOS.ID — server is the part after "nokos:"
        const server = operator.replace('nokos:', '')
        const { data, error } = await supabase
          .from('nokosapi_catalog')
          .select('product, server, price_idr, stock')
          .eq('country', country)
          .eq('server', server)
          .eq('is_active', true)
          .gt('stock', 0)
          .order('price_idr', { ascending: true })

        if (error) throw error

        result = (data ?? []).map(row => ({
          value: row.product,
          label: getProductName(row.product),
          operator,
          price_idr: row.price_idr,
          stock: row.stock,
          rate: null,
          provider: 'nokos',
        }))
      } else {
        // 5SIM — original behavior
        const { data, error } = await supabase
          .from('nokos_catalog')
          .select('product, operator, price_idr, stock, rate')
          .eq('country', country)
          .eq('operator', operator)
          .eq('is_active', true)
          .gt('stock', 0)
          .order('price_idr', { ascending: true })

        if (error) throw error

        result = (data ?? []).map(row => ({
          value: row.product,
          label: getProductName(row.product),
          operator: row.operator,
          price_idr: row.price_idr,
          stock: row.stock,
          rate: row.rate,
          provider: '5sim',
        }))
      }

    } else if (mode === 'search' && q && q.length >= 2) {
      // Search across both providers
      const [fivesimRes, nokosapiRes] = await Promise.all([
        supabase
          .from('nokos_catalog')
          .select('product, country, operator, price_idr, stock')
          .ilike('product', `%${q}%`)
          .eq('is_active', true)
          .gt('stock', 0)
          .neq('operator', 'any')
          .order('price_idr', { ascending: true })
          .limit(100),
        supabase
          .from('nokosapi_catalog')
          .select('product, country, server, price_idr, stock')
          .ilike('product', `%${q}%`)
          .eq('is_active', true)
          .gt('stock', 0)
          .order('price_idr', { ascending: true })
          .limit(100),
      ])

      const productMap: Record<string, any> = {}

      // 5SIM results
      for (const row of fivesimRes.value?.data ?? []) {
        if (!productMap[row.product]) {
          productMap[row.product] = {
            value: row.product,
            label: getProductName(row.product),
            min_price_idr: row.price_idr,
            total_stock: 0,
            countries: [],
          }
        }
        const p = productMap[row.product]
        p.total_stock += row.stock
        if (row.price_idr < p.min_price_idr) p.min_price_idr = row.price_idr
        p.countries.push({
          country: row.country,
          ...getCountryInfo(row.country),
          operator: row.operator,
          price_idr: row.price_idr,
          stock: row.stock,
          provider: '5sim',
        })
      }

      // NOKOS.ID results
      for (const row of nokosapiRes.value?.data ?? []) {
        if (!productMap[row.product]) {
          productMap[row.product] = {
            value: row.product,
            label: getProductName(row.product),
            min_price_idr: row.price_idr,
            total_stock: 0,
            countries: [],
          }
        }
        const p = productMap[row.product]
        p.total_stock += row.stock
        if (row.price_idr < p.min_price_idr) p.min_price_idr = row.price_idr
        p.countries.push({
          country: row.country,
          ...getCountryInfo(row.country),
          operator: `nokos:${row.server}`,
          price_idr: row.price_idr,
          stock: row.stock,
          provider: 'nokos',
        })
      }

      result = Object.values(productMap).slice(0, 20)
    }

    console.log('[nokos-get-options] Returning:', result?.length ?? 0, 'items for mode:', mode)

    // ─── Write to cache ─────────────────────────────────────────────
    if (cacheKey && result) {
      const ttl = mode === 'countries' ? TTL.COUNTRIES
        : mode === 'apps' ? TTL.COUNTRIES           // apps list — rarely changes
        : mode === 'countries-for-app' ? TTL.COUNTRIES
        : mode === 'services' ? TTL.SERVICES
        : mode === 'operators' ? TTL.OPERATORS
        : mode === 'products' ? TTL.PRODUCTS
        : TTL.SEARCH
      // Fire and forget - don't block response
      cacheSet(cacheKey, result, ttl)
    }

    return new Response(
      JSON.stringify({ data: result }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-Cache': 'MISS' } }
    )
  } catch (err) {
    console.error('[nokos-get-options] Error:', err)
    return new Response(
      JSON.stringify({ error: err.message, stack: err.stack }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
