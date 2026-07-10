// src/components/ui/ProductGrid.tsx
// Grid produk dengan infinite scroll dan skeleton yang benar

import { useEffect, useRef, useCallback } from 'react'
import { ProductCard, ProductCardSkeleton } from './ProductCard'
import { useProductsInfinite } from '@/hooks/useProducts'

interface ProductGridProps {
  category: string
  columns?: 2 | 3 | 4
}

const COLUMN_CLASS = {
  2: 'grid-cols-2',
  3: 'grid-cols-2 sm:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4',
}

export function ProductGrid({ category, columns = 2 }: ProductGridProps) {
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
    error,
  } = useProductsInfinite(category)

  const observerRef = useRef<IntersectionObserver | null>(null)
  const sentinelRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (isFetchingNextPage) return
      if (observerRef.current) observerRef.current.disconnect()

      observerRef.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasNextPage) {
          fetchNextPage()
        }
      }, { rootMargin: '200px' })

      if (node) observerRef.current.observe(node)
    },
    [isFetchingNextPage, hasNextPage, fetchNextPage]
  )

  if (isError) {
    return (
      <div className="flex flex-col items-center py-12 text-center text-gray-500">
        <p className="text-sm">Gagal memuat produk</p>
        <p className="text-xs mt-1">{(error as Error).message}</p>
      </div>
    )
  }

  const allProducts = data?.pages.flatMap((p) => p.data) ?? []
  const totalCount = data?.pages[0]?.count ?? 0

  return (
    <div>
      {!isLoading && (
        <p className="mb-3 text-sm text-gray-500">
          {totalCount} produk tersedia
        </p>
      )}

      <div className={`grid gap-3 ${COLUMN_CLASS[columns]}`}>
        {isLoading &&
          Array.from({ length: 8 }).map((_, i) => (
            <ProductCardSkeleton key={`sk-${i}`} />
          ))
        }

        {allProducts.map((product, idx) => (
          <ProductCard
            key={product.id}
            product={product}
            priority={idx < 4}
          />
        ))}

        {isFetchingNextPage &&
          Array.from({ length: 4 }).map((_, i) => (
            <ProductCardSkeleton key={`sk-more-${i}`} />
          ))
        }
      </div>

      {hasNextPage && <div ref={sentinelRef} className="h-4 w-full" />}

      {!hasNextPage && allProducts.length > 0 && (
        <p className="mt-8 text-center text-sm text-gray-400">
          Semua {totalCount} produk sudah ditampilkan
        </p>
      )}
    </div>
  )
}
