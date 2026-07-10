import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Star } from 'lucide-react';
import { getLowestPrice, formatPrice } from '@/hooks/useProductQuery';

/**
 * Resolve the best image URL for a bouquet product card.
 * Local webp files are served from Vercel CDN and load in <100ms.
 */
function getProductImageSrc(image: string | null, slug: string): string {
  if (image && image.startsWith('http')) return image;
  return `/images/products/${slug}.webp`;
}

// ──────────────────────────────────────────────────────────
// TYPES
// ──────────────────────────────────────────────────────────
export interface ProductCardVariant {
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

export interface ProductCardData {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  category: string;
  product_variants: ProductCardVariant[];
  average_rating?: number | null;
  total_reviews?: number | null;
}

interface ProductCardProps {
  product: ProductCardData;
  onHover?: (slug: string) => void;
  /** True for above-the-fold products (avoids lazy loading for LCP) */
  priority?: boolean;
  /** Locale base path e.g. "/id" */
  base?: string;
}

// ──────────────────────────────────────────────────────────
// COMPONENT
// ──────────────────────────────────────────────────────────
const ProductCard = memo(function ProductCard({
  product,
  onHover,
  priority = false,
  base = "/id",
}: ProductCardProps) {
  const lowestPrice = getLowestPrice(product.product_variants);
  const imgSrc = getProductImageSrc(product.image, product.slug);
  const variants = product.product_variants || [];

  const totalStock = variants
    .filter((v) => v.is_active)
    .reduce((sum, v) => sum + (v.stock ?? 0), 0);
  const hasVariantsData = product.product_variants !== undefined && product.product_variants !== null;
  const isOutOfStock = hasVariantsData && totalStock === 0;

  const rating = product.average_rating ?? 4.8;
  const reviews = product.total_reviews ?? 0;

  return (
    <Link
      to={`${base}/product/${product.slug}`}
      className={[
        'group relative rounded-2xl bg-white dark:bg-stone-900 overflow-hidden transition-all duration-300',
        isOutOfStock
          ? 'opacity-70 border border-stone-200 dark:border-stone-700'
          : 'border border-stone-200 dark:border-stone-800 shadow-sm hover:shadow-lg hover:-translate-y-1 hover:border-rose-200 dark:hover:border-stone-600',
      ].join(' ')}
      onMouseEnter={() => onHover?.(product.slug)}
    >
      {/* Out-of-stock ribbon */}
      {isOutOfStock && (
        <div className="absolute top-0 right-0 z-10 w-28 h-28 overflow-hidden pointer-events-none">
          <div className="absolute top-[14px] right-[-32px] bg-stone-400 dark:bg-stone-600 text-white text-[10px] font-semibold py-1 px-9 transform rotate-45 shadow whitespace-nowrap">
            Habis
          </div>
        </div>
      )}

      {/* Wishlist heart */}
      <button
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          // TODO: wire up wishlist store
        }}
        className="absolute top-2.5 right-2.5 z-20 w-8 h-8 rounded-full bg-white/80 dark:bg-stone-800/80 backdrop-blur-sm flex items-center justify-center text-stone-400 hover:text-[#C8796A] transition-colors shadow-sm opacity-0 group-hover:opacity-100"
        aria-label="Tambah ke wishlist"
      >
        <Heart className="h-4 w-4" />
      </button>

      {/* Product Image */}
      <div
        className={[
          'relative overflow-hidden',
          isOutOfStock ? 'bg-stone-100 dark:bg-stone-800/50' : 'bg-rose-50/40 dark:bg-stone-800',
        ].join(' ')}
      >
        <img
          src={imgSrc}
          alt={`${product.name} — buket bunga premium Aturla`}
          width={300}
          height={300}
          className={[
            'object-cover w-full aspect-square',
            isOutOfStock ? 'grayscale-[20%]' : 'transition-transform duration-500 group-hover:scale-105',
          ].join(' ')}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          fetchPriority={priority ? 'high' : 'low'}
          style={{ width: '100%', height: 'auto', aspectRatio: '1/1' }}
          onError={(e) => {
            const el = e.target as HTMLImageElement;
            const fallbackPng = `/images/products/${product.slug}.png`;
            const placeholder = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300' viewBox='0 0 300 300'%3E%3Crect fill='%23fce9e6' width='300' height='300'/%3E%3Ctext x='50%25' y='50%25' font-family='sans-serif' font-size='14' fill='%23C8796A' text-anchor='middle' dy='.3em'%3E🌸%3C/text%3E%3C/svg%3E`;
            if (el.src.endsWith('.webp') && !el.src.startsWith('data:')) {
              el.src = fallbackPng;
            } else if (!el.src.startsWith('data:')) {
              el.src = placeholder;
            }
          }}
        />
      </div>

      {/* Product Info */}
      <div className="p-3">
        <h3 className="font-display text-xs sm:text-sm font-semibold text-stone-800 dark:text-stone-100 group-hover:text-[#C8796A] transition-colors line-clamp-2 leading-snug mb-1.5">
          {product.name}
        </h3>

        {/* Rating */}
        {reviews > 0 && (
          <div className="flex items-center gap-1 mb-1.5">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            <span className="text-[11px] font-medium text-stone-600 dark:text-stone-400">
              {rating.toFixed(1)}
            </span>
            <span className="text-[11px] text-stone-400 dark:text-stone-500">
              ({reviews})
            </span>
          </div>
        )}

        {/* Price */}
        <div className="flex items-center justify-between">
          <p className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
            {lowestPrice > 0
              ? formatPrice(lowestPrice)
              : 'Hubungi Kami'}
          </p>
          {/* Category pill */}
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-900/20 text-[#C8796A] font-medium truncate max-w-[80px]">
            {product.category}
          </span>
        </div>
      </div>
    </Link>
  );
});

export default ProductCard;
