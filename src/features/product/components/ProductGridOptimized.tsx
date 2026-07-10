import { memo, useCallback, useState, useMemo } from "react";
import { AlertCircle, RefreshCw, ChevronDown, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useProductList, usePrefetchProducts, type ProductListItem } from "@/hooks/useProductQuery";
import { ProductSectionSkeleton } from "@/components/skeletons/ProductSkeleton";
import ProductCard from "@/components/product/ProductCard";
import { products as staticProducts } from "@/data/products";
import { useLocale } from "@/context/LocaleContext";

interface Props {
  /** Search term (already server-side filtered by useProductList) */
  searchQuery?: string;
  /** Category filter (already server-side filtered by useProductList) */
  categoryFilter?: string;
  /** Show load-more toggle for homepage (client-side limit) */
  showLoadMore?: boolean;
  /** Hide section header */
  hideHeader?: boolean;
}

/**
 * Optimized Product Grid Component
 * - Uses React Query for caching
 * - Skeleton loading (no layout shift)
 * - Error handling with retry
 * - Image lazy loading
 * - Prefetch on hover
 */
// Semua produk ditampilkan langsung — tidak ada batas/show more di homepage
// Jumlah produk maksimal 200, tidak perlu pagination client-side
const PRODUCTS_PER_PAGE = Infinity;

function ProductGridOptimized({ searchQuery, categoryFilter, showLoadMore = false, hideHeader = false }: Props) {
  const [showAll, setShowAll] = useState(true);
  const { t } = useTranslation();
  const { locale } = useLocale();
  const base = `/${locale}`;

  const {
    data: products = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    isPending,
    isRefetching
  } = useProductList({
    category: categoryFilter,
    search: searchQuery,
  });

  // Fallback to static products if API returns empty (for immediate display)
  //
  // Performance fix (was flashing "Stock Habis" on every cached load):
  //   The previous logic returned the static fallback (`staticProducts`) the
  //   moment the API was in-flight. Those static entries don't have a
  //   `product_variants` field, so ProductCard treated them as "no stock data"
  //   and hid the ribbon — fine. But after the API resolved with REAL data
  //   that contained products whose `product_variants` array was empty (a
  //   common race when the variants query returns no rows), every card
  //   flashed "Stock Habis" until the next refetch.
  //
  //   New strategy: only render the badge for products that ACTUALLY have
  //   variant data. We do that in ProductCard by treating empty
  //   `product_variants` as "no stock data" instead of "out of stock".
  //   Here we make sure the placeholder is only ever shown if the real
  //   products list is missing entirely (no false empty variants).
  // Map static fallback products (which use `packages`) into the ProductListItem
  // shape (which uses `product_variants`) so ProductCard can read prices correctly.
  // Without this mapping, getLowestPrice always returns 0 → "Hubungi Kami" on every card.
  const staticFallback = useMemo((): ProductListItem[] => {
    return staticProducts.map((p, i) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      image: p.logo || null,
      category: p.category,
      created_at: new Date(0).toISOString(),
      product_variants: (p.packages || []).map((pkg, j) => ({
        id: `${p.id}-pkg-${j}`,
        product_id: p.id,
        name: pkg.duration,
        price: pkg.price,
        original_price: pkg.originalPrice,
        stock: 1,
        is_active: true,
      })),
      average_rating: null,
      total_reviews: null,
    }));
  }, []);

  const displayData = useMemo(() => {
    if (products && products.length > 0) return products;
    if (isError) return [];
    if (searchQuery) return [];
    return staticFallback;
  }, [products, isError, searchQuery, staticFallback]);

  const { prefetchDetail } = usePrefetchProducts();

  // Client-side limit for homepage "show more" toggle
  // (Server already filtered by category/search; we only paginate client-side here)
  const displayProducts = showLoadMore && !showAll
    ? displayData.slice(0, PRODUCTS_PER_PAGE)
    : displayData;
  const hasMore = displayData.length > PRODUCTS_PER_PAGE;

  // Prefetch product detail on hover
  const handleProductHover = useCallback((slug: string) => {
    prefetchDetail(slug);
  }, [prefetchDetail]);

  // Show skeleton on first load when there's no data to display.
  // For search queries: always show skeleton while fetching (no static fallback is used).
  // For homepage: localStorage cache means displayData is usually populated immediately.
  const showSkeleton = (isLoading || isPending) && displayData.length === 0;
  if (showSkeleton) {
    return <ProductSectionSkeleton />;
  }

  // Error state - only show if truly no data available
  if (isError && displayData.length === 0) {
    return (
      <section id="products" className="py-12 bg-white dark:bg-stone-950">
        <div className="container">
          <div className="flex flex-col items-center justify-center py-16 px-4">
            <div className="w-16 h-16 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center mb-4">
              <AlertCircle className="w-8 h-8 text-red-500" />
            </div>
            <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100 mb-2">
              {t('productGrid.errorTitle', 'Gagal Memuat Produk')}
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center mb-6 max-w-md">
              {error instanceof Error ? error.message : t('productGrid.errorMessage', 'Terjadi kesalahan saat memuat produk. Silakan coba lagi.')}
            </p>
            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C8796A] text-white font-medium text-sm hover:bg-[#b86a5b] transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
              {isFetching ? t('productGrid.loading', 'Memuat...') : t('productGrid.tryAgain', 'Coba Lagi')}
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="products" className="py-2 bg-white dark:bg-gray-950">
      <div className="container">
        {/* Error Banner - Show when using cached data but fetch failed */}
        {isError && displayData.length > 0 && (
          <div className="mb-2 p-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
              <WifiOff className="w-4 h-4" />
              <span className="text-sm">{t('productGrid.offlineMode', 'Mode offline - Menampilkan data tersimpan')}</span>
            </div>
            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="text-xs px-3 py-1.5 rounded bg-rose-100 dark:bg-rose-900/20 text-[#C8796A] hover:bg-rose-200 transition-colors disabled:opacity-50"
            >
              {isFetching ? t('productGrid.connecting', 'Menyambung...') : t('productGrid.connect', 'Sambungkan')}
            </button>
          </div>
        )}

        {/* Header - Hidden when hideHeader is true */}
        {!hideHeader && (
          <div className="text-center mb-3">
            <h2 className="font-heading text-xl md:text-2xl font-bold text-gray-900 dark:text-white mb-1">
              {t('productGrid.title')}
            </h2>
            <p className="text-gray-500 dark:text-gray-400 text-xs max-w-lg mx-auto">
              {t('productGrid.subtitle')}
            </p>
          </div>
        )}

        {/* Product Grid */}
        <div className="max-w-6xl mx-auto relative">
          {/* Subtle refresh indicator - only shown in header area, not blocking content */}
          {isFetching && !isLoading && displayData.length > 0 && (
            <div className="absolute top-0 right-0 z-10 p-2">
              <div className="w-5 h-5 border-2 border-[#685AFF]/30 border-t-[#685AFF] rounded-full animate-spin" />
            </div>
          )}

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-1 sm:gap-1.5">
            {displayProducts.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                onHover={handleProductHover}
                priority={index < 12}
                base={base}
              />
            ))}
          </div>

          {/* Load More Button - only on homepage */}
          {showLoadMore && !searchQuery && hasMore && (
            <div className="flex justify-center mt-6">
              <button
                onClick={() => setShowAll(!showAll)}
                className="group inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-sm font-medium text-stone-700 dark:text-stone-300 hover:border-[#C8796A] hover:text-[#C8796A] dark:hover:border-[#C8796A] dark:hover:text-[#C8796A] transition-all duration-200 hover:shadow-md"
              >
                {showAll ? t('productGrid.showLess') : t('productGrid.showMore')}
                <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${showAll ? 'rotate-180' : ''}`} />
              </button>
            </div>
          )}
        </div>

        {/* Empty State - Only show when truly no products and not loading */}
        {displayData.length === 0 && !isLoading && !isPending && !isFetching && !isRefetching && (
          <div className="text-center py-12">
            {searchQuery ? (
              <>
                <p className="text-muted-foreground font-medium">
                  {t('productGrid.notFound', 'Produk tidak ditemukan')}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  {t('productGrid.searchNotFoundHint', 'Coba kata kunci lain atau')} {' '}
                  <a href={`${base}/products`} className="text-[#C8796A] hover:underline">
                    {t('productGrid.seeAllProducts', 'lihat semua produk')}
                  </a>
                </p>
              </>
            ) : (
              <p className="text-muted-foreground">{t('productGrid.notFound')}</p>
            )}
          </div>
        )}

      </div>
    </section>
  );
}


export default memo(ProductGridOptimized);
