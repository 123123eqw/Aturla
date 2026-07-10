import { memo } from 'react';
import { getLowestPrice, formatPrice } from '@/hooks/useProductQuery';

// ============================================
// LOCAL STORAGE CACHE READER
// ============================================
const CACHE_KEY = 'zuxop_products_v4';
const CACHE_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 hari — match useProductQuery

interface CachedVariant {
  id: string;
  product_id: string;
  name: string;
  price: number;
  original_price?: number;
  stock: number;
  is_active: boolean;
}

interface CachedProduct {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  category: string;
  product_variants: CachedVariant[];
}

function getCachedProducts(): CachedProduct[] | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as { data: CachedProduct[]; ts: number };
    if (Date.now() - parsed.ts > CACHE_DURATION) {
      return null;
    }

    return parsed.data;
  } catch {
    return null;
  }
}

// ============================================
// REAL PRODUCT SKELETON (uses cached data)
// ============================================

interface RealProductSkeletonProps {
  product: CachedProduct;
}

/**
 * Shows real product data (image, name, lowest price from variants)
 * with a pulse/loading overlay effect.
 * Never shows "Hubungi Kami" or "Habis" — only real available products with price.
 */
const RealProductSkeleton = memo(function RealProductSkeleton({
  product,
}: RealProductSkeletonProps) {
  const lowestPrice = getLowestPrice(product.product_variants || []);

  return (
    <div className="group rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm animate-pulse">
      {/* Product Image - with pulse overlay */}
      <div className="relative overflow-hidden p-1 bg-gray-50 dark:bg-gray-800">
        <img
          src={product.image || `/images/products/${product.slug}.webp`}
          alt={product.name}
          width={160}
          height={160}
          className="object-contain w-full aspect-square opacity-60"
          loading="lazy"
          decoding="async"
          onError={(e) => {
            (e.target as HTMLImageElement).src =
              '/images/placeholder.svg';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-white/20 to-white/40 dark:from-transparent dark:via-gray-900/20 dark:to-gray-900/40" />
      </div>

      {/* Product Info */}
      <div className="p-1.5 text-center bg-white dark:bg-gray-900">
        <h3 className="font-heading text-[11px] sm:text-xs font-semibold text-gray-400 dark:text-gray-500 line-clamp-2 leading-tight">
          {product.name}
        </h3>

        <div className="mt-1">
          <p className="text-[9px] text-gray-300 dark:text-gray-600 uppercase tracking-wider">
            Mulai Dari
          </p>
          {lowestPrice > 0 ? (
            <p className="text-xs sm:text-sm font-heading font-bold text-gray-400 dark:text-gray-500 leading-tight">
              {formatPrice(lowestPrice)}
            </p>
          ) : (
            <div className="h-4 w-16 rounded bg-gray-200 dark:bg-slate-700 mx-auto" />
          )}
        </div>
      </div>
    </div>
  );
});

// ============================================
// GENERIC SKELETON (no data available)
// ============================================

/**
 * Pure placeholder skeleton when no cached data is available.
 * Matches ProductCard layout dimensions.
 */
export const ProductCardSkeleton = memo(function ProductCardSkeleton() {
  return (
    <div className="flex flex-col h-full rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm animate-pulse">
      {/* Image skeleton */}
      <div className="relative p-1 bg-gray-50 dark:bg-gray-800">
        <div className="w-full aspect-square rounded bg-gradient-to-br from-gray-200 to-gray-300 dark:from-slate-700 dark:to-slate-800" />
      </div>

      {/* Product Info skeleton */}
      <div className="p-1.5 text-center bg-white dark:bg-gray-900">
        {/* Title skeleton */}
        <div className="space-y-1 mb-1">
          <div className="h-3 w-full rounded bg-gray-200 dark:bg-slate-700 mx-auto" />
          <div className="h-3 w-3/4 rounded bg-gray-200 dark:bg-slate-700 mx-auto" />
        </div>

        {/* Price section skeleton */}
        <div className="mt-1 space-y-1">
          <div className="h-2 w-12 rounded bg-gray-200 dark:bg-slate-700 mx-auto" />
          <div className="h-4 w-16 rounded bg-gray-200 dark:bg-slate-700 mx-auto" />
        </div>
      </div>
    </div>
  );
});

// ============================================
// PRODUCT GRID SKELETON
// ============================================

interface ProductGridSkeletonProps {
  count?: number;
}

/**
 * Product Grid Skeleton - uses real cached products when available.
 * Only shows products that have a valid lowest price (> 0) from variants.
 * Falls back to generic placeholder skeletons if no cache.
 */
export const ProductGridSkeleton = memo(function ProductGridSkeleton({
  count = 24,
}: ProductGridSkeletonProps) {
  const cachedProducts = getCachedProducts();

  // Filter to only show products with a real price from variants (no "Hubungi Kami")
  const validProducts = cachedProducts
    ? cachedProducts.filter((p) => {
      const price = getLowestPrice(p.product_variants || []);
      return price > 0;
    })
    : [];

  const realCount = Math.min(validProducts.length, count);
  const remainingCount = count - realCount;

  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-1.5 sm:gap-2">
      {/* Real products with skeleton effect */}
      {validProducts.slice(0, realCount).map((product) => (
        <RealProductSkeleton key={product.id} product={product} />
      ))}
      {/* Fill remaining with generic skeletons */}
      {remainingCount > 0 &&
        Array.from({ length: remainingCount }).map((_, index) => (
          <ProductCardSkeleton key={`skeleton-${index}`} />
        ))}
    </div>
  );
});

// ============================================
// FULL PRODUCT SECTION SKELETON
// ============================================

export const ProductSectionSkeleton = memo(function ProductSectionSkeleton() {
  return (
    // Sama persis dengan ProductGridOptimized section: py-2 bg-white dark:bg-gray-950
    // Ini mencegah CLS saat skeleton di-swap ke konten nyata
    <section id="products" className="py-2 bg-white dark:bg-gray-950">
      <div className="container">
        {/* Header placeholder — same height as real header */}
        <div className="text-center mb-3">
          <div className="h-7 w-64 md:w-80 rounded-lg bg-gray-200 dark:bg-slate-700 mx-auto mb-1 animate-pulse" />
          <div className="h-4 w-48 rounded bg-gray-200 dark:bg-slate-700 mx-auto animate-pulse" />
        </div>

        {/* Product Grid skeleton — 6 cols matches the real grid */}
        <div className="max-w-6xl mx-auto">
          <ProductGridSkeleton count={18} />
        </div>
      </div>
    </section>
  );
});

// ============================================
// INLINE SKELETON
// ============================================

export const InlineSkeleton = memo(function InlineSkeleton({
  className = '',
}: {
  className?: string;
}) {
  return (
    <div className={`animate-pulse bg-gray-200 dark:bg-slate-700 rounded ${className}`} />
  );
});

export default ProductGridSkeleton;
