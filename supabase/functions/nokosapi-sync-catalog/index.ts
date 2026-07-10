// @ts-nocheck
// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

/**
 * NOKOSAPI Catalog Sync — nokos.co.id (ALL countries + apps)
 * Standalone version — no _shared imports needed for dashboard deploy
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// ─── Inline CORS ──────────────────────────────────────────────────────────
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// ─── Inline Admin Client ──────────────────────────────────────────────────
function getAdminClient() {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } }
  )
}

// ─── Config ───────────────────────────────────────────────────────────────
const NOKOS_BASE = 'https://nokos.co.id/api/'
// Use env var first, fall back to hardcoded key (same as _shared/nokosapi.ts)
const NOKOS_KEY = Deno.env.get('NOKOS_API_KEY') || '1aa95323bc50ebb0cf18ba86c0e1cecba20a4abb13cc387f341a03ec01cefdaf'
const UPSERT_BATCH = 500      // rows per DB upsert
const MIN_SELLING = 2_000    // absolute minimum selling price (IDR)
// IDR_RATE: pakai 18.000 per $1 sebagai buffer proteksi saat dolar naik
// Jika kurs nyata 16.200, harga jual kita lebih tinggi = aman dari rugi
const IDR_RATE = 18_000   // 1 USD = 18,000 IDR (buffer proteksi kurs)

// ─── Price calculation ────────────────────────────────────────────────────
// NOKOS API returns cost in USD (float, e.g. 0.75).
// Convert USD → IDR then apply tiered markup.
// SAFETY: SELALU jual di atas modal + minimum profit Rp 5.000
function applyMarkup(costUSD: number): number {
  if (!costUSD || costUSD <= 0) return MIN_SELLING

  const costIDR = costUSD * IDR_RATE

  let markup: number
  if (costIDR < 1_500) markup = 2.50   // sangat murah — markup besar cover fixed cost
  else if (costIDR < 3_000) markup = 2.00
  else if (costIDR < 5_000) markup = 1.80
  else if (costIDR < 10_000) markup = 1.60
  else if (costIDR < 20_000) markup = 1.50
  else if (costIDR < 50_000) markup = 1.40
  else markup = 1.30

  const afterMarkup = Math.ceil((costIDR * markup) / 500) * 500
  // Minimum profit: Rp 5.000 — proteksi fluktuasi kurs dan biaya operasional
  const withMinProfit = Math.ceil((costIDR + 5_000) / 500) * 500

  const finalPrice = Math.max(afterMarkup, withMinProfit, MIN_SELLING)

  // SAFETY GUARD: harga jual HARUS minimal 30% di atas modal
  // Ini mencegah skenario seperti WhatsApp Malaysia: modal 24.000 tapi jual 14.000
  const minSafePrice = Math.ceil((costIDR * 1.30) / 500) * 500
  if (finalPrice < minSafePrice) {
    console.warn(`[nokosapi-sync] PRICE GUARD: cost=${costIDR} finalPrice=${finalPrice} < minSafe=${minSafePrice} — force to ${minSafePrice}`)
    return minSafePrice
  }

  return finalPrice
}

// ─── NOKOS API helper ─────────────────────────────────────────────────────
async function nokosGet(action: string, params: Record<string, string | number> = {}): Promise<any> {
  const url = new URL(NOKOS_BASE)
  url.searchParams.set('action', action)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v))
  const res = await fetch(url.toString(), {
    headers: { 'X-API-Key': NOKOS_KEY, 'Accept': 'application/json' },
  })
  if (!res.ok) throw new Error(`NOKOS ${action} HTTP ${res.status}: ${await res.text()}`)
  const json = await res.json()
  // API returns { success: true, data: ... } OR { success: true, countries/services/prices: ... }
  return json
}

// ─── Country name → slug ──────────────────────────────────────────────────
const NAME_TO_SLUG: Record<string, string> = {
  'Indonesia': 'indonesia', 'USA': 'usa', 'UK': 'uk', 'Ukraine': 'ukraine',
  'Kazakhstan': 'kazakhstan', 'China': 'china', 'Philippines': 'philippines',
  'Myanmar': 'myanmar', 'Malaysia': 'malaysia', 'Vietnam': 'vietnam',
  'Kyrgyzstan': 'kyrgyzstan', 'Israel': 'israel', 'Hong Kong': 'hongkong',
  'Cambodia': 'cambodia', 'Laos': 'laos', 'Austria': 'austria', 'Panama': 'panama',
  'Brazil': 'brazil', 'Germany': 'germany', 'Morocco': 'morocco', 'Ireland': 'ireland',
  'Thailand': 'thailand', 'Netherlands': 'netherlands', 'Latvia': 'latvia',
  'Pakistan': 'pakistan', 'Belarus': 'belarus', 'Azerbaijan': 'azerbaijan',
  'Korea': 'korea', 'South Korea': 'korea', 'Sweden': 'sweden', 'Czech': 'czech',
  'Czech Republic': 'czech', 'Tunisia': 'tunisia', 'Poland': 'poland',
  'Bangladesh': 'bangladesh', 'Senegal': 'senegal', 'Turkey': 'turkey',
  'Finland': 'finland', 'New Zealand': 'newzealand', 'France': 'france',
  'Togo': 'togo', 'Chad': 'chad', 'Iceland': 'iceland', 'Albania': 'albania',
  'Moldova': 'moldova', 'Palestine': 'palestine', 'Hungary': 'hungary',
  'Mali': 'mali', 'Paraguay': 'paraguay', 'Honduras': 'honduras',
  'Nicaragua': 'nicaragua', 'Guatemala': 'guatemala', 'UAE': 'uae',
  'Bolivia': 'bolivia', 'Algeria': 'algeria', 'Portugal': 'portugal',
  'Japan': 'japan', 'Rwanda': 'rwanda', 'Italy': 'italy', 'Nigeria': 'nigeria',
  'Saudi Arabia': 'saudiarabia', 'Mexico': 'mexico', 'Venezuela': 'venezuela',
  'Ghana': 'ghana', 'Romania': 'romania', 'Cameroon': 'cameroon', 'Spain': 'spain',
  'Guinea': 'guinea', 'Liberia': 'liberia', 'Uganda': 'uganda',
  'Mauritania': 'mauritania', 'Sudan': 'sudan', 'Nepal': 'nepal',
  'Tajikistan': 'tajikistan', 'Zimbabwe': 'zimbabwe', 'Chile': 'chile',
  'Congo': 'congo', 'Greece': 'greece', 'Uruguay': 'uruguay', 'Iraq': 'iraq',
  'Mauritius': 'mauritius', 'Armenia': 'armenia', 'Malawi': 'malawi',
  'Bulgaria': 'bulgaria', 'Zambia': 'zambia', 'Estonia': 'estonia', 'Oman': 'oman',
  'Dominican Republic': 'dominican', 'Cuba': 'cuba', 'South Africa': 'southafrica',
  'Kenya': 'kenya', 'Ecuador': 'ecuador', 'Australia': 'australia', 'Taiwan': 'taiwan',
  'Macedonia': 'macedonia', 'North Macedonia': 'northmacedonia',
  'Singapore': 'singapore', 'Brunei': 'brunei', 'Mozambique': 'mozambique',
  'Somalia': 'somalia', 'Peru': 'peru', 'Mongolia': 'mongolia', 'Jordan': 'jordan',
  'Colombia': 'colombia', 'Gabon': 'gabon', 'Switzerland': 'switzerland',
  'Bhutan': 'bhutan', 'Norway': 'norway', 'Kuwait': 'kuwait', 'Qatar': 'qatar',
  'Canada': 'canada', 'Argentina': 'argentina', 'India': 'india', 'Denmark': 'denmark',
  'Sri Lanka': 'srilanka', 'El Salvador': 'elsalvador', 'Salvador': 'elsalvador',
  'Costa Rica': 'costarica', 'Serbia': 'serbia', 'Croatia': 'croatia',
  'Lithuania': 'lithuania', 'Georgia': 'georgia', 'Uzbekistan': 'uzbekistan',
  'Afghanistan': 'afghanistan', 'Haiti': 'haiti', 'Jamaica': 'jamaica',
  'Suriname': 'suriname', 'Guyana': 'guyana', 'Belize': 'belize',
  'Bahamas': 'bahamas', 'Aruba': 'aruba', 'Seychelles': 'seychelles',
  'Comoros': 'comoros', 'Djibouti': 'djibouti', 'Guadeloupe': 'guadeloupe',
  'Montenegro': 'montenegro', 'Samoa': 'samoa', 'Solomon Islands': 'solomonislands',
  'Ethiopia': 'ethiopia', 'Madagascar': 'madagascar', 'Botswana': 'botswana',
  'Angola': 'angola', 'Benin': 'benin', 'Burkina Faso': 'burkinafaso',
  'Cape Verde': 'capeverde', 'Ivory Coast': 'ivorycoast', 'Eritrea': 'eritrea',
  'Gambia': 'gambia', 'Lesotho': 'lesotho', 'Libya': 'libya', 'Namibia': 'namibia',
  'Niger': 'niger', 'Sierra Leone': 'sierraleone', 'Swaziland': 'swaziland',
  'Turkmenistan': 'turkmenistan', 'Tanzania': 'tanzania', 'Macau': 'macao',
  'Egypt': 'egypt', 'Macau': 'macao', 'Yemen': 'yemen', 'Togo': 'togo',
  'Kenya': 'kenya', 'Sudan': 'sudan', 'Uganda': 'uganda', 'Zimbabwe': 'zimbabwe',
  'Iraq': 'iraq', 'Iran': 'iran', 'Cyprus': 'cyprus', 'Belgium': 'belgium',
  'Papua': 'papua', 'Papua New Guinea': 'png', 'New Caledonia': 'newcaledonia',
  'Puerto Rico': 'puertorico', 'Timor-Leste': 'timorleste', 'Bosnia': 'bosnia',
  'Syria': 'syria', 'Trinidad and Tobago': 'trinidadtobago',
  'Barbados': 'barbados', 'Burundi': 'burundi', 'Dominica': 'dominica',
  'Grenada': 'grenada', 'Guinea-Bissau': 'guineabissau',
  'Saint Kitts and Nevis': 'saintkitts', 'Lesotho': 'lesotho',
  'Rwanda': 'rwanda', 'Slovakia': 'slovakia', 'Monaco': 'monaco',
  'Bahrain': 'bahrain', 'Reunion': 'reunion', 'Maldives': 'maldives',
  'French Guiana': 'frenchguiana', 'Saint Lucia': 'saintlucia',
  'Luxembourg': 'luxembourg', 'Saint Vincent and the Grenadines': 'saintvincent',
  'Equatorial Guinea': 'equatorialguinea', 'Antigua and Barbuda': 'antigua',
  'Cayman Islands': 'caymanislands', 'Montenegro': 'montenegro',
  'South Sudan': 'southsudan', 'Sao Tome and Principe': 'saotome',
  'Montserrat': 'montserrat', 'Anguilla': 'anguilla', 'North Korea': 'northkorea',
  'Western Sahara': 'westernsahara', 'Jersey': 'jersey', 'Bermuda': 'bermuda',
  'Tonga': 'tonga', 'Malta': 'malta', 'Liechtenstein': 'liechtenstein',
  'Gibraltar': 'gibraltar', 'Faroe Islands': 'faroeislands', 'Kosovo': 'kosovo',
  'Fiji': 'fiji', 'Central African Republic': 'car',
}

function nameToSlug(name: string): string {
  if (NAME_TO_SLUG[name]) return NAME_TO_SLUG[name]
  // fallback: lowercase, remove non-alpha
  return name.toLowerCase().replace(/\s+/g, '').replace(/[^a-z]/g, '')
}

// ─── Redis cache invalidation ─────────────────────────────────────────────
const REDIS_URL = Deno.env.get('UPSTASH_REDIS_REST_URL') || ''
const REDIS_TOKEN = Deno.env.get('UPSTASH_REDIS_REST_TOKEN') || ''

async function invalidateCache(): Promise<number> {
  if (!REDIS_URL || !REDIS_TOKEN) return 0
  try {
    const r = await fetch(`${REDIS_URL}/keys/nokosapi:*`, {
      headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
    })
    const { result: keys = [] } = await r.json()
    await Promise.all(keys.map((k: string) =>
      fetch(`${REDIS_URL}/del/${encodeURIComponent(k)}`, {
        headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
      })
    ))
    return keys.length
  } catch { return 0 }
}

// ─── Main ─────────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const t0 = Date.now()
  const respond = (d: any, s = 200) =>
    new Response(JSON.stringify(d), { status: s, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

  try {
    if (!NOKOS_KEY) return respond({ success: false, error: 'NOKOS_API_KEY not set' }, 500)
    const supabase = getAdminClient()
    console.log('[nokosapi-sync] ▶ Starting full sync (all countries)...')

    // ── Step 1: getCountries ─────────────────────────────────────────
    // Response: { success, countries: { [id]: "Name" } }
    let countryMap: Record<string, string> = {}   // id → name
    let countrySlugMap: Record<string, string> = {} // id → slug
    try {
      const res = await nokosGet('getCountries')
      countryMap = res.countries || res.data || {}
      const countryRows: any[] = []
      for (const [idStr, nameVal] of Object.entries(countryMap)) {
        const name = String(nameVal)
        const slug = nameToSlug(name)
        countrySlugMap[idStr] = slug
        countryRows.push({ country_id: parseInt(idStr, 10), name, slug, updated_at: new Date().toISOString() })
      }
      // Upsert countries
      for (let i = 0; i < countryRows.length; i += 200) {
        await supabase.from('nokosapi_countries')
          .upsert(countryRows.slice(i, i + 200), { onConflict: 'country_id' })
      }
      console.log(`[nokosapi-sync] Countries: ${countryRows.length}`)
    } catch (err) {
      console.error('[nokosapi-sync] getCountries failed:', err.message)
      return respond({ success: false, error: 'getCountries failed: ' + err.message }, 500)
    }

    // ── Step 2: getServices ──────────────────────────────────────────
    // Response: { success, services: { [code]: { code, name } } }
    const codeToSlug: Record<string, string> = {
      wa: 'whatsapp', tg: 'telegram', oi: 'tinder', go: 'google', fb: 'facebook',
      ig: 'instagram', tw: 'twitter', tt: 'tiktok', sc: 'snapchat', dc: 'discord',
      li: 'linkedin', am: 'amazon', nf: 'netflix', sp: 'spotify', ap: 'apple',
      ms: 'microsoft', bn: 'binance', bb: 'bybit', cb: 'coinbase', ln: 'line',
      vb: 'viber', wc: 'wechat', st: 'steam', ep: 'epicgames', sh: 'shopee',
      tp: 'tokopedia', lz: 'lazada', gr: 'grab', gj: 'gojek', ov: 'ovo', da: 'dana',
      yt: 'youtube', yh: 'yahoo', eb: 'ebay', ab: 'airbnb', ub: 'uber',
    }
    const codeToName: Record<string, string> = {}
    try {
      const res = await nokosGet('getServices')
      const svcObj = res.services || res.data || {}
      const svcRows: any[] = []
      for (const [code, info] of Object.entries(svcObj as Record<string, any>)) {
        const name = info?.name || String(info) || code
        codeToName[code] = name
        const slug = codeToSlug[code.toLowerCase()] || code.toLowerCase()
        svcRows.push({ code, name, slug, updated_at: new Date().toISOString() })
      }
      for (let i = 0; i < svcRows.length; i += 200) {
        await supabase.from('nokosapi_services')
          .upsert(svcRows.slice(i, i + 200), { onConflict: 'code' })
      }
      console.log(`[nokosapi-sync] Services: ${svcRows.length}`)
    } catch (err) {
      console.warn('[nokosapi-sync] getServices failed (non-fatal):', err.message)
    }

    // ── Step 3: getPrices per country × server ───────────────────────
    const countryIds = Object.keys(countryMap)
    const servers = ['s2', 's1'] as const
    const now = new Date().toISOString()
    const allRows: any[] = []
    const seen = new Set<string>()
    let skipped = 0
    let countriesOk = 0
    let countriesEmpty = 0

    console.log(`[nokosapi-sync] Fetching prices for ${countryIds.length} countries × 2 servers (parallel)...`)

    // Fetch all countries for one server in parallel batches of 20
    async function fetchServer(server: 's2' | 's1'): Promise<{ rows: any[], ok: number, empty: number, skip: number }> {
      const rows: any[] = []
      const seenLocal = new Set<string>()
      let ok = 0, empty = 0, skip = 0
      const CONCURRENCY = 20

      for (let i = 0; i < countryIds.length; i += CONCURRENCY) {
        const batch = countryIds.slice(i, i + CONCURRENCY)
        const results = await Promise.allSettled(
          batch.map(idStr => nokosGet('getPrices', { country: idStr, server }))
        )

        for (let j = 0; j < results.length; j++) {
          const idStr = batch[j]
          const result = results[j]
          if (result.status === 'rejected') { empty++; continue }

          const pricesObj = result.value?.prices
          // Handle both object and empty array responses
          if (!pricesObj || Array.isArray(pricesObj) || Object.keys(pricesObj).length === 0) {
            empty++; continue
          }

          let hadData = false
          for (const [, serviceMap] of Object.entries(pricesObj)) {
            if (!serviceMap || typeof serviceMap !== 'object') continue
            for (const [serviceCode, pd] of Object.entries(serviceMap as Record<string, any>)) {
              const cost = pd?.cost ?? 0
              const count = pd?.count ?? 0
              if (!count || count <= 0 || !cost || cost <= 0) { skip++; continue }

              const slug = countrySlugMap[idStr] || nameToSlug(countryMap[idStr] || idStr)
              const product = codeToSlug[serviceCode.toLowerCase()] || serviceCode.toLowerCase()
              const key = `${slug}|${product}|${server}`
              if (seenLocal.has(key)) continue
              seenLocal.add(key)
              hadData = true

              const costUSD = typeof cost === 'number' ? cost : parseFloat(String(cost)) || 0

              // Safeguard: cap prices at 2,000,000,000 (PostgreSQL integer max ~2.15B)
              // to prevent overflow until migration to BIGINT is applied
              const MAX_PRICE = 2_000_000_000
              const costIDR = Math.min(Math.round(costUSD * IDR_RATE), MAX_PRICE)
              const priceIDR = Math.min(applyMarkup(costUSD), MAX_PRICE)

              // Skip rows with unreasonable prices (likely bad data)
              if (priceIDR >= MAX_PRICE) { skip++; continue }

              rows.push({
                country: slug,
                country_id: parseInt(idStr, 10),
                product,
                service_code: serviceCode,
                server,
                cost_idr: costIDR,
                price_idr: priceIDR,
                stock: count,
                is_active: true,
                synced_at: now,
              })
            }
          }
          if (hadData) ok++; else empty++
        }
        console.log(`[nokosapi-sync] ${server}: ${i + batch.length}/${countryIds.length} countries processed, ${rows.length} rows`)
      }
      return { rows, ok, empty, skip }
    }

    // Run both servers in parallel
    const [s2Result, s1Result] = await Promise.all([fetchServer('s2'), fetchServer('s1')])

    // Merge results, deduplicate
    for (const r of [...s2Result.rows, ...s1Result.rows]) {
      const key = `${r.country}|${r.product}|${r.server}`
      if (!seen.has(key)) {
        seen.add(key)
        allRows.push(r)
      }
    }
    countriesOk = s2Result.ok + s1Result.ok
    countriesEmpty = s2Result.empty + s1Result.empty
    skipped = s2Result.skip + s1Result.skip

    console.log(`[nokosapi-sync] Total: ${allRows.length} rows (${countriesOk} countries had data, ${countriesEmpty} empty, ${skipped} zero-stock skipped)`)

    if (allRows.length === 0) {
      return respond({ success: false, error: 'No price data from NOKOS API' }, 500)
    }

    // ── Step 4: Upsert in batches ────────────────────────────────────
    let upserted = 0
    for (let i = 0; i < allRows.length; i += UPSERT_BATCH) {
      const { error } = await supabase
        .from('nokosapi_catalog')
        .upsert(allRows.slice(i, i + UPSERT_BATCH), { onConflict: 'country,product,server' })
      if (error) throw error
      upserted += Math.min(UPSERT_BATCH, allRows.length - i)
    }

    // ── Step 5: Deactivate stale entries ─────────────────────────────
    let deactivated = 0
    if (allRows.length >= 100) {
      const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString()
      const { count } = await supabase
        .from('nokosapi_catalog')
        .update({ is_active: false })
        .lt('synced_at', sixHoursAgo)
        .eq('is_active', true)
        .select('*', { count: 'exact', head: true })
      deactivated = count ?? 0
    }

    // ── Step 6: Log ───────────────────────────────────────────────────
    const durationMs = Date.now() - t0
    try {
      await supabase.from('nokosapi_sync_log').insert({
        synced_rows: upserted, skipped_rows: skipped,
        deactivated_rows: deactivated, duration_ms: durationMs,
        created_at: new Date().toISOString(),
      })
      await supabase.rpc('cleanup_nokosapi_sync_log').catch(() => { })
    } catch (_) { }

    // ── Step 7: Invalidate Redis cache ────────────────────────────────
    const cacheCleared = await invalidateCache()

    console.log(`[nokosapi-sync] ✓ Done in ${durationMs}ms | ${upserted} upserted | ${deactivated} deactivated | ${cacheCleared} cache cleared`)

    return respond({
      success: true,
      synced: upserted,
      countries_with_data: countriesOk,
      countries_empty: countriesEmpty,
      skipped,
      deactivated,
      cache_cleared: cacheCleared,
      duration_ms: durationMs,
      source: 'nokos.co.id',
      timestamp: new Date().toISOString(),
    })

  } catch (err) {
    const durationMs = Date.now() - t0
    console.error('[nokosapi-sync] Fatal error:', err)
    try {
      const supabase = getAdminClient()
      await supabase.from('nokosapi_sync_log').insert({
        error: err?.message || 'unknown', duration_ms: durationMs,
        created_at: new Date().toISOString(),
      })
    } catch (_) { }
    return respond({ success: false, error: err?.message || 'Unknown error', duration_ms: durationMs }, 500)
  }
})
