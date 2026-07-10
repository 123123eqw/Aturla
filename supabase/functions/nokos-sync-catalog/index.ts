// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

/**
 * nokos-sync-catalog — 5SIM full catalog sync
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

const FIVESIM_BASE = 'https://5sim.net/v1'
const API_KEY = Deno.env.get('FIVESIM_API_KEY') || ''
// IDR_RATE: pakai 18.000 per $1 sebagai buffer proteksi saat dolar naik
// Jika kurs nyata 16.200, harga jual kita lebih tinggi = aman dari rugi
const IDR_RATE = 18_000   // 1 USD = 18,000 IDR (buffer proteksi kurs)
const BATCH_SIZE = 500
const MIN_SELLING = 2_000    // Absolute minimum selling price in IDR

// ─── Price markup ─────────────────────────────────────────────────────────────
export function toIDR(costUSD: number): number {
  if (!costUSD || costUSD <= 0) return MIN_SELLING

  const baseIDR = costUSD * IDR_RATE

  let markup: number
  if (baseIDR < 1_500) markup = 2.50   // sangat murah — markup besar cover fixed cost
  else if (baseIDR < 3_000) markup = 2.00
  else if (baseIDR < 5_000) markup = 1.80
  else if (baseIDR < 10_000) markup = 1.60
  else if (baseIDR < 20_000) markup = 1.50
  else if (baseIDR < 50_000) markup = 1.40
  else markup = 1.30

  const afterMarkup = Math.ceil((baseIDR * markup) / 500) * 500

  // Minimum profit: Rp 5.000 over cost
  const minProfit = 5_000
  const withMinProfit = Math.ceil((baseIDR + minProfit) / 500) * 500

  const finalPrice = Math.max(afterMarkup, withMinProfit, MIN_SELLING)

  // SAFETY GUARD: harga jual HARUS minimal 30% di atas modal
  const minSafePrice = Math.ceil((baseIDR * 1.30) / 500) * 500
  if (finalPrice < minSafePrice) {
    console.warn(`[5sim-sync] PRICE GUARD: cost=${baseIDR} price=${finalPrice} < safe=${minSafePrice} — force ${minSafePrice}`)
    return minSafePrice
  }

  return finalPrice
}

// ─── 5SIM API ──────────────────────────────────────────────────────────────────
async function fivesimFetch(path: string): Promise<any> {
  const res = await fetch(`${FIVESIM_BASE}${path}`, {
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Accept': 'application/json',
    },
  })
  if (!res.ok) {
    const body = await res.text()
    throw new Error(`5SIM ${path} → HTTP ${res.status}: ${body.slice(0, 200)}`)
  }
  return res.json()
}

// ─── Redis ─────────────────────────────────────────────────────────────────────
const REDIS_URL = Deno.env.get('UPSTASH_REDIS_REST_URL') || ''
const REDIS_TOKEN = Deno.env.get('UPSTASH_REDIS_REST_TOKEN') || ''

async function clearRedisCache(): Promise<number> {
  if (!REDIS_URL || !REDIS_TOKEN) return 0
  try {
    const r = await fetch(`${REDIS_URL}/keys/nokos*`, {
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

// ─── Main ──────────────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const t0 = Date.now()
  const respond = (d: any, s = 200) =>
    new Response(JSON.stringify(d), { status: s, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

  try {
    if (!API_KEY) return respond({ success: false, error: 'FIVESIM_API_KEY not set' }, 500)

    const supabase = getAdminClient()
    const now = new Date().toISOString()

    console.log('[5sim-sync] ▶ Starting full sync...')

    // ── Step 1: Bulk prices — all countries × products × operators ─────────────
    console.log('[5sim-sync] Step 1: Fetching /guest/prices (bulk)...')
    const allPrices = await fivesimFetch('/guest/prices')

    const rowMap = new Map<string, any>()  // key = "country|product|operator"
    let skipNoStock = 0

    for (const [country, products] of Object.entries(allPrices as Record<string, any>)) {
      for (const [product, operators] of Object.entries(products as Record<string, any>)) {
        for (const [operator, data] of Object.entries(operators as Record<string, any>)) {
          const { cost = 0, count = 0, rate } = data as { cost: number; count: number; rate?: number }

          if (!count || count <= 0) { skipNoStock++; continue }
          if (operator === 'any') continue  // skip "any" from bulk — not orderable directly

          const priceIDR = toIDR(cost)

          // Safety: never sell below cost
          const costIDR = Math.ceil(cost * IDR_RATE)
          if (priceIDR <= costIDR) {
            console.warn(`[5sim-sync] PRICE ERROR: ${country}/${product}/${operator} cost=${costIDR} price=${priceIDR} — skipping`)
            continue
          }

          const key = `${country}|${product}|${operator}`
          rowMap.set(key, {
            country,
            product,
            operator,
            cost_usd: cost,
            price_idr: priceIDR,
            stock: count,
            rate: rate ?? null,
            is_active: true,
            synced_at: now,
          })
        }
      }
    }

    console.log(`[5sim-sync] Step 1 done: ${rowMap.size} rows from bulk (${skipNoStock} no-stock skipped)`)

    // ── Step 2: Per-country product discovery ─────────────────────────────────
    // 5SIM bulk sometimes misses products for smaller operators.
    // We fetch /guest/products/{country}/any for discovery, then
    // fetch specific prices for discovered products.
    console.log('[5sim-sync] Step 2: Fetching country list...')
    let allCountries: string[] = []
    try {
      const countriesData = await fivesimFetch('/guest/countries')
      allCountries = Object.keys(countriesData)
      console.log(`[5sim-sync] ${allCountries.length} countries from API`)
    } catch (err) {
      allCountries = [...new Set([...rowMap.keys()].map(k => k.split('|')[0]))]
      console.warn(`[5sim-sync] Countries API failed, using ${allCountries.length} from bulk`)
    }

    // Check if any country+product combo is missing from bulk
    // Fetch /guest/prices?country=X for countries that have < 5 products in bulk
    const bulkProductsByCountry = new Map<string, Set<string>>()
    for (const key of rowMap.keys()) {
      const [country, product] = key.split('|')
      if (!bulkProductsByCountry.has(country)) bulkProductsByCountry.set(country, new Set())
      bulkProductsByCountry.get(country)!.add(product)
    }

    let supplemented = 0
    const CONCURRENCY = 10  // parallel requests

    console.log(`[5sim-sync] Step 2: Supplementing per-country prices...`)
    for (let i = 0; i < allCountries.length; i += CONCURRENCY) {
      const batch = allCountries.slice(i, i + CONCURRENCY)

      await Promise.allSettled(batch.map(async (country) => {
        const existingProducts = bulkProductsByCountry.get(country)?.size ?? 0
        // Only re-fetch if country has suspiciously few products (bulk might have missed some)
        if (existingProducts >= 10) return  // has enough data from bulk

        try {
          const pricesForCountry = await fivesimFetch(`/guest/prices?country=${country}`)
          const countryProducts = pricesForCountry[country] ?? {}

          for (const [product, operators] of Object.entries(countryProducts as Record<string, any>)) {
            for (const [operator, data] of Object.entries(operators as Record<string, any>)) {
              const { cost = 0, count = 0, rate } = data as any
              if (!count || count <= 0 || operator === 'any') continue

              const key = `${country}|${product}|${operator}`
              if (rowMap.has(key)) continue  // already in bulk

              const priceIDR = toIDR(cost)
              const costIDR = Math.ceil(cost * IDR_RATE)
              if (priceIDR <= costIDR) continue  // safety

              rowMap.set(key, {
                country, product, operator,
                cost_usd: cost,
                price_idr: priceIDR,
                stock: count,
                rate: rate ?? null,
                is_active: true,
                synced_at: now,
              })
              supplemented++
            }
          }
        } catch (err) {
          // Non-fatal — country might not have data
        }
      }))

      // Small delay between batches to avoid rate limiting
      if (i + CONCURRENCY < allCountries.length) {
        await new Promise(r => setTimeout(r, 200))
      }
    }

    console.log(`[5sim-sync] Step 2 done: +${supplemented} rows supplemented`)

    const rows = Array.from(rowMap.values())
    console.log(`[5sim-sync] Total: ${rows.length} rows to upsert`)

    if (rows.length === 0) {
      return respond({ success: false, error: 'No price data from 5SIM API' }, 500)
    }

    // ── Step 3: Upsert in batches ──────────────────────────────────────────────
    let upserted = 0
    let errors = 0
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE)
      const { error } = await supabase
        .from('nokos_catalog')
        .upsert(batch, { onConflict: 'country,product,operator' })
      if (error) {
        console.error(`[5sim-sync] Upsert batch ${i}-${i + BATCH_SIZE} error:`, error.message)
        errors++
      } else {
        upserted += batch.length
      }

      if ((i / BATCH_SIZE) % 10 === 0) {
        console.log(`[5sim-sync] Upserted ${upserted}/${rows.length}...`)
      }
    }

    // ── Step 4: Deactivate stale entries ──────────────────────────────────────
    let deactivated = 0
    if (rows.length >= 1000) {
      const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString()
      const { count } = await supabase
        .from('nokos_catalog')
        .update({ is_active: false })
        .lt('synced_at', sixHoursAgo)
        .eq('is_active', true)
        .select('*', { count: 'exact', head: true })
      deactivated = count ?? 0
      console.log(`[5sim-sync] Deactivated ${deactivated} stale entries`)
    }

    // ── Step 5: Clear Redis cache ──────────────────────────────────────────────
    const cacheCleared = await clearRedisCache()

    const durationMs = Date.now() - t0
    console.log(`[5sim-sync] ✓ Done in ${durationMs}ms | ${upserted} upserted | ${deactivated} deactivated | ${cacheCleared} cache cleared`)

    return respond({
      success: true,
      synced: upserted,
      skipped_no_stock: skipNoStock,
      supplemented,
      deactivated,
      cache_cleared: cacheCleared,
      errors,
      duration_ms: durationMs,
      source: '5sim.net',
      timestamp: now,
    })

  } catch (err) {
    console.error('[5sim-sync] Fatal error:', err)
    return respond({ success: false, error: err?.message || 'Unknown error' }, 500)
  }
})
