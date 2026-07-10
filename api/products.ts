export const config = { runtime: 'nodejs' }

import { redis, CACHE_KEYS, TTL, isRedisConfigured } from './_lib/redis.js'
import { supabase } from './_lib/supabase.js'

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const isSupabaseConfigured = !!(supabaseUrl && supabaseKey)

export default async function handler(req: any, res: any) {
  const startTime = Date.now()

  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=604800')

  if (req.method === 'OPTIONS') { res.status(204).end(); return }
  if (req.method !== 'GET') { res.status(405).json({ error: 'Method not allowed' }); return }

  const qs = new URLSearchParams(req.url?.split('?')[1] || '')
  const category = qs.get('category') || undefined
  const featured = qs.get('featured') === 'true'
  const minimal = qs.get('minimal') === 'true'
  const limitRaw = Number(qs.get('limit') || 100)
  const limitParam = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : 100

  if (!isSupabaseConfigured) {
    console.error('[products] Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
    res.status(200).json([])
    return
  }

  const ck = minimal
    ? `${CACHE_KEYS.productsAll()}:minimal`
    : featured
      ? CACHE_KEYS.productsFeatured()
      : category
        ? CACHE_KEYS.productsByCategory(category)
        : CACHE_KEYS.productsAll()

  if (isRedisConfigured) {
    try {
      const cached = await Promise.race([
        redis.get(ck),
        new Promise<null>(r => setTimeout(() => r(null), 2000)),
      ])
      if (cached) {
        res.setHeader('X-Cache', 'HIT')
        res.setHeader('X-Response-Time', `${Date.now() - startTime}ms`)
        res.status(200).json(cached)
        return
      }
    } catch { /* fail-open */ }
  }

  try {
    const selectFields = minimal
      ? 'id, name, slug, category, logo'
      : 'id, name, slug, category, description, image, logo, terms, warranty, original_price, is_featured, is_active, created_at'

    let q = supabase
      .from('products')
      .select(selectFields)
      .eq('is_active', true)
      .order('created_at', { ascending: true })
      .limit(limitParam)

    if (category) q = q.eq('category', category)
    if (featured) q = q.eq('is_featured', true)

    let { data: products, error: productsError } = await q

    // updated_at column missing → retry without it
    if (productsError && (productsError.code === '42703' || productsError.message?.includes('updated_at'))) {
      console.warn('[products] updated_at column not found, retrying without it')
      const selectFieldsFallback = minimal
        ? 'id, name, slug, category, logo'
        : 'id, name, slug, category, description, image, logo, terms, warranty, original_price, is_featured, is_active, created_at'
      let qFallback = supabase
        .from('products')
        .select(selectFieldsFallback)
        .eq('is_active', true)
        .order('created_at', { ascending: true })
        .limit(limitParam)
      if (category) qFallback = qFallback.eq('category', category)
      if (featured) qFallback = qFallback.eq('is_featured', true)
        ; ({ data: products, error: productsError } = await qFallback)
    }

    // NEVER cache empty arrays — Supabase may be throttled
    if (productsError || !products || products.length === 0) {
      if (productsError) console.error('[products] Supabase error:', productsError.message)
      else console.warn('[products] Empty result — skipping cache to avoid storing bad data')
      res.setHeader('X-Cache', 'MISS')
      res.status(200).json([])
      return
    }

    if (minimal) {
      const result = products.map((p: any) => ({ id: p.id, name: p.name, slug: p.slug, category: p.category, logo: p.logo || null }))
      if (isRedisConfigured) redis.set(ck, result, { ex: TTL.PRODUCTS_LIST }).catch(() => { })
      res.setHeader('X-Cache', 'MISS')
      res.status(200).json(result)
      return
    }

    const productIds = products.map((p: any) => p.id)
    const { data: variants } = await supabase
      .from('product_variants')
      .select('id, product_id, name, price, original_price, stock, is_active, cashback_type, cashback_value')
      .in('product_id', productIds)
      .eq('is_active', true)

    const varMap = new Map<string, any[]>()
    for (const v of variants || []) {
      const list = varMap.get(v.product_id)
      if (list) list.push(v)
      else varMap.set(v.product_id, [v])
    }

    const result = products.map((p: any) => ({
      id: p.id, name: p.name, slug: p.slug, category: p.category,
      description: p.description, image_url: p.image, logo: p.logo,
      terms: p.terms, warranty: p.warranty, original_price: p.original_price,
      is_featured: p.is_featured, is_active: p.is_active, created_at: p.created_at,
      updated_at: p.updated_at,
      product_variants: varMap.get(p.id) || [],
    }))

    if (isRedisConfigured) {
      redis.set(ck, result, { ex: featured ? TTL.PRODUCTS_FEATURED : TTL.PRODUCTS_LIST }).catch(() => { })
    }

    res.setHeader('X-Cache', 'MISS')
    res.setHeader('X-Response-Time', `${Date.now() - startTime}ms`)
    res.status(200).json(result)

  } catch (err: any) {
    console.error('[products] Error:', err?.message)
    res.status(200).json([])
  }
}
