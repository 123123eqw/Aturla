import { Redis } from '@upstash/redis'

// Validate environment variables
const redisUrl = process.env.UPSTASH_REDIS_REST_URL
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN

// Check if Redis is properly configured
export const isRedisConfigured = !!(redisUrl && redisToken)

if (!isRedisConfigured) {
  console.warn('[Redis] WARNING: UPSTASH_REDIS_REST_URL atau UPSTASH_REDIS_REST_TOKEN tidak ditemukan.')
  console.warn('[Redis] Fitur caching dan rate limiting akan dinonaktifkan.')
}

// Mock Redis for when env vars are missing - prevents null reference crashes
const mockRedis = {
  get: async () => null,
  set: async () => 'OK',
  del: async () => 0,
  keys: async () => [],
  mget: async () => [],
  pipeline: () => ({ exec: async () => [] }),
} as unknown as Redis

// Singleton Redis client — dipakai di semua API routes
export const redis: Redis = redisUrl && redisToken
  ? new Redis({ url: redisUrl, token: redisToken })
  : mockRedis

// ─── Cache Key Helpers ──────────────────────────────────────────
// v3: bumped to bust stale empty-array cache from Supabase throttling incident
//     also switches sort from updated_at DESC → created_at ASC (upload order)
export const CACHE_KEYS = {
  productsAll: () => 'zuxop:products:all:v3',
  productsByCategory: (category: string) => `zuxop:products:cat:${category}:v3`,
  productsFeatured: () => 'zuxop:products:featured:v3',
  productDetail: (slug: string) => `zuxop:product:${slug}`,
  ppobProviders: (type: string) => `zuxop:ppob:providers:${type}`,
} as const

// ─── TTL dalam detik ─────────────────────────────────────────────
//
//  Kebijakan cache Redis (server-side):
//
//  PRODUK (apps premium, kategori, dll):
//    → 7 hari (604.800s) — event-driven invalidation via admin update
//    → Tidak expired otomatis, hanya di-clear saat admin update produk
//
//  NOKOS DATA (apps, negara, operator, harga, stok):
//    → Sync 2x sehari (setiap 12 jam)
//    → TTL Redis = 47 jam (169.200s) — sedikit < 48 jam
//    → Expired tepat sebelum sync berikutnya di hari ke-2
//
//  NOKOS LOGO:
//    → Tidak di-cache di Redis — dihasilkan client-side via getServiceIcon()
//    → Flagcdn + Google Favicon CDN, tidak pernah berubah, tidak perlu invalidate

export const TTL = {
  // Nokos catalog — 47 jam (selaras sync 2x sehari, 2 hari interval)
  NOKOS_CATALOG_FULL: 169_200,  // 47 jam
  NOKOS_APPS: 169_200,
  NOKOS_COUNTRIES: 169_200,
  NOKOS_APPS_FOR_COUNTRY: 169_200,
  NOKOS_COUNTRIES_FOR_APP: 169_200,
  NOKOS_SERVICES: 169_200,
  NOKOS_OPERATORS: 169_200,
  NOKOS_PRODUCTS: 169_200,

  // Produk catalog — 7 hari, hanya invalid saat admin update
  PRODUCTS_LIST: 604_800,  // 7 hari
  PRODUCT_DETAIL: 604_800,  // 7 hari
  PRODUCTS_FEATURED: 604_800,  // 7 hari
  PPOB_PROVIDERS: 3_600,  // 1 jam
} as const
