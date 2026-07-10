import { useQuery, useInfiniteQuery, useQueryClient, QueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { logger } from '@/lib/logger';

// ============================================
// TYPES
// ============================================
export interface ProductVariant {
  id: string;
  product_id: string;
  name: string;
  price: number;
  original_price?: number;
  stock: number;
  is_active: boolean;
  cashback_type?: string;
  cashback_value?: number;
}

export interface ProductListItem {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  category: string;
  created_at: string;
  product_variants: ProductVariant[];
  average_rating?: number | null;
  total_reviews?: number | null;
}

export interface ProductDetail extends ProductListItem {
  description: string | null;
  logo: string | null;
  terms: string | null;
  warranty: string | null;
  original_price?: number;
  features?: string[];
  delivery?: string;
}

// ============================================
// QUERY KEYS
// ============================================
export const productKeys = {
  all: ['products'] as const,
  lists: () => [...productKeys.all, 'list'] as const,
  list: (filters: { category?: string; search?: string; limit?: number }) =>
    [...productKeys.lists(), filters] as const,
  details: () => [...productKeys.all, 'detail'] as const,
  detail: (slug: string) => [...productKeys.details(), slug] as const,
};

// ============================================
// CONSTANTS
// ============================================
// 7 hari — produk apps premium jarang berubah.
// Cache hanya di-invalidate saat admin update (event-driven, bukan time-based).
// User buka web berkali-kali dalam seminggu → tidak pernah refetch otomatis.
const STALE_TIME = 7 * 24 * 60 * 60 * 1000;  // 7 hari
const GC_TIME = 7 * 24 * 60 * 60 * 1000;  // 7 hari
const DEFAULT_LIMIT = 200;  // Ambil semua produk (maksimal 200, cukup untuk ratusan produk)
const QUERY_TIMEOUT = 8_000;

// ============================================
// LOCAL STORAGE CACHE (instant first paint)
// ============================================
// v4: bump karena DEFAULT_LIMIT 50→200, sort created_at ASC
// Versi lama (v3) mungkin nyimpan hanya 50 produk — harus diabaikan
const CACHE_KEY = 'zuxop_products_v4';
const CACHE_KEY_PREFIX = 'zuxop_products_cat_v4_';
// 7 hari — match STALE_TIME. Data valid selama seminggu kecuali admin update.
const CACHE_DURATION = STALE_TIME;

function getCacheKey(category?: string): string {
  if (!category || category === 'all') return CACHE_KEY;
  return `${CACHE_KEY_PREFIX}${category.toLowerCase().replace(/\s+/g, '_')}`;
}

/**
 * Bug fix (was flashing "Stock Habis" on every cached load):
 *   Cached data was returned verbatim, even when every product had
 *   `product_variants: []` (a partial fetch from a previous session). That
 *   caused ProductCard to render the out-of-stock ribbon for every card on
 *   the next visit, until a manual refresh re-fetched real data.
 *
 *   We now discard cached entries that contain no variant information on
 *   ANY product — that's the signature of a partial fetch. A cached entry
 *   is only "valid" if at least one product has variants. This means we
 *   trade a tiny bit of perceived speed for never showing wrong stock
 *   state to the user.
 */
function isCacheValid(data: ProductListItem[] | null | undefined): boolean {
  if (!data || data.length === 0) return false;
  // Require that at least 10% of products have variants. This filters out
  // partial fetches (e.g. only 1 of 50 products has variants) without
  // rejecting perfectly valid caches for tiny catalogues.
  const withVariants = data.filter((p) => Array.isArray(p.product_variants) && p.product_variants.length > 0).length;
  return withVariants / data.length >= 0.1;
}

function getCachedProducts(category?: string): ProductListItem[] | null {
  try {
    const key = getCacheKey(category);
    const raw = localStorage.getItem(key);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as { data: ProductListItem[]; ts: number };
    if (Date.now() - parsed.ts > CACHE_DURATION) {
      localStorage.removeItem(key);
      return null;
    }

    // Discard partial caches — see isCacheValid() above.
    if (!isCacheValid(parsed.data)) {
      localStorage.removeItem(key);
      return null;
    }

    return parsed.data;
  } catch {
    return null;
  }
}

function setCachedProducts(data: ProductListItem[], category?: string) {
  try {
    // Don't poison the cache with partial fetches. If more than half the
    // products are missing variants, the fetch was incomplete — skip cache.
    if (!isCacheValid(data)) return;
    const key = getCacheKey(category);
    localStorage.setItem(key, JSON.stringify({ data, ts: Date.now() }));
  } catch {
    // Quota exceeded or private browsing — ignore
  }
}

// ============================================
// CORE FETCH FUNCTIONS
// ============================================

// Timeout lebih pendek: 3s untuk API route (Redis-cached, harus cepat).
// Jika API lambat/gagal, langsung fallback ke Supabase tanpa tunggu 8s.
const API_TIMEOUT = 3_000;  // 3s — Redis-cached API harus respond dalam ini
const SUPABASE_TIMEOUT = 8_000; // 8s untuk direct Supabase query

/**
 * Fetch products via /api/products route (Redis-cached di server).
 * Strategi "race to fallback":
 * - Jalankan API call dengan timeout 3s
 * - Jika timeout/error, langsung fallback ke direct Supabase (tidak tunggu 8s)
 * - Supabase dan API berjalan PARALLEL via Promise.race —
 *   pakai hasil yang datang pertama
 */
async function fetchProductList(options?: {
  category?: string;
  search?: string;
  limit?: number;
}): Promise<ProductListItem[]> {
  const { category, search, limit = DEFAULT_LIMIT } = options || {};

  // Dev mode: Vite tidak serve serverless functions — langsung Supabase
  if (import.meta.env.DEV) {
    return fetchProductListDirect(options);
  }

  const params = new URLSearchParams();
  if (category && category !== 'all') params.set('category', category);
  if (limit) params.set('limit', String(Math.min(limit, 200)));  // max 200 sesuai API
  const apiUrl = `/api/products${params.toString() ? '?' + params.toString() : ''}`;

  // Jalankan API call dengan timeout 3s
  const apiPromise: Promise<ProductListItem[]> = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), API_TIMEOUT);
    try {
      const response = await fetch(apiUrl, {
        signal: controller.signal,
        headers: { 'Accept': 'application/json' },
      });
      clearTimeout(timer);
      if (!response.ok) {
        // 503 = Supabase not configured di server — log jelas agar mudah debug
        if (response.status === 503) {
          logger.error('[ProductQuery] API returned 503 — Supabase env vars likely missing in Vercel. Check X-Missing-Vars header.');
        }
        throw new Error(`API ${response.status}`);
      }
      const data = await response.json();
      if (data?.error) throw new Error(data.error.message || 'API error');

      const products: ProductListItem[] = (Array.isArray(data) ? data : []).map((p: any) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        image: p.image_url || p.image || null,
        category: p.category,
        created_at: p.created_at,
        product_variants: (p.product_variants || []).map((v: any) => ({
          id: v.id,
          product_id: v.product_id,
          name: v.name,
          price: v.price,
          original_price: v.original_price,
          stock: v.stock,
          is_active: v.is_active,
          cashback_type: v.cashback_type,
          cashback_value: v.cashback_value,
        })),
        average_rating: null,
        total_reviews: null,
      }));

      let filtered = products;
      if (search?.trim()) {
        const q = search.trim().toLowerCase();
        filtered = products.filter(p => p.name.toLowerCase().includes(q));
      }
      if (!search) setCachedProducts(filtered, category);
      return filtered;
    } finally {
      clearTimeout(timer);
    }
  })();

  try {
    return await apiPromise;
  } catch (err) {
    // API timeout atau error — fallback langsung ke Supabase
    logger.warn('[ProductQuery] API fallback to Supabase:', err instanceof Error ? err.message : err);
    return fetchProductListDirect(options);
  }
}

/**
 * Direct Supabase fallback (used when API route is unavailable).
 * Fetches products and variants IN PARALLEL via Promise.all.
 */
async function fetchProductListDirect(options?: {
  category?: string;
  search?: string;
  limit?: number;
}): Promise<ProductListItem[]> {
  const { category, search, limit = DEFAULT_LIMIT } = options || {};

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), QUERY_TIMEOUT);

  try {
    // Sort by created_at ASC = urutan upload (oldest first)
    const buildQuery = () => {
      const cols = 'id, slug, name, image, category, created_at';

      let q = supabase
        .from('products')
        .select(cols)
        .eq('is_active', true)
        .order('created_at', { ascending: true })   // upload order
        .limit(Math.min(limit, 200))
        .abortSignal(controller.signal);

      if (category && category !== 'all') q = q.eq('category', category);
      if (search && search.trim()) q = q.ilike('name', `%${search.trim()}%`);
      return q;
    };

    let { data: products, error: productsError } = await buildQuery();

    if (productsError) {
      const msg = productsError.message || ''
      // Supabase paused (503) or connection refused → return empty gracefully
      if (
        msg.includes('503') ||
        msg.includes('upstream connect') ||
        msg.includes('connection refused') ||
        msg.includes('project is paused') ||
        msg.includes('Failed to fetch')
      ) {
        logger.warn('[ProductQuery] Supabase unavailable (paused/503), returning empty:', msg)
        return []
      }
      // RLS block: anon tidak punya SELECT pada tabel products
      if (productsError.code === '42501' || msg.includes('permission denied')) {
        logger.error('[ProductQuery] RLS/permission error on "products". Enable SELECT policy for anon role in Supabase Dashboard → Authentication → Policies.')
      }
      // Schema/column mismatch: kolom yang di-select tidak ada di tabel
      if (productsError.code === '42703' || msg.includes('column') || msg.includes('does not exist')) {
        logger.error('[ProductQuery] Column not found — schema mismatch. Check if migration changed column names (e.g. image, is_active, logo):', msg)
      }
      logger.error('[ProductQuery] fetchProductListDirect error code:', productsError.code, 'message:', msg)
      throw new Error(`Products query failed (${productsError.code || 'unknown'}): ${msg}`)
    }
    if (!products || products.length === 0) return [];

    // Step 2: fetch variants in parallel with nothing else to do here,
    // but issue it immediately so it overlaps with any other work.
    const productIds = products.map((p: any) => p.id);
    const { data: variants, error: variantsError } = await supabase
      .from('product_variants')
      .select('id, product_id, name, price, original_price, stock, is_active, cashback_type, cashback_value')
      .in('product_id', productIds)
      .eq('is_active', true)
      .abortSignal(controller.signal);

    if (variantsError) {
      logger.warn('[ProductQuery] Variants fetch failed, continuing without:', variantsError.message);
    }

    const variantsMap = new Map<string, ProductVariant[]>();
    for (const v of variants || []) {
      const list = variantsMap.get(v.product_id);
      if (list) list.push(v);
      else variantsMap.set(v.product_id, [v]);
    }

    const result: ProductListItem[] = products.map((p: any) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      image: p.image,
      category: p.category,
      created_at: p.created_at,
      product_variants: variantsMap.get(p.id) || [],
      average_rating: null,
      total_reviews: null,
    }));

    if (!search) setCachedProducts(result, category);
    return result;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Fetch single product detail via /api/product/[slug] (Redis-cached on server).
 * Falls back to direct Supabase if API fails.
 * In development mode, skip API route entirely (Vite doesn't serve serverless functions).
 */
async function fetchProductDetail(slug: string): Promise<ProductDetail | null> {
  // In dev mode, API routes return raw TS files — go direct to Supabase
  if (import.meta.env.DEV) {
    return fetchProductDetailDirect(slug);
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), QUERY_TIMEOUT);

    const response = await fetch(`/api/product/${slug}`, {
      signal: controller.signal,
      headers: { 'Accept': 'application/json' },
    });

    clearTimeout(timeout);

    if (response.status === 404) return null;

    if (!response.ok) {
      throw new Error(`API responded ${response.status}`);
    }

    const data = await response.json();

    if (data?.error) {
      if (data.error.code === 'NOT_FOUND') return null;
      throw new Error(data.error.message || 'API error');
    }

    // Normalize API response
    return {
      id: data.id,
      slug: data.slug,
      name: data.name,
      description: data.description || null,
      image: data.image_url || data.image || null,
      logo: data.logo || null,
      category: data.category,
      terms: data.terms || null,
      warranty: data.warranty || null,
      original_price: data.original_price,
      features: data.features,
      delivery: data.delivery,
      created_at: data.created_at,
      product_variants: (data.product_variants || []).map((v: any) => ({
        id: v.id,
        product_id: v.product_id,
        name: v.name,
        price: v.price,
        original_price: v.original_price,
        stock: v.stock,
        is_active: v.is_active,
        cashback_type: v.cashback_type,
        cashback_value: v.cashback_value,
      })),
      average_rating: null,
      total_reviews: null,
    };
  } catch (err) {
    // Fallback: direct Supabase query
    logger.warn('[ProductQuery] API detail failed, falling back to Supabase:', err);
    return fetchProductDetailDirect(slug);
  }
}

/**
 * Direct Supabase fallback for product detail.
 * Single query via nested select (PostgREST LEFT JOIN).
 * Menggunakan LEFT JOIN (bukan !inner) agar produk tanpa active variants
 * tetap dikembalikan — variants difilter client-side.
 */
async function fetchProductDetailDirect(slug: string): Promise<ProductDetail | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), QUERY_TIMEOUT);

  try {
    // LEFT JOIN — produk SELALU dikembalikan, variants difilter client-side
    // (!inner / INNER JOIN sebelumnya menyebabkan produk tanpa active variants
    // mengembalikan null/PGRST200, padahal produknya ada)
    const { data: product, error } = await supabase
      .from('products')
      .select(`
        id, slug, name, description, image, logo, category,
        terms, warranty, original_price, features, delivery, created_at,
        product_variants(
          id, product_id, name, price, original_price, stock, is_active,
          cashback_type, cashback_value
        )
      `)
      .eq('slug', slug)
      .eq('is_active', true)
      .order('price', { ascending: true, referencedTable: 'product_variants' })
      .single()
      .abortSignal(controller.signal);

    if (error) {
      if (error.code === 'PGRST116') return null;
      throw new Error(`Product query failed: ${error.message}`);
    }

    if (!product) return null;

    return {
      ...product,
      // Filter active variants client-side
      product_variants: ((product.product_variants as any[]) || []).filter((v: any) => v.is_active),
      average_rating: null,
      total_reviews: null,
    };
  } finally {
    clearTimeout(timeout);
  }
}

// ============================================
// REACT QUERY HOOKS
// ============================================

/**
 * Product list hook with instant display from localStorage cache.
 *
 * Strategy:
 * - initialData from localStorage → instant paint, no loading spinner
 * - staleTime 3min → background refetch after 3 minutes
 * - On error: returns stale cache gracefully
 * - Retry 2x with exponential backoff
 */
export function useProductList(options?: {
  category?: string;
  search?: string;
  limit?: number;
  enabled?: boolean;
}) {
  const { category, search, limit = DEFAULT_LIMIT, enabled = true } = options || {};

  return useQuery({
    queryKey: productKeys.list({ category, search, limit }),
    queryFn: () => fetchProductList({ category, search, limit }),
    staleTime: STALE_TIME,
    gcTime: GC_TIME,
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 5000),
    networkMode: 'offlineFirst',
    refetchOnWindowFocus: false, // Controlled globally in QueryClient (App.tsx)
    refetchOnReconnect: true,
    // Use localStorage cache as placeholder while fetching (supports per-category)
    placeholderData: () => {
      if (!search && typeof window !== 'undefined') {
        return getCachedProducts(category) || undefined;
      }
      return undefined;
    },
    enabled,
  });
}

/**
 * Single product detail hook.
 */
export function useProductDetail(slug: string | undefined) {
  return useQuery({
    queryKey: productKeys.detail(slug || ''),
    queryFn: () => fetchProductDetail(slug!),
    staleTime: STALE_TIME,
    gcTime: GC_TIME,
    enabled: !!slug,
    retry: 2,
    retryDelay: 1000,
    networkMode: 'offlineFirst',
    refetchOnWindowFocus: false, // Controlled globally
  });
}

/**
 * Prefetch products into React Query cache.
 */
export function usePrefetchProducts() {
  const queryClient = useQueryClient();

  const prefetchList = (options?: { category?: string; limit?: number }) => {
    queryClient.prefetchQuery({
      queryKey: productKeys.list(options || {}),
      queryFn: () => fetchProductList(options),
      staleTime: STALE_TIME,
    });
  };

  const prefetchDetail = (slug: string) => {
    queryClient.prefetchQuery({
      queryKey: productKeys.detail(slug),
      queryFn: () => fetchProductDetail(slug),
      staleTime: STALE_TIME,
    });
  };

  return { prefetchList, prefetchDetail };
}

/**
 * Pre-populate cache on app init.
 * Called once from App.tsx ProductPreload component.
 */
export async function prefetchAllProducts(queryClient: QueryClient) {
  // Check localStorage first — if fresh, seed React Query immediately
  const cached = getCachedProducts();
  if (cached && cached.length > 0) {
    queryClient.setQueryData(productKeys.list({ limit: DEFAULT_LIMIT }), cached);
    logger.log('[ProductQuery] Seeded from localStorage:', cached.length, 'products');
  }

  // Also seed popular categories from localStorage cache
  const popularCategories = ['Apps Premium', 'AI Tools', 'Streaming', 'Gaming'];
  for (const cat of popularCategories) {
    const catCached = getCachedProducts(cat);
    if (catCached && catCached.length > 0) {
      queryClient.setQueryData(productKeys.list({ category: cat, limit: DEFAULT_LIMIT }), catCached);
    }
  }

  // Background fetch fresh data
  try {
    const fresh = await fetchProductList({ limit: DEFAULT_LIMIT });
    if (fresh.length > 0) {
      queryClient.setQueryData(productKeys.list({ limit: DEFAULT_LIMIT }), fresh);
    }
    return fresh;
  } catch {
    return cached || [];
  }
}

// ============================================
// INFINITE SCROLL HOOK
// ============================================

const INFINITE_PAGE_SIZE = 24;

/**
 * Paginated product list with infinite scroll.
 * Uses cursor-based pagination via Supabase range().
 */
export function useInfiniteProducts(options?: {
  category?: string;
  search?: string;
  enabled?: boolean;
}) {
  const { category, search, enabled = true } = options || {};

  return useInfiniteQuery({
    queryKey: [...productKeys.lists(), 'infinite', { category, search }],
    queryFn: async ({ pageParam = 0 }) => {
      const offset = (pageParam as number) * INFINITE_PAGE_SIZE;

      // PENTING: Jangan pakai .eq('product_variants.is_active', true) di sini.
      // PostgREST mengartikannya sebagai INNER JOIN → produk tanpa active variants
      // tidak dikembalikan sama sekali. Filter is_active dilakukan client-side di bawah.
      let query = supabase
        .from('products')
        .select(`
          id, slug, name, image, category, created_at, updated_at,
          product_variants(
            id, product_id, name, price, original_price, stock,
            is_active, cashback_type, cashback_value
          )
        `, { count: 'exact' })
        .eq('is_active', true)
        .order('updated_at', { ascending: false })
        .range(offset, offset + INFINITE_PAGE_SIZE - 1);

      if (category && category !== 'all') query = query.eq('category', category);
      if (search?.trim()) query = query.ilike('name', `%${search.trim()}%`);

      const { data: products, error, count } = await query;

      if (error) {
        const msg = error.message || ''
        // Supabase paused atau koneksi gagal → kembalikan halaman kosong, jangan throw
        if (
          msg.includes('503') ||
          msg.includes('upstream connect') ||
          msg.includes('connection refused') ||
          msg.includes('project is paused') ||
          msg.includes('Failed to fetch')
        ) {
          logger.warn('[useInfiniteProducts] Supabase unavailable, page empty:', msg)
          return { products: [] as ProductListItem[], nextPage: undefined, totalCount: 0 }
        }
        // RLS error: tabel ada tapi anon tidak boleh SELECT → log jelas
        if (error.code === '42501' || msg.includes('permission denied')) {
          logger.error('[useInfiniteProducts] RLS/permission error on table "products". Check Supabase RLS policies for anon role.', msg)
        }
        // Kolom tidak ada → log jelas (biasanya terjadi setelah schema migration)
        if (error.code === '42703' || msg.includes('column') || msg.includes('does not exist')) {
          logger.error('[useInfiniteProducts] Column not found — schema mismatch after migration:', msg)
        }
        logger.error('[useInfiniteProducts] Supabase error code:', error.code, 'message:', msg)
        throw new Error(`Products query failed (${error.code || 'unknown'}): ${msg}`)
      }

      if (!products || products.length === 0) {
        return { products: [] as ProductListItem[], nextPage: undefined, totalCount: count || 0 };
      }

      const mapped: ProductListItem[] = products.map((p: any) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        image: p.image,
        category: p.category,
        created_at: p.created_at,
        // Filter active variants client-side
        product_variants: (p.product_variants || []).filter((v: any) => v.is_active),
        average_rating: null,
        total_reviews: null,
      }));

      // Cache first page to localStorage for instant paint next time
      if (pageParam === 0 && !search) {
        setCachedProducts(mapped, category);
      }

      const hasMore = count !== null
        ? offset + mapped.length < count
        : mapped.length === INFINITE_PAGE_SIZE;

      return {
        products: mapped,
        nextPage: hasMore ? (pageParam as number) + 1 : undefined,
        totalCount: count || 0,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
    initialPageParam: 0,
    staleTime: STALE_TIME,
    gcTime: GC_TIME,
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 5000),
    refetchOnWindowFocus: false, // Controlled globally
    refetchOnReconnect: true,
    enabled,
  });
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

export function getLowestPrice(variants: ProductVariant[]): number {
  if (!variants || variants.length === 0) return 0;
  const activeVariants = variants.filter((v) => v.is_active);
  if (activeVariants.length === 0) return 0;
  return Math.min(...activeVariants.map((v) => v.price));
}

export function formatPrice(price: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(price);
}

export function createCategorySlug(category: string): string {
  return category.toLowerCase().replace(/\s+/g, '-');
}
