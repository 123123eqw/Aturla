// src/lib/supabase-optimized.ts
// Helper Supabase dengan select spesifik, pagination, dan error handling
//
// [FIX] Disesuaikan dengan skema tabel 'products' aktual:
//   - Kolom `thumbnail_url` → `image`
//   - Kolom `is_available`  → `is_active`
//   - Kolom `price` tidak ada di tabel products (harga ada di product_variants)
//   - Kolom `sku`, `instructions`, `metadata` kemungkinan tidak ada di skema baru

import { supabase } from './supabase'

// ── Tipe dasar produk untuk listing (ringan) ─────────────────────────
export type ProductCard = {
  id: string
  name: string
  slug: string
  image: string | null        // was: thumbnail_url
  original_price: number | null
  category: string
  is_active: boolean          // was: is_available
  is_featured: boolean
}

// ── Tipe produk detail (lengkap) ────────────────────────────────────
export type ProductDetail = ProductCard & {
  description: string | null
  logo: string | null
  terms: string | null
  warranty: string | null
  created_at: string
  updated_at: string
}

// ── Fetch produk per kategori ────────────────────────────────────────
export async function fetchProductsByCategory(
  category: string,
  page = 0,
  pageSize = 20
) {
  const from = page * pageSize
  const to = from + pageSize - 1

  const { data, error, count } = await supabase
    .from('products')
    .select(
      'id, name, slug, image, original_price, category, is_active, is_featured',
      { count: 'exact' }
    )
    .eq('category', category)
    .eq('is_active', true)
    .order('is_featured', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to)

  if (error) {
    console.error('[supabase-optimized] fetchProductsByCategory error:', error.message, 'code:', error.code)
    throw error
  }
  return { data: data as ProductCard[], count: count ?? 0 }
}

// ── Fetch produk featured untuk homepage ────────────────────────────
export async function fetchFeaturedProducts(limit = 8) {
  const { data, error } = await supabase
    .from('products')
    .select('id, name, slug, image, original_price, category, is_active, is_featured')
    .eq('is_active', true)
    .eq('is_featured', true)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('[supabase-optimized] fetchFeaturedProducts error:', error.message, 'code:', error.code)
    throw error
  }
  return data as ProductCard[]
}

// ── Fetch detail satu produk ─────────────────────────────────────────
export async function fetchProductDetail(slug: string) {
  const { data, error } = await supabase
    .from('products')
    .select(
      'id, name, slug, image, logo, original_price, category, is_active, is_featured, ' +
      'description, terms, warranty, created_at, updated_at'
    )
    .eq('slug', slug)
    .eq('is_active', true)
    .single()

  if (error) {
    console.error('[supabase-optimized] fetchProductDetail error:', error.message, 'code:', error.code)
    throw error
  }
  return data as ProductDetail
}

// ── Fetch kategori ───────────────────────────────────────────────────
export async function fetchCategories() {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug, icon, sort_order, is_active')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })

  if (error) {
    console.error('[supabase-optimized] fetchCategories error:', error.message, 'code:', error.code)
    // Kembalikan array kosong agar UI tidak crash
    return []
  }
  return data ?? []
}

// ── Search produk ────────────────────────────────────────────────────
export async function searchProducts(query: string, limit = 10) {
  if (query.length < 2) return []

  const { data, error } = await supabase
    .from('products')
    .select('id, name, slug, image, category')
    .eq('is_active', true)
    .or(`name.ilike.%${query}%,description.ilike.%${query}%`)
    .limit(limit)

  if (error) {
    console.error('[supabase-optimized] searchProducts error:', error.message)
    return []
  }
  return data as Pick<ProductCard, 'id' | 'name' | 'slug' | 'image' | 'category'>[]
}

// ── Prefetch utility ─────────────────────────────────────────────────
export function prefetchCategory(
  queryClientInstance: import('@tanstack/react-query').QueryClient,
  category: string
) {
  queryClientInstance.prefetchQuery({
    queryKey: ['products', 'category', category],
    queryFn: () => fetchProductsByCategory(category),
    staleTime: 5 * 60 * 1000,
  })
}
