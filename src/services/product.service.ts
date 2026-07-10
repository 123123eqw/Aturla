import { supabase } from '@/lib/supabase'

// ============================================
// TYPES
// ============================================
export interface Product {
  id: string
  slug: string
  name: string
  description: string | null
  image: string | null
  logo: string | null
  category: string
  terms: string | null
  warranty: string | null
  price?: number
  original_price?: number
  stock?: number
  is_active?: boolean
  created_at: string
  updated_at?: string
  packages?: ProductPackage[]
}

export interface ProductPackage {
  id: string
  name: string
  duration: string
  price: number
}

export interface ProductVariant {
  id: string
  product_id: string
  name: string
  price: number
  original_price?: number
  stock: number
  is_active: boolean
  cashback_type?: 'percentage' | 'fixed'
  cashback_value?: number
  created_at: string
}

export interface ProductWithVariants extends Product {
  product_variants: ProductVariant[]
}

// --- Optimized List Types (minimal fields for listing) ---
export interface ProductListVariant {
  id: string
  product_id: string
  name: string
  price: number
  original_price?: number
  stock: number
  is_active: boolean
  cashback_type?: 'percentage' | 'fixed'
  cashback_value?: number
}

export interface ProductListItem {
  id: string
  slug: string
  name: string
  image: string | null
  category: string
  created_at: string
  product_variants: ProductListVariant[]
}

export interface PaginatedProductsResult {
  data: ProductListItem[]
  count: number | null
  page: number
  pageSize: number
  hasMore: boolean
}

export interface ProductSearchOptions {
  category?: string
  search?: string
  page?: number
  pageSize?: number
  orderBy?: 'created_at' | 'name' | 'price'
  ascending?: boolean
}

// ============================================
// CONSTANTS
// ============================================
const DEFAULT_PAGE_SIZE = 30
const MAX_PAGE_SIZE = 50

// ============================================
// PRODUCT SERVICE
// ============================================

/**
 * Create a new product with variants
 */
export async function createProduct(
  product: Omit<Product, 'id' | 'created_at'>,
  variants: Array<Omit<ProductVariant, 'id' | 'product_id' | 'created_at'>>
): Promise<{ data: ProductWithVariants | null; error: string | null }> {
  try {
    // 1. Insert product
    const { data: productData, error: productError } = await supabase
      .from('products')
      .insert(product as Record<string, unknown>)
      .select()
      .single()

    if (productError) throw productError
    if (!productData) throw new Error('Failed to create product')

    // 2. Insert variants if provided
    let variantsData: ProductVariant[] = []
    if (variants.length > 0) {
      const variantsWithProductId = variants.map(v => ({
        ...v,
        product_id: productData.id
      }))

      const { data: insertedVariants, error: variantsError } = await supabase
        .from('product_variants')
        .insert(variantsWithProductId as Record<string, unknown>[])
        .select()

      if (variantsError) throw variantsError
      variantsData = insertedVariants || []
    }

    return {
      data: {
        ...productData,
        product_variants: variantsData
      },
      error: null
    }
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Failed to create product'
    }
  }
}

/**
 * [DEPRECATED] Get all products with their variants
 * WARNING: Fetches ALL products without pagination. Use getProductsPaginated for production.
 */
export async function getProducts(): Promise<{ data: ProductWithVariants[]; error: string | null }> {
  try {
    const { data, error } = await supabase
      .from('products')
      .select(`
        *,
        product_variants (*)
      `)
      .order('created_at', { ascending: false })

    if (error) throw error

    return { data: (data || []) as ProductWithVariants[], error: null }
  } catch (err) {
    return { data: [], error: err instanceof Error ? err.message : 'Failed to fetch products' }
  }
}

/**
 * [DEPRECATED] Get product by ID with variants
 * Use getProductBySlug for detail pages instead.
 */
export async function getProductById(id: string): Promise<{ data: ProductWithVariants | null; error: string | null }> {
  try {
    const { data, error } = await supabase
      .from('products')
      .select(`
        *,
        product_variants (*)
      `)
      .eq('id', id)
      .single()

    if (error) throw error

    return { data: data as ProductWithVariants, error: null }
  } catch (err) {
    return { data: null, error: err instanceof Error ? err.message : 'Failed to fetch product' }
  }
}

// ============================================
// OPTIMIZED LIST QUERIES (Production Use)
// ============================================

/**
 * Fetch paginated products with ONLY required fields for listing.
 * Server-side category filter + search + pagination.
 * Single JOIN query for maximum performance.
 */
export async function getProductsPaginated(
  options: ProductSearchOptions = {}
): Promise<{ data: ProductListItem[]; count: number | null; hasMore: boolean; error: string | null }> {
  const {
    category,
    search,
    page = 0,
    pageSize = DEFAULT_PAGE_SIZE,
    orderBy = 'created_at',
    ascending = false,
  } = options

  const limit = Math.min(Math.max(pageSize, 1), MAX_PAGE_SIZE)
  const offset = page * limit

  try {
    let query = supabase
      .from('products')
      .select(
        `
        id,
        slug,
        name,
        image,
        category,
        created_at,
        product_variants!inner(
          id,
          product_id,
          name,
          price,
          original_price,
          stock,
          is_active,
          cashback_type,
          cashback_value
        )
      `,
        { count: 'exact' }
      )
      .eq('is_active', true)
      .eq('product_variants.is_active', true)
      .order(orderBy, { ascending })
      .range(offset, offset + limit - 1)

    if (category && category !== 'all') {
      query = query.eq('category', category)
    }

    if (search && search.trim()) {
      query = query.ilike('name', `%${search.trim()}%`)
    }

    const { data, error, count } = await query

    if (error) throw error

    // Flatten embedded join into nested structure
    const productsMap = new Map<string, ProductListItem>()
    for (const row of data || []) {
      const productId = row.id
      if (!productsMap.has(productId)) {
        productsMap.set(productId, {
          id: row.id,
          slug: row.slug,
          name: row.name,
          image: row.image,
          category: row.category,
          created_at: row.created_at,
          product_variants: [],
        })
      }

      const variant = Array.isArray(row.product_variants)
        ? row.product_variants[0]
        : row.product_variants

      if (variant && variant.is_active) {
        const product = productsMap.get(productId)!
        if (!product.product_variants.find((v) => v.id === variant.id)) {
          product.product_variants.push(variant as ProductListVariant)
        }
      }
    }

    const result = Array.from(productsMap.values())
    const hasMore = count !== null ? offset + result.length < count : result.length === limit

    return { data: result, count, hasMore, error: null }
  } catch (err) {
    return {
      data: [],
      count: 0,
      hasMore: false,
      error: err instanceof Error ? err.message : 'Failed to fetch products',
    }
  }
}

/**
 * Get product detail by slug with full fields + variants.
 * Two queries for detail page to avoid over-fetching variants on list.
 */
export async function getProductBySlug(slug: string): Promise<{
  product: Product | null
  variants: ProductVariant[]
  error: string | null
}> {
  try {
    const { data: product, error: productError } = await supabase
      .from('products')
      .select('id, slug, name, description, image, logo, category, terms, warranty, original_price, features, delivery, created_at')
      .eq('slug', slug)
      .eq('is_active', true)
      .single()

    if (productError) {
      if (productError.code === 'PGRST116') return { product: null, variants: [], error: null }
      throw productError
    }

    if (!product) return { product: null, variants: [], error: null }

    const { data: variants, error: variantsError } = await supabase
      .from('product_variants')
      .select('id, product_id, name, price, original_price, stock, is_active, cashback_type, cashback_value')
      .eq('product_id', product.id)
      .eq('is_active', true)
      .order('price', { ascending: true })

    return { product: product as Product, variants: (variants || []) as ProductVariant[], error: null }
  } catch (err) {
    return {
      product: null,
      variants: [],
      error: err instanceof Error ? err.message : 'Failed to fetch product',
    }
  }
}

/**
 * Update product and its variants
 */
export async function updateProduct(
  id: string,
  product: Partial<Omit<Product, 'id' | 'created_at'>>,
  variants?: Array<Partial<Omit<ProductVariant, 'created_at'>> & { id?: string }>
): Promise<{ data: ProductWithVariants | null; error: string | null }> {
  try {
    // 1. Update product
    const { data: productData, error: productError } = await supabase
      .from('products')
      .update(product)
      .eq('id', id)
      .select()
      .single()

    if (productError) throw productError
    if (!productData) throw new Error('Failed to update product')

    // 2. Handle variants if provided
    let variantsData: ProductVariant[] = []
    if (variants) {
      // Delete existing variants
      const { error: deleteError } = await supabase
        .from('product_variants')
        .delete()
        .eq('product_id', id)

      if (deleteError) throw deleteError

      // Insert new variants
      if (variants.length > 0) {
        const variantsWithProductId = variants.map(v => ({
          ...v,
          product_id: id
        }))

        const { data: insertedVariants, error: variantsError } = await supabase
          .from('product_variants')
          .insert(variantsWithProductId as Record<string, unknown>[])
          .select()

        if (variantsError) throw variantsError
        variantsData = insertedVariants || []
      }
    } else {
      // Fetch existing variants
      const { data: existingVariants, error: fetchError } = await supabase
        .from('product_variants')
        .select('*')
        .eq('product_id', id)

      if (fetchError) throw fetchError
      variantsData = existingVariants || []
    }

    return {
      data: {
        ...productData,
        product_variants: variantsData
      },
      error: null
    }
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Failed to update product'
    }
  }
}

/**
 * Delete product (cascade will delete variants)
 */
export async function deleteProduct(id: string): Promise<{ success: boolean; error: string | null }> {
  try {
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', id)

    if (error) throw error

    return { success: true, error: null }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete product'
    }
  }
}

/**
 * Get lowest price from variants
 */
export function getLowestPrice(variants: ProductVariant[]): number {
  if (!variants || variants.length === 0) return 0
  const activeVariants = variants.filter(v => v.is_active)
  if (activeVariants.length === 0) return 0
  return Math.min(...activeVariants.map(v => v.price))
}

/**
 * Format price to IDR
 */
export function formatPrice(price: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(price)
}
