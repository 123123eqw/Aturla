/**
 * Boot-time cache seeding.
 *
 * Dipanggil SEBELUM React render (di main.tsx) untuk seed React Query cache
 * dengan data dari localStorage. Hasilnya: ProductGridOptimized dan
 * CategoriesSection langsung punya data saat mount — tidak ada loading spinner,
 * tidak ada skeleton flicker pada kunjungan berulang.
 *
 * Urutan prioritas seed:
 * 1. localStorage (data real dari Supabase — paling akurat, max 5 menit)
 * 2. staticProducts (data hardcoded dari src/data/products.ts — selalu ada,
 *    tidak punya `stock` realtime tapi cukup untuk first paint yang tidak kosong)
 *
 * Data yang diseed tidak dianggap "fresh" — React Query akan background-refetch
 * setelah staleTime habis (5 menit). Seed hanya mencegah flash kosong.
 */

import { queryClient } from './queryClient';
import { productKeys } from '@/hooks/useProductQuery';
import { products as staticProducts } from '@/data/products';
import type { ProductListItem } from '@/hooks/useProductQuery';

const CACHE_KEY_ALL = 'zuxop_products_v3';
const CACHE_KEY_PREFIX = 'zuxop_products_cat_v3_';
// 7 hari — match STALE_TIME di useProductQuery.
// Data valid selama seminggu, hanya invalid saat admin update produk.
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000;

interface StoredProducts {
  data: unknown[];
  ts: number;
}

function readFromStorage(key: string): unknown[] | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredProducts;
    if (Date.now() - parsed.ts > CACHE_TTL) {
      localStorage.removeItem(key);
      return null;
    }
    if (!Array.isArray(parsed.data) || parsed.data.length === 0) return null;
    // Hanya pakai cache yang punya variant data (cegah "Stock Habis" flash)
    const hasVariants = (parsed.data as any[]).some(
      (p) => Array.isArray(p.product_variants) && p.product_variants.length > 0
    );
    if (!hasVariants) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

/**
 * Convert static Product (dari src/data/products.ts) ke ProductListItem
 * yang compatible dengan useProductList / ProductCard.
 *
 * Static products punya `packages` (bukan `product_variants`) dan `logo`
 * (bukan `image`). Di-convert supaya ProductCard bisa render tanpa error.
 * Stok tidak tersedia di static data — product_variants.stock = 1
 * (tampilkan sebagai "tersedia" bukan "habis").
 */
function staticToListItem(p: typeof staticProducts[0]): ProductListItem {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    image: p.logo,   // static products pakai `logo` untuk thumbnail
    category: p.category,
    created_at: new Date().toISOString(),
    product_variants: p.packages.map((pkg, i) => ({
      id: `${p.id}-pkg-${i}`,
      product_id: p.id,
      name: pkg.duration,
      price: pkg.price,
      original_price: pkg.originalPrice ?? null,
      stock: 1,        // unknown — tampilkan sebagai tersedia
      is_active: true,
    })),
    average_rating: null,
    total_reviews: null,
  };
}

export function seedQueryCacheFromStorage(): void {
  try {
    // ── 1. Coba seed dari localStorage (data real) ────────────────────────
    const allProducts = readFromStorage(CACHE_KEY_ALL);
    if (allProducts) {
      queryClient.setQueryData(productKeys.list({ limit: 50 }), allProducts);
    }

    // Per-category localStorage caches
    const keysToSeed: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(CACHE_KEY_PREFIX)) keysToSeed.push(key);
    }
    for (const key of keysToSeed) {
      const categorySlug = key.slice(CACHE_KEY_PREFIX.length);
      const categoryName = categorySlug
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
      const cached = readFromStorage(key);
      if (cached) {
        queryClient.setQueryData(
          productKeys.list({ category: categoryName, limit: 50 }),
          cached,
        );
      }
    }

    // ── 2. Fallback: seed dari staticProducts jika localStorage kosong ────
    const cachedExists = queryClient.getQueryData(
      // Key harus PERSIS sama dengan yang dipakai useProductList({ limit: 50 })
      // yaitu { category: undefined, search: undefined, limit: 50 }
      productKeys.list({ category: undefined, search: undefined, limit: 50 })
    );
    if (!cachedExists) {
      const staticAsListItems = staticProducts.map(staticToListItem);
      queryClient.setQueryData(
        productKeys.list({ category: undefined, search: undefined, limit: 50 }),
        staticAsListItems,
      );
    }
  } catch {
    // Jangan crash kalau localStorage tidak tersedia (private browsing, dll)
  }
}
