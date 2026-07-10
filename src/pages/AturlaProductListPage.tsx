/**
 * Generic product listing page for each Aturla category.
 * Used by: /buket, /gift, /hampers, /paperbag, /akrilik
 * Receives config via props or reads from URL pathname.
 */
import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, ChevronRight, Home, SlidersHorizontal, Loader2, ArrowRight } from "lucide-react";
import SEO from "@/shared/components/SEO";
import { Header, Footer } from "@/shared/components";
import MobileBottomNav from "@/components/MobileBottomNav";
import ProductCard from "@/components/product/ProductCard";
import { useLocale } from "@/context/LocaleContext";
import { useInfiniteProducts, useDebounce } from "@/hooks";

// ── Category config ───────────────────────────────────────────────────────────
export interface CategoryConfig {
  title: string;
  description: string;
  keywords: string;
  category: string;        // DB category filter value
  subcategories?: Array<{ id: string; label: string }>;
  heroEmoji?: string;
  heroBg?: string;
}

interface Props {
  config: CategoryConfig;
}

export default function AturlaProductListPage({ config }: Props) {
  const { locale } = useLocale();
  const base = `/${locale}`;
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [subcat, setSubcat] = useState(searchParams.get("type") || "all");
  const debSearch = useDebounce(search, 400);

  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage, refetch } =
    useInfiniteProducts({
      category: config.category !== "all" ? config.category : undefined,
      search: debSearch || undefined,
    });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const products = data?.pages?.flatMap((p) => p.products) ?? [];

  return (
    <>
      <SEO
        title={`${config.title} – Aturla`}
        description={config.description}
        keywords={config.keywords}
      />
      <Header />

      <main className="pt-16 pb-20 lg:pb-6 min-h-screen bg-[#fdf8f5] dark:bg-stone-950">

        {/* Hero strip */}
        <div className={`${config.heroBg || "bg-white dark:bg-stone-900"} border-b border-stone-100 dark:border-stone-800`}>
          <div className="container py-5">
            <nav className="flex items-center gap-1.5 text-xs text-stone-400 mb-3">
              <Link to={base} className="flex items-center gap-1 hover:text-[#C8796A]">
                <Home className="w-3.5 h-3.5" /> Beranda
              </Link>
              <ChevronRight className="w-3 h-3" />
              <Link to={`${base}/categories`} className="hover:text-[#C8796A]">Kategori</Link>
              <ChevronRight className="w-3 h-3" />
              <span className="text-stone-600 dark:text-stone-300 font-medium truncate">{config.title}</span>
            </nav>

            <div className="flex items-center gap-3 mb-4">
              {config.heroEmoji && (
                <span className="text-3xl">{config.heroEmoji}</span>
              )}
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-stone-800 dark:text-stone-100">{config.title}</h1>
                <p className="text-stone-500 text-xs sm:text-sm mt-0.5">{config.description}</p>
              </div>
            </div>

            {/* Search */}
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Cari ${config.title.toLowerCase()}...`}
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm text-stone-800 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#C8796A]/30 focus:border-[#C8796A] transition-all"
              />
            </div>
          </div>
        </div>

        {/* Subcategory pills */}
        {config.subcategories && config.subcategories.length > 0 && (
          <div className="bg-white/90 dark:bg-stone-900/90 backdrop-blur-md border-b border-stone-100 dark:border-stone-800 sticky top-16 z-40">
            <div className="container py-2.5">
              <div className="flex gap-2 overflow-x-auto scrollbar-hide">
                <button
                  onClick={() => setSubcat("all")}
                  className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap flex-shrink-0 transition-all ${
                    subcat === "all"
                      ? "bg-[#C8796A] text-white"
                      : "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300"
                  }`}
                >
                  Semua
                </button>
                {config.subcategories.map((sc) => (
                  <button
                    key={sc.id}
                    onClick={() => setSubcat(sc.id)}
                    className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap flex-shrink-0 transition-all ${
                      subcat === sc.id
                        ? "bg-[#C8796A] text-white"
                        : "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300"
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Product grid */}
        <div className="container py-5">
          {isLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-7 h-7 animate-spin text-[#C8796A]" />
            </div>
          ) : products.length === 0 ? (
            <div className="py-16 text-center">
              <span className="text-5xl block mb-4">{config.heroEmoji || "🌸"}</span>
              <p className="text-stone-500 font-medium mb-1">Belum ada produk</p>
              <p className="text-stone-400 text-sm">
                {debSearch ? `Tidak ada hasil untuk "${debSearch}"` : "Segera hadir!"}
              </p>
            </div>
          ) : (
            <>
              <p className="text-xs text-stone-400 mb-3">{products.length} produk</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} base={base} />
                ))}
              </div>

              {hasNextPage && (
                <div className="mt-8 flex justify-center">
                  <button
                    onClick={() => fetchNextPage()}
                    disabled={isFetchingNextPage}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-sm font-medium text-stone-700 dark:text-stone-300 hover:border-[#C8796A] hover:text-[#C8796A] transition-all disabled:opacity-50"
                  >
                    {isFetchingNextPage ? <><Loader2 className="w-4 h-4 animate-spin" />Memuat...</> : "Lihat Lebih Banyak"}
                  </button>
                </div>
              )}
              {!hasNextPage && products.length > 0 && (
                <p className="text-center text-xs text-stone-400 mt-8">Semua produk sudah ditampilkan ✨</p>
              )}
            </>
          )}
        </div>
      </main>

      <Footer />
      <MobileBottomNav />
    </>
  );
}
