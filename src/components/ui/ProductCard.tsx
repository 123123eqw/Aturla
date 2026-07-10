// src/components/ui/ProductCard.tsx
// Dioptimasi: React.memo, lazy image, skeleton, no layout shift
// [FIX] Disesuaikan dengan skema aktual: image (bukan thumbnail_url), is_active (bukan is_available)

import { memo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ProductCard as ProductCardType } from '@/lib/supabase-optimized'

// Format harga ke Rupiah
const formatPrice = (price: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(price)

interface ProductCardProps {
  product: ProductCardType
  priority?: boolean
}

// ── Image dengan lazy load & skeleton ───────────────────────────────
function ProductImage({ src, alt, priority }: { src: string | null; alt: string; priority?: boolean }) {
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(false)
  const hasSrc = !!src && !error

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-gray-100">
      {!loaded && !error && (
        <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200" />
      )}

      {!hasSrc && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 text-gray-400 text-xs">
          No image
        </div>
      )}

      {hasSrc && (
        <img
          src={src!}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          className={`h-full w-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
          onLoad={() => setLoaded(true)}
          onError={() => { setError(true); setLoaded(true) }}
          width={300}
          height={300}
        />
      )}
    </div>
  )
}

// ── Product Card ──────────────────────────────────────────────────────
export const ProductCard = memo(function ProductCard({ product, priority = false }: ProductCardProps) {
  // `price` tidak ada di ProductCard type (harga di product_variants).
  // Komponen ini hanya render original_price sebagai referensi jika ada.
  const hasOriginalPrice = !!product.original_price && product.original_price > 0

  return (
    <Link
      to={`/produk/${product.slug}`}
      className="group flex flex-col rounded-xl border border-gray-100 bg-white p-3 shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5"
      onMouseEnter={() => {
        import('@/pages/ProductPage')
      }}
    >
      <ProductImage
        src={product.image}
        alt={`${product.name} — ${product.category || 'Produk Digital'} murah di Zuxop`}
        priority={priority}
      />

      <div className="mt-2 flex flex-col gap-1">
        <p className="line-clamp-2 text-sm font-medium text-gray-800 leading-snug">
          {product.name}
        </p>

        {hasOriginalPrice && (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-gray-400 line-through">
              {formatPrice(product.original_price!)}
            </span>
          </div>
        )}

        <p className="text-xs text-gray-500">{product.category}</p>
      </div>
    </Link>
  )
})

// ── Skeleton untuk loading state ─────────────────────────────────────
export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col rounded-xl border border-gray-100 bg-white p-3">
      <div className="aspect-square w-full animate-pulse rounded-lg bg-gray-200" />
      <div className="mt-2 space-y-2">
        <div className="h-4 w-full animate-pulse rounded bg-gray-200" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-gray-200" />
        <div className="h-5 w-1/2 animate-pulse rounded bg-gray-200" />
      </div>
    </div>
  )
}
