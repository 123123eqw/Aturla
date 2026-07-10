// Patch nokos-api.ts to bypass CORS-prone Edge Function for read-only endpoints.
import { readFileSync, writeFileSync } from 'node:fs'
const path = 'src/features/nokos/lib/nokos-api.ts'
let src = readFileSync(path, 'utf8')

const NEW_HELPERS = `
// ─── Direct REST helpers (bypass CORS-prone Edge Function) ────────────────────

/**
 * Direct REST query for countries that have a specific app — replaces
 * invokeFunction('nokos-get-options', { mode: 'countries-for-app' }).
 */
async function getCountriesForAppViaRest(app) {
  const { COUNTRY_MAP, getCodeForCountry } = await import('@/utils/nokosCountryMap')
  const PAGE = 1000
  const seen = new Set()

  for (const tableName of ['nokos_catalog', 'nokosapi_catalog']) {
    let page = 0
    while (page < 50) {
      const { data, error } = await supabase
        .from(tableName)
        .select('country')
        .eq('product', app)
        .eq('is_active', true)
        .gt('stock', 0)
        .range(page * PAGE, (page + 1) * PAGE - 1)
      if (error) throw error
      if (!data || data.length === 0) break
      for (const r of data) if (r.country) seen.add(r.country)
      if (data.length < PAGE) break
      page++
    }
  }

  return Array.from(seen).map((country) => {
    const info = COUNTRY_MAP[country]
    const code = getCodeForCountry(country)
    const display = (info && info.display) || (country.charAt(0).toUpperCase() + country.slice(1))
    const flag = (info && info.flag) || ('https://flagcdn.com/w40/' + code + '.png')
    return {
      value: country,
      display,
      flag,
      code,
      priority: (info && info.priority) || 999,
      product_count: 0,
    }
  }).sort((a, b) => a.priority - b.priority)
}

/**
 * Direct REST query for services of a country — merges 5SIM (operator col) +
 * NOKOS.ID (no operator col; uses server column). Returns array of services,
 * each with their operators nested.
 */
async function getServicesViaRest(country) {
  const PAGE = 1000
  const serviceMap = new Map()

  function ensureService(slug) {
    if (!serviceMap.has(slug)) {
      serviceMap.set(slug, {
        label: getProductName(slug),
        icon: getProductIcon(slug),
        operators: new Map(),
        totalStock: 0,
      })
    }
    return serviceMap.get(slug)
  }

  // 5SIM table — has operator column
  {
    let page = 0
    while (page < 50) {
      const { data, error } = await supabase
        .from('nokos_catalog')
        .select('product, operator, stock, price_idr')
        .eq('country', country)
        .eq('is_active', true)
        .gt('stock', 0)
        .range(page * PAGE, (page + 1) * PAGE - 1)
      if (error) throw error
      if (!data || data.length === 0) break
      for (const r of data) {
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
      if (data.length < PAGE) break
      page++
    }
  }

  // NOKOS.ID table — server column exposes 's1'/'s2' as provider servers
  {
    let page = 0
    while (page < 50) {
      const { data, error } = await supabase
        .from('nokosapi_catalog')
        .select('product, stock, price_idr, server')
        .eq('country', country)
        .eq('is_active', true)
        .gt('stock', 0)
        .range(page * PAGE, (page + 1) * PAGE - 1)
      if (error) throw error
      if (!data || data.length === 0) break
      for (const r of data) {
        if (!r.product) continue
        const svc = ensureService(r.product)
        const opKey = r.server ? ('nokos:' + r.server) : 'any'
        const existing = svc.operators.get(opKey)
        if (existing) {
          existing.stock += r.stock
          if (r.price_idr < existing.price_idr) existing.price_idr = r.price_idr
        } else {
          svc.operators.set(opKey, { value: opKey, price_idr: r.price_idr, stock: r.stock, provider: 'nokosapi' })
        }
        svc.totalStock += r.stock
      }
      if (data.length < PAGE) break
      page++
    }
  }

  return Array.from(serviceMap.entries())
    .filter(([slug]) => !!slug)
    .map(([slug, info]) => ({
      value: slug,
      label: info.label,
      icon: info.icon,
      totalStock: info.totalStock,
      operators: Array.from(info.operators.values())
        .sort((a, b) => a.price_idr - b.price_idr),
    }))
    .sort((a, b) => a.label.localeCompare(b.label))
}
`

// Find insertion point: just after the closing `}` of getAppsViaRpc and before `export const nokosApi`
const markerIdx = src.indexOf('\nexport const nokosApi = {')
if (markerIdx === -1) throw new Error('Could not find nokosApi export marker')
// Insert NEW_HELPERS just before this marker
src = src.slice(0, markerIdx) + NEW_HELPERS + src.slice(markerIdx)

// Replace the 3 invokeFunction calls with our REST fallbacks
const replacements = [
  {
    from: `  /** Countries that have a specific app — filters country dropdown after app is picked */
  getCountriesForApp: (app: string): Promise<CountryOption[]> =>
    invokeFunction('nokos-get-options', { mode: 'countries-for-app', app })
      .then(r => r.data),`,
    to: `  /**
   * Countries that have a specific app — filters country dropdown after app is picked.
   * Bypasses the nokos-get-options Edge Function (CORS-unsafe in dev) by reading
   * the same tables directly via REST.
   */
  getCountriesForApp: (app: string): Promise<CountryOption[]> =>
    getCountriesForAppViaRest(app),`,
  },
  {
    from: `  getServices: (country: string): Promise<Array<{ value: string; label: string; icon: string; operators: any[]; totalStock: number }>> =>
    invokeFunction('nokos-get-options', { mode: 'services', country })
      .then(r => r.data),`,
    to: `  /**
   * Services + operators for a country — bypasses the CORS-prone Edge Function
   * by reading nokos_catalog (5SIM) + nokosapi_catalog (NOKOS.ID) directly.
   */
  getServices: (country: string): Promise<Array<{ value: string; label: string; icon: string; operators: any[]; totalStock: number }>> =>
    getServicesViaRest(country),`,
  },
]

let patched = 0
for (const r of replacements) {
  if (src.includes(r.from)) {
    src = src.replace(r.from, r.to)
    patched++
  } else {
    console.log('!! Could not find replacement target:')
    console.log(r.from.slice(0, 100))
  }
}
if (patched !== replacements.length) {
  throw new Error('Only patched ' + patched + '/' + replacements.length + ' replacements')
}

writeFileSync(path, src)
console.log('OK: nokos-api.ts updated. New length: ' + src.length + '. Patched ' + patched + ' methods.')
