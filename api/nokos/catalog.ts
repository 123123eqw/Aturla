export const config = {
  runtime: 'nodejs',
}

/**
 * /api/nokos/catalog
 *
 * Server-side proxy untuk data nokos_catalog (5SIM) dan nokosapi_catalog (NOKOS.ID).
 * Menggantikan direct Supabase calls dari browser yang menyebabkan:
 *  - CORS errors (Supabase REST tidak izinkan request dari domain lain tanpa anon key)
 *  - 503 jika Supabase project paused
 *
 * ─── Query params ────────────────────────────────────────────────────────────
 *  ?mode=apps           — distinct app list (product column) dari kedua tabel
 *  ?mode=countries      — distinct country list dari kedua tabel
 *  ?mode=apps_for_country&country=indonesia — apps tersedia untuk satu negara
 *  ?mode=countries_for_app&product=whatsapp — negara tersedia untuk satu app
 *  ?mode=services&country=indonesia         — services+operators untuk country
 *  ?mode=operators&country=indonesia        — operator list untuk country
 *  ?mode=products&country=x&operator=y     — produk untuk country+operator
 *  ?mode=catalog_full   — full catalog rows untuk useNokosSearch prefix index
 */

import { supabase } from '../_lib/supabase.js'
import { redis, isRedisConfigured, TTL } from '../_lib/redis.js'

// Cache TTL per mode — selaras sync 2x sehari (TTL 11 jam = 39.600 detik)
const CACHE_TTL_MAP: Record<string, number> = {
  catalog_full: TTL.NOKOS_CATALOG_FULL,
  apps: TTL.NOKOS_APPS,
  countries: TTL.NOKOS_COUNTRIES,
  apps_for_country: TTL.NOKOS_APPS_FOR_COUNTRY,
  countries_for_app: TTL.NOKOS_COUNTRIES_FOR_APP,
  services: TTL.NOKOS_SERVICES,
  operators: TTL.NOKOS_OPERATORS,
  products: TTL.NOKOS_PRODUCTS,
}

// ─── Type Definitions ─────────────────────────────────────────────────────────
type CatalogRow = {
  product: string
  country: string
  stock: number
  price_idr: number
}

// ─── Cache Helpers ────────────────────────────────────────────────────────────
function cacheKey(mode: string, params: Record<string, string> = {}): string {
  const suffix = Object.entries(params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('&')
  return `zuxop:nokos:${mode}${suffix ? ':' + suffix : ''}`
}

async function getFromCache(key: string): Promise<any | null> {
  if (!isRedisConfigured) return null
  try {
    const cached = await Promise.race([
      redis.get(key),
      new Promise<null>(r => setTimeout(() => r(null), 1500)),
    ])
    return cached || null
  } catch {
    return null
  }
}

async function setCache(key: string, value: any, ttl: number): Promise<void> {
  if (!isRedisConfigured) return
  Promise.race([
    redis.set(key, value, { ex: ttl }),
    new Promise(r => setTimeout(r, 1500)),
  ]).catch(() => { })
}

// ─── Data Fetch Functions ─────────────────────────────────────────────────────

/** Distinct values of a column across both catalog tables — paginated to get all rows */
async function fetchDistinct(column: 'product' | 'country'): Promise<string[]> {
  const seen = new Set<string>()
  for (const table of ['nokos_catalog', 'nokosapi_catalog'] as const) {
    let page = 0
    const pageSize = 1000
    let hasMore = true
    while (hasMore) {
      const { data, error } = await supabase
        .from(table)
        .select(column)
        .eq('is_active', true)
        .gt('stock', 0)
        .range(page * pageSize, (page + 1) * pageSize - 1)
      if (error) {
        console.error(`[nokos/catalog] fetchDistinct(${column}) error on ${table}:`, error.message, 'code:', error.code)
        break
      }
      if (!data || data.length === 0) {
        hasMore = false
      } else {
        for (const row of data as any[]) {
          if (row[column]) seen.add(row[column] as string)
        }
        hasMore = data.length === pageSize
        page++
      }
      if (page > 20) break // safety: max 20k rows
    }
  }
  return Array.from(seen).sort()
}

/** Distinct apps for a given country */
async function fetchAppsForCountry(country: string): Promise<string[]> {
  const seen = new Set<string>()
  for (const table of ['nokos_catalog', 'nokosapi_catalog'] as const) {
    const { data, error } = await supabase
      .from(table)
      .select('product')
      .eq('country', country)
      .eq('is_active', true)
      .gt('stock', 0)
      .limit(5000)
    if (!error && data) {
      for (const row of data as any[]) {
        if (row.product) seen.add(row.product as string)
      }
    }
  }
  return Array.from(seen).sort()
}

/** Distinct countries for a given app */
async function fetchCountriesForApp(product: string): Promise<string[]> {
  const seen = new Set<string>()
  for (const table of ['nokos_catalog', 'nokosapi_catalog'] as const) {
    const { data, error } = await supabase
      .from(table)
      .select('country')
      .eq('product', product)
      .eq('is_active', true)
      .gt('stock', 0)
      .limit(5000)
    if (!error && data) {
      for (const row of data as any[]) {
        if (row.country) seen.add(row.country as string)
      }
    }
  }
  return Array.from(seen).sort()
}

/**
 * Services + operators for a country.
 * Merges 5SIM (nokos_catalog, has `operator` col) and
 * NOKOS.ID (nokosapi_catalog, has `server` col).
 */
async function fetchServices(country: string, product?: string): Promise<any[]> {
  const serviceMap = new Map<string, {
    totalStock: number
    operators: Map<string, { value: string; price_idr: number; stock: number; provider: string }>
  }>()

  function ensureService(slug: string) {
    if (!serviceMap.has(slug)) {
      serviceMap.set(slug, { totalStock: 0, operators: new Map() })
    }
    return serviceMap.get(slug)!
  }

  // 5SIM
  let q5sim = supabase
    .from('nokos_catalog')
    .select('product, operator, stock, price_idr')
    .eq('country', country)
    .eq('is_active', true)
    .gt('stock', 0)
  if (product) q5sim = q5sim.eq('product', product)
  const { data: data5sim } = await q5sim.limit(product ? 100 : 5000)

  if (data5sim) {
    for (const r of data5sim as any[]) {
      if (!r.product) continue
      const svc = ensureService(r.product)
      const opKey = r.operator || 'any'
      const existing = svc.operators.get(opKey)
      if (existing) {
        existing.stock += r.stock
        if (r.price_idr < existing.price_idr) existing.price_idr = r.price_idr
      } else {
        svc.operators.set(opKey, { value: opKey, price_idr: r.price_idr, stock: r.stock, provider: '5sim' })
      }
      svc.totalStock += r.stock
    }
  }

  // NOKOS.ID
  let qNokos = supabase
    .from('nokosapi_catalog')
    .select('product, stock, price_idr, server')
    .eq('country', country)
    .eq('is_active', true)
    .gt('stock', 0)
  if (product) qNokos = qNokos.eq('product', product)
  const { data: dataNokos } = await qNokos.limit(product ? 100 : 5000)

  if (dataNokos) {
    for (const r of dataNokos as any[]) {
      if (!r.product) continue
      const svc = ensureService(r.product)
      const opKey = r.server ? ('nokos:' + r.server) : 'nokos:s2'
      const existing = svc.operators.get(opKey)
      if (existing) {
        existing.stock += r.stock
        if (r.price_idr < existing.price_idr) existing.price_idr = r.price_idr
      } else {
        svc.operators.set(opKey, { value: opKey, price_idr: r.price_idr, stock: r.stock, provider: 'nokosapi' })
      }
      svc.totalStock += r.stock
    }
  }

  return Array.from(serviceMap.entries())
    .filter(([slug]) => !!slug)
    .map(([slug, info]) => ({
      value: slug,
      totalStock: info.totalStock,
      operators: Array.from(info.operators.values())
        .sort((a, b) => a.price_idr - b.price_idr),
    }))
    .sort((a, b) => a.value.localeCompare(b.value))
}

/**
 * Operator list for a country (merged from both tables).
 */
async function fetchOperators(country: string): Promise<any[]> {
  const operatorMap = new Map<string, { stock: number; productCount: number; provider: string }>()

  // 5SIM
  const { data: data5sim } = await supabase
    .from('nokos_catalog')
    .select('operator, stock, product')
    .eq('country', country)
    .eq('is_active', true)
    .gt('stock', 0)
    .limit(5000)

  if (data5sim) {
    for (const r of data5sim as any[]) {
      const key = r.operator || 'any'
      const existing = operatorMap.get(key)
      if (existing) {
        existing.stock += r.stock || 0
        existing.productCount++
      } else {
        operatorMap.set(key, { stock: r.stock || 0, productCount: 1, provider: '5sim' })
      }
    }
  }

  // NOKOS.ID
  const { data: dataNokos } = await supabase
    .from('nokosapi_catalog')
    .select('server, stock, product')
    .eq('country', country)
    .eq('is_active', true)
    .gt('stock', 0)
    .limit(5000)

  if (dataNokos) {
    for (const r of dataNokos as any[]) {
      const key = 'nokos:' + (r.server || 's2')
      const existing = operatorMap.get(key)
      if (existing) {
        existing.stock += r.stock || 0
        existing.productCount++
      } else {
        operatorMap.set(key, { stock: r.stock || 0, productCount: 1, provider: 'nokosapi' })
      }
    }
  }

  return Array.from(operatorMap.entries())
    .map(([value, info]) => ({
      value,
      totalStock: info.stock,
      productCount: info.productCount,
      provider: info.provider,
    }))
    .sort((a, b) => b.totalStock - a.totalStock)
}

/**
 * Products for a country + operator/server.
 * operator prefix "nokos:" → nokosapi_catalog (server col)
 * everything else           → nokos_catalog (operator col)
 */
async function fetchProducts(country: string, operator: string): Promise<any[]> {
  const rows: any[] = []

  if (operator.startsWith('nokos:')) {
    const server = operator.replace('nokos:', '')
    const { data, error } = await supabase
      .from('nokosapi_catalog')
      .select('product, price_idr, stock')
      .eq('country', country)
      .eq('server', server)
      .eq('is_active', true)
      .gt('stock', 0)
      .limit(5000)

    if (!error && data) {
      for (const r of data as any[]) {
        rows.push({ value: r.product, price_idr: r.price_idr, stock: r.stock })
      }
    }
  } else {
    const { data, error } = await supabase
      .from('nokos_catalog')
      .select('product, price_idr, stock')
      .eq('country', country)
      .eq('operator', operator)
      .eq('is_active', true)
      .gt('stock', 0)
      .limit(5000)

    if (!error && data) {
      for (const r of data as any[]) {
        rows.push({ value: r.product, price_idr: r.price_idr, stock: r.stock })
      }
    }
  }

  return rows.sort((a, b) => a.price_idr - b.price_idr)
}

/**
 * Full catalog (product+country+stock+price_idr) from both tables — paginated.
 * Used by useNokosSearch to build prefix index.
 */
async function fetchFullCatalog(): Promise<CatalogRow[]> {
  const rows: CatalogRow[] = []
  for (const table of ['nokos_catalog', 'nokosapi_catalog'] as const) {
    let page = 0
    const pageSize = 1000
    let hasMore = true
    while (hasMore) {
      const { data, error } = await supabase
        .from(table)
        .select('product, country, stock, price_idr')
        .eq('is_active', true)
        .gt('stock', 0)
        .range(page * pageSize, (page + 1) * pageSize - 1)
      if (error) {
        console.error(`[nokos/catalog] fetchFullCatalog error on ${table}:`, error.message)
        break
      }
      if (!data || data.length === 0) {
        hasMore = false
      } else {
        for (const r of data as any[]) {
          rows.push({
            product: r.product || '',
            country: r.country || '',
            stock: Number(r.stock) || 0,
            price_idr: Number(r.price_idr) || 0,
          })
        }
        hasMore = data.length === pageSize
        page++
      }
      if (page > 50) break // safety: max 50k rows
    }
  }
  return rows
}

// ─── Handler ─────────────────────────────────────────────────────────────────
// Vercel Node.js runtime passes IncomingMessage + ServerResponse, NOT Web Request
export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  const host = req.headers?.host || 'zuxop.com'
  const url = new URL(req.url || '/', `https://${host}`)
  const mode = url.searchParams.get('mode') || 'apps'
  const country = url.searchParams.get('country') || ''
  const product = url.searchParams.get('product') || ''
  const operator = url.searchParams.get('operator') || ''

  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120')
  res.setHeader('Access-Control-Allow-Origin', '*')

  const send = (data: any, status = 200) => {
    res.status(status).json(data)
  }

  // Supabase config check
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const hasSupabase = !!(supabaseUrl && supabaseKey)

  if (!hasSupabase) {
    const missing = []
    if (!supabaseUrl) missing.push('VITE_SUPABASE_URL (or SUPABASE_URL)')
    if (!supabaseKey) missing.push('SUPABASE_SERVICE_ROLE_KEY')
    console.error('[nokos/catalog] Supabase not configured. Missing:', missing.join(', '))
    send({ data: [], error: 'supabase-not-configured', missing }, 503)
    return
  }

  // Build cache key for this request
  const paramMap: Record<string, string> = {}
  if (country) paramMap.country = country
  if (product) paramMap.product = product
  if (operator) paramMap.operator = operator
  const ck = cacheKey(mode, paramMap)

  // Try cache first
  const cached = await getFromCache(ck)
  if (cached) {
    res.setHeader('X-Cache', 'HIT')
    send({ data: cached })
    return
  }

  try {
    let data: any = null

    switch (mode) {
      case 'apps':
        data = await fetchDistinct('product')
        break
      case 'countries':
        data = await fetchDistinct('country')
        break
      case 'apps_for_country':
        if (!country) { send({ error: 'country param required' }, 400); return }
        data = await fetchAppsForCountry(country)
        break
      case 'countries_for_app':
        if (!product) { send({ error: 'product param required' }, 400); return }
        data = await fetchCountriesForApp(product)
        break
      case 'services':
        if (!country) { send({ error: 'country param required' }, 400); return }
        data = await fetchServices(country, product || undefined)
        break
      case 'operators':
        if (!country) { send({ error: 'country param required' }, 400); return }
        data = await fetchOperators(country)
        break
      case 'products':
        if (!country || !operator) { send({ error: 'country and operator params required' }, 400); return }
        data = await fetchProducts(country, operator)
        break
      case 'catalog_full':
        data = await fetchFullCatalog()
        break
      default:
        send({ error: `Unknown mode: ${mode}` }, 400)
        return
    }

    await setCache(ck, data, CACHE_TTL_MAP[mode] ?? TTL.NOKOS_PRODUCTS)
    res.setHeader('X-Cache', 'MISS')
    send({ data })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal error'
    console.error('[nokos/catalog] Error mode:', mode, '—', message)
    // Always return empty array — never crash frontend
    send({ data: [] })
  }
}

