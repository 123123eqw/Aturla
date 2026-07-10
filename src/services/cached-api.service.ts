/**
 * Cached API Service
 *
 * In production: fetches from Vercel API (backed by Upstash Redis cache).
 * In development: fetches directly from Supabase (no proxy needed).
 *
 * Contract:
 * - fetchProducts() → CachedProduct[] (never throws in dev, throws on unrecoverable errors in prod)
 * - fetchProductBySlug(slug) → CachedProduct (throws if not found)
 */
import { supabase } from '@/lib/supabase'

const BASE = '/api'
const IS_DEV = import.meta.env.DEV
const FETCH_TIMEOUT = 8000 // 8 seconds — fail fast

// ============================================
// TYPES (stable contract)
// ============================================
export interface CachedProduct {
  id: string
  name: string
  slug: string
  category: string
  description: string
  image_url: string
  logo?: string
  terms?: string
  warranty?: string
  original_price?: number
  is_featured: boolean
  is_active: boolean
  created_at: string
  product_variants: CachedVariant[]
}

export interface CachedVariant {
  id: string
  name: string
  price: number
  original_price?: number
  stock: number
  is_active: boolean
  cashback_type?: string
  cashback_value?: number
}

// ============================================
// FETCH PRODUCTS
// ============================================
export async function fetchProducts(options?: {
  category?: string
  featured?: boolean
  limit?: number
}): Promise<CachedProduct[]> {
  if (IS_DEV) {
    return fetchFromSupabase(options)
  }

  // Production: use cached API endpoint
  const params = new URLSearchParams()
  if (options?.category) params.set('category', options.category)
  if (options?.featured) params.set('featured', 'true')
  if (options?.limit) params.set('limit', String(options.limit))

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT)

  try {
    const res = await fetch(`${BASE}/products?${params.toString()}`, {
      signal: controller.signal,
    })
    clearTimeout(timeout)

    if (!res.ok) {
      // API unavailable — fallback to Supabase
      console.warn(`[CachedAPI] API returned ${res.status}, falling back to Supabase`)
      return fetchFromSupabase(options)
    }

    const data = await res.json()

    // Validate response is an array (boundary validation)
    if (!Array.isArray(data)) {
      console.warn('[CachedAPI] API returned non-array, falling back to Supabase')
      return fetchFromSupabase(options)
    }

    return data as CachedProduct[]
  } catch (err: any) {
    clearTimeout(timeout)
    // Network error, timeout, or abort — fallback silently
    console.warn('[CachedAPI] Fetch failed:', err.name === 'AbortError' ? 'timeout' : err.message)
    return fetchFromSupabase(options)
  }
}

// ============================================
// FETCH SINGLE PRODUCT BY SLUG
// ============================================
export async function fetchProductBySlug(slug: string): Promise<CachedProduct> {
  if (IS_DEV) {
    return fetchProductFromSupabase(slug)
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT)

  try {
    const res = await fetch(`${BASE}/product/${slug}`, {
      signal: controller.signal,
    })
    clearTimeout(timeout)

    if (res.status === 404) {
      throw new Error('Produk tidak ditemukan')
    }

    if (!res.ok) {
      console.warn(`[CachedAPI] Product API returned ${res.status}, falling back`)
      return fetchProductFromSupabase(slug)
    }

    return await res.json()
  } catch (err: any) {
    clearTimeout(timeout)
    if (err.message === 'Produk tidak ditemukan') throw err
    console.warn('[CachedAPI] Product fetch failed:', err.name === 'AbortError' ? 'timeout' : err.message)
    return fetchProductFromSupabase(slug)
  }
}

// ============================================
// SUPABASE DIRECT (fallback / dev mode)
// ============================================
async function fetchFromSupabase(options?: {
  category?: string
  featured?: boolean
  limit?: number
}): Promise<CachedProduct[]> {
  // Default 200 — covers all products; sort by created_at ASC = upload order
  const limit = Math.min(options?.limit || 200, 200)

  // Query 1: Products
  let query = supabase
    .from('products')
    .select('id, name, slug, category, description, image, logo, terms, warranty, original_price, is_featured, is_active, created_at')
    .eq('is_active', true)
    .order('created_at', { ascending: true })   // upload order (oldest first)
    .limit(limit)

  if (options?.category) {
    query = query.eq('category', options.category)
  }
  if (options?.featured) {
    query = query.eq('is_featured', true)
  }

  const { data: products, error: productsError } = await query

  if (productsError) {
    throw new Error(`Gagal memuat produk: ${productsError.message}`)
  }

  if (!products || products.length === 0) {
    return []
  }

  // Query 2: Variants (batch)
  const productIds = products.map((p: any) => p.id)
  const { data: variants } = await supabase
    .from('product_variants')
    .select('id, product_id, name, price, original_price, stock, is_active, cashback_type, cashback_value')
    .in('product_id', productIds)
    .eq('is_active', true)

  // Map variants
  const variantsMap = new Map<string, CachedVariant[]>()
  if (variants) {
    for (const v of variants) {
      const list = variantsMap.get(v.product_id)
      if (list) list.push(v)
      else variantsMap.set(v.product_id, [v])
    }
  }

  return products.map((p: any) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    category: p.category,
    description: p.description,
    image_url: p.image,
    logo: p.logo,
    terms: p.terms,
    warranty: p.warranty,
    original_price: p.original_price,
    is_featured: p.is_featured ?? false,
    is_active: p.is_active,
    created_at: p.created_at,
    product_variants: variantsMap.get(p.id) || [],
  }))
}

async function fetchProductFromSupabase(slug: string): Promise<CachedProduct> {
  const { data: product, error: productError } = await supabase
    .from('products')
    .select('id, name, slug, category, description, image, logo, terms, warranty, original_price, is_featured, is_active, created_at')
    .eq('slug', slug)
    .eq('is_active', true)
    .single()

  if (productError) {
    if (productError.code === 'PGRST116') {
      throw new Error('Produk tidak ditemukan')
    }
    throw new Error(`Gagal memuat produk: ${productError.message}`)
  }

  if (!product) {
    throw new Error('Produk tidak ditemukan')
  }

  const { data: variants } = await supabase
    .from('product_variants')
    .select('id, name, price, original_price, stock, is_active, cashback_type, cashback_value')
    .eq('product_id', product.id)
    .eq('is_active', true)

  return {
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
    is_featured: product.is_featured ?? false,
    is_active: product.is_active,
    created_at: product.created_at,
    product_variants: variants || [],
  }
}

// ============================================
// CACHE INVALIDATION (admin use)
// Server endpoint authenticates via Supabase JWT + role check.
// The browser never sees a shared secret — fixes audit C-2.
// ============================================
export async function invalidateCache(pattern?: string): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) {
    throw new Error('Anda harus login sebagai admin untuk menghapus cache.')
  }

  const res = await fetch(`${BASE}/admin/invalidate-cache`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ pattern: pattern || 'zuxop:products:*' }),
  })

  if (!res.ok) {
    let msg = 'Gagal menghapus cache'
    try { msg = (await res.json()).error || msg } catch { /* keep default */ }
    throw new Error(msg)
  }
}
