import { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Search, SlidersHorizontal, RefreshCw, AlertCircle, Loader2, ChevronRight, Home, ArrowRight } from "lucide-react";
import { Header, Footer } from "@/shared/components";
import SEO from "@/shared/components/SEO";
import { useInfiniteProducts, useDebounce } from "@/hooks";
import ProductCard from "@/components/product/ProductCard";
import { ProductGridSkeleton } from "@/components/skeletons/ProductSkeleton";
import MobileBottomNav from "@/components/MobileBottomNav";
import { useLocale } from "@/context/LocaleContext";

// Bouquet categories matching reference image
const CATEGORIES = [
  { id: "all", label: "Semua" },
  { id: "Buket Bunga", label: "Buket Bunga" },
  { id: "Money Bouquet", label: "Money Bouquet" },
  { id: "Snack Bouquet", label: "Snack Bouquet" },
  { id: "Doll Bouquet", label: "Doll Bouquet" },
  { id: "Hampers", label: "Hampers & Gift Box" },
  { id: "Custom", label: "Custom" },
];

// Category cards shown below hero (matches reference "Kategori" screen)
const CATEGORY_CARDS = [
  { id: "Buket Bunga", label: "Buket Bunga", img: "/images/categories/buket-bunga.webp" },
  { id: "Money Bouquet", label: "Money Bouquet", img: "/images/categories/money-bouquet.webp" },
  { id: "Snack Bouquet", label: "Snack Bouquet", img: "/images/categories/snack-bouquet.webp" },
  { id: "Doll Bouquet", label: "Doll Bouquet", img: "/images/categories/doll-bouquet.webp" },
  { id: "Hampers", label: "Hampers & Gift Box", img: "/images/categories/hampers.webp" },
];

export default function ProductsPage() {
  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get("search") || "";
  const initialCategory = searchParams.get("category") || "all";
  const { locale } = useLocale();
  const base = `/${locale}`;

  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);

  const debouncedSearch = useDebounce(searchTerm, 400);
  const activeCategory = selectedCategory === "all" ? undefined : selectedCategory;

  const { data, isLoading, isError, error, fetchNextPage, hasNextPage, isFetchingNextPage, refetch } =
    useInfiniteProducts({ category: activeCategory, search: debouncedSearch || undefined });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const allProducts = data?.pages?.flatMap((p) => p.products) ?? [];

  return (
    <>
      <SEO
        title="Semua Produk Buket Bunga – Aturla"
        description="Temukan koleksi lengkap buket bunga handmade premium Aturla. Buket wisuda, ulang tahun, anniversary, money bouquet, snack bouquet, dan lebih banyak lagi."
        keywords="buket bunga, buket wisuda, money bouquet, snack bouquet, doll bouquet, hampers, custom bouquet"
      />
      <Header />

      <main className="min-h-screen bg-[#fdf8f5] dark:bg-stone-950 pb-20 lg:pb-0">
        {/* ── Hero / Search section ── */}
        <section className="bg-white dark:bg-stone-900 border-b border-stone-100 dark:border-stone-800 pt-20 pb-6">
          <div className="container">
            {/* Breadcrumb */}
            <nav className="flex items-center gap-1.5 text-xs text-stone-400 mb-5">
              <Link to={base} className="flex items-center gap-1 hover:text-[#C8796A] transition-colors">
                <Home className="w-3.5 h-3.5" /> Beranda
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-stone-600 dark:text-stone-300 font-medium">Shop</span>
            </nav>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-stone-800 dark:text-stone-100 mb-2">
              Koleksi Buket Aturla
            </h1>
            <p className="text-stone-500 text-sm mb-5">
              Temukan buket bunga handmade premium untuk setiap momen spesial
            </p>

            {/* Search bar */}
            <div className="relative max-w-lg">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                type="text"
                placeholder="Cari buket bunga..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-11 pr-4 py-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#C8796A]/30 focus:border-[#C8796A] text-sm transition-all"
              />
            </div>
          </div>
        </section>

        {/* ── Category filter pills ── */}
        <div className="sticky top-16 z-40 bg-white/90 dark:bg-stone-900/90 backdrop-blur-md border-b border-stone-100 dark:border-stone-800 shadow-sm">
          <div className="container py-3">
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide">
              <SlidersHorizontal className="w-4 h-4 text-stone-400 flex-shrink-0" />
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all flex-shrink-0 ${selectedCategory === cat.id
                    ? "bg-[#C8796A] text-white shadow-md"
                    : "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700"
                    }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── Category cards (shown on "all" with no search) ── */}
        {selectedCategory === "all" && !debouncedSearch && (
          <section className="container py-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-stone-800 dark:text-stone-100">Kategori</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {CATEGORY_CARDS.map(({ id, label, img }) => (
                <button
                  key={id}
                  onClick={() => setSelectedCategory(id)}
                  className="flex items-center gap-4 p-3 rounded-2xl bg-white dark:bg-stone-800 border border-stone-100 dark:border-stone-700 shadow-sm hover:shadow-md hover:border-rose-200 dark:hover:border-stone-600 transition-all group text-left"
                >
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-rose-50 dark:bg-stone-700 flex-shrink-0">
                    <img
                      src={img}
                      alt={label}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                      onError={(e) => { (e.target as HTMLImageElement).style.opacity = "0"; }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-stone-800 dark:text-stone-100 text-sm">{label}</p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">Lihat Koleksi →</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-[#C8796A] transition-colors flex-shrink-0" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* ── Product Grid ── */}
        <section id="products" className="container py-6 sm:py-8">
          {/* Selected category heading */}
          {selectedCategory !== "all" && (
            <div className="flex items-center gap-2 mb-5">
              <h2 className="font-display text-lg font-semibold text-stone-800 dark:text-stone-100">
                {CATEGORIES.find((c) => c.id === selectedCategory)?.label || selectedCategory}
              </h2>
              {allProducts.length > 0 && (
                <span className="text-sm text-stone-400">({allProducts.length} produk)</span>
              )}
            </div>
          )}

          {/* Error */}
          {isError && (
            <div className="mb-6 p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-red-700 dark:text-red-400 text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {error instanceof Error ? error.message : "Gagal memuat produk"}
              </div>
              <button
                onClick={() => refetch()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-100 dark:bg-red-800 text-red-700 dark:text-red-300 text-xs font-medium hover:bg-red-200 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Coba Lagi
              </button>
            </div>
          )}

          {/* Skeleton loading */}
          {isLoading && <ProductGridSkeleton count={12} />}

          {/* Grid */}
          {!isLoading && data && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                {allProducts.map((product) => (
                  <ProductCard key={product.id} product={product} base={base} />
                ))}
              </div>

              {/* Empty state */}
              {allProducts.length === 0 && (
                <div className="py-16 text-center">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-rose-50 dark:bg-stone-800 flex items-center justify-center">
                    <span className="text-2xl">🌸</span>
                  </div>
                  <p className="text-stone-500 dark:text-stone-400 mb-2 font-medium">Belum ada produk</p>
                  <p className="text-stone-400 text-sm">
                    {debouncedSearch ? `Tidak ada hasil untuk "${debouncedSearch}"` : "Coba kategori lain"}
                  </p>
                </div>
              )}

              {/* Load more */}
              {hasNextPage && (
                <div className="mt-8 flex justify-center">
                  <button
                    onClick={() => fetchNextPage()}
                    disabled={isFetchingNextPage}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-sm font-medium text-stone-700 dark:text-stone-300 hover:border-[#C8796A] hover:text-[#C8796A] transition-all disabled:opacity-50"
                  >
                    {isFetchingNextPage ? (
                      <><Loader2 className="w-4 h-4 animate-spin" /> Memuat...</>
                    ) : (
                      "Lihat Lebih Banyak"
                    )}
                  </button>
                </div>
              )}
              {!hasNextPage && allProducts.length > 0 && (
                <p className="text-center text-sm text-stone-400 dark:text-stone-500 mt-8">
                  Semua produk sudah ditampilkan ✨
                </p>
              )}
            </>
          )}
        </section>
      </main>

      <Footer />
      <MobileBottomNav />
    </>
  );
}
