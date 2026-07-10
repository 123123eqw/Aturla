export const config = { runtime: 'nodejs' }

import { redis, CACHE_KEYS, TTL, isRedisConfigured } from '../_lib/redis.js'
import { supabase } from '../_lib/supabase.js'

const isSupabaseConfigured = !!(
  (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL) &&
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

export default async function handler(req: any, res: any) {
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Access-Control-Allow-Origin', '*')

  if (req.method !== 'GET') {
    res.setHeader('Cache-Control', 'no-store')
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  // Vercel passes slug via req.query for dynamic routes [slug].ts
  const slug = (req.query?.slug as string)
    || (req.url || '').split('?')[0].split('/').filter(Boolean).pop()
    || ''

  if (!slug) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Slug diperlukan' } })
    return
  }

  if (!isSupabaseConfigured) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(503).json({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Service tidak tersedia' } })
    return
  }

  // Try Redis cache
  const ck = CACHE_KEYS.productDetail(slug)
  if (isRedisConfigured) {
    try {
      const cached = await Promise.race([
        redis.get(ck),
        new Promise<null>(r => setTimeout(() => r(null), 2000)),
      ])
      if (cached) {
        res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=3600')
        res.setHeader('X-Cache', 'HIT')
        res.status(200).json(cached)
        return
      }
    } catch { /* fail-open */ }
  }

  try {
    const { data: product, error: productError } = await supabase
      .from('products')
      .select('id, name, slug, category, description, image, logo, terms, warranty, original_price, is_featured, is_active, created_at, features, delivery')
      .eq('slug', slug)
      .eq('is_active', true)
      .maybeSingle()

    if (productError) {
      console.error('[product/slug] DB error:', productError.message)
      res.setHeader('Cache-Control', 'no-store')
      res.status(503).json({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Gagal mengambil data' } })
      return
    }

    if (!product) {
      res.setHeader('Cache-Control', 'public, max-age=60')
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Produk tidak ditemukan' } })
      return
    }

    const { data: variants } = await supabase
      .from('product_variants')
      .select('id, name, price, original_price, stock, is_active, cashback_type, cashback_value')
      .eq('product_id', product.id)
      .eq('is_active', true)
      .order('price', { ascending: true })

    const result = {
      id: product.id,
      name: product.name,
      slug: product.slug,
      category: product.category,
      description: product.description,
      image_url: product.image,
      logo: product.logo,
      terms: product.terms,
      warranty: product.warranty,
      original_price: product.original_price,
      features: product.features,
      delivery: product.delivery,
      is_featured: product.is_featured,
      is_active: product.is_active,
      created_at: product.created_at,
      product_variants: variants || [],
    }

    if (isRedisConfigured) {
      redis.set(ck, result, { ex: TTL.PRODUCT_DETAIL }).catch(() => { })
    }

    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=3600')
    res.setHeader('X-Cache', 'MISS')
    res.status(200).json(result)

  } catch (err: any) {
    console.error('[product/slug] Error:', err?.message)
    res.setHeader('Cache-Control', 'no-store')
    res.status(503).json({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Terjadi kesalahan' } })
  }
}
