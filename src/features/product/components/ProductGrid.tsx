import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Shield, Zap, Headphones, Loader2, ChevronDown } from "lucide-react";

interface Props {
  searchQuery?: string;
  categoryFilter?: string;
}

const PRODUCTS_PER_PAGE = 24; // Load 24 products initially

interface Product {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  image: string | null;
  category: string;
  created_at: string;
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(price);
}

// Helper function to create URL-friendly slug
const createCategorySlug = (category: string): string => {
  return category.toLowerCase().replace(/\s+/g, '-');
};

// Helper function to get lowest price from product variants
const getLowestPrice = (variants: any[]): number => {
  const safeVariants = variants || [];
  if (safeVariants.length === 0) return 0;
  const activeVariants = safeVariants.filter((v) => v.is_active);
  if (activeVariants.length === 0) return 0;
  return Math.min(...activeVariants.map((v) => v.price));
};

export default function ProductGrid({ searchQuery, categoryFilter }: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<Record<string, any[]>>({});
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [showAll, setShowAll] = useState(false);

  const fetchProducts = useCallback(async (pageNum: number, append: boolean = false) => {
    try {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }

      // ─── Use /api/products (server-side proxy, no CORS) ─────────────
      // Direct Supabase calls from browser cause CORS errors when the
      // Supabase project is paused or when anon key is missing.
      const params = new URLSearchParams({ limit: '50' });
      if (categoryFilter && categoryFilter !== 'all') {
        params.set('category', categoryFilter);
      }

      let allData: any[] = [];

      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const res = await fetch(`/api/products?${params.toString()}`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        clearTimeout(timeout);

        if (res.ok) {
          const json = await res.json();
          allData = Array.isArray(json) ? json : [];
          // Normalize API response shape to local shape
          allData = allData.map((p: any) => ({
            id: p.id,
            slug: p.slug,
            name: p.name,
            image: p.image_url || p.image || null,
            category: p.category,
            created_at: p.created_at,
            product_variants: p.product_variants || [],
          }));
        }
      } catch (fetchErr) {
        console.error('[ProductGrid] fetch /api/products failed:', fetchErr);
        allData = [];
      }

      // Client-side pagination slice
      const from = pageNum * PRODUCTS_PER_PAGE;
      const to = from + PRODUCTS_PER_PAGE;
      const pageData = allData.slice(from, to);
      const moreAvailable = allData.length > to;

      if (append) {
        setProducts(prev => [...prev, ...pageData]);
      } else {
        setProducts(pageData);
      }

      // Organize variants by product_id
      const variantsMap: Record<string, any[]> = {};
      pageData.forEach((product: any) => {
        variantsMap[product.id] = product.product_variants || [];
      });
      setVariants(prev => ({ ...prev, ...variantsMap }));
      setHasMore(moreAvailable);
    } catch (err) {
      console.error('[ProductGrid] Error fetching products:', err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [categoryFilter]);

  useEffect(() => {
    setPage(0);
    fetchProducts(0, false);
  }, [categoryFilter, fetchProducts]);

  // Client-side search filter only (category sudah di-filter server-side)
  const filtered = products.filter((p) => {
    const matchesSearch = !searchQuery || p.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  const loadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    fetchProducts(nextPage, true);
  };

  if (loading) {
    return (
      <section id="products" className="py-8 pt-4">
        <div className="container">
          <div className="flex items-center justify-center h-64">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="products" className="py-8 pt-4">
      <div className="container">
        <div className="text-center mb-8">
          <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-3">
            Produk <span className="bg-gradient-to-r from-violet-600 to-indigo-500 bg-clip-text text-transparent">Langganan Premium</span>
          </h2>
          <p className="text-muted-foreground text-sm max-w-lg mx-auto">
            Pilihan lengkap produk digital premium dengan harga terbaik
          </p>
        </div>

        {/* Value Props */}
        <div className="flex items-center justify-center gap-4 sm:gap-10 w-full max-w-3xl mx-auto mb-10">
          {[
            { icon: Shield, label: "Pembayaran Aman", color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20" },
            { icon: Zap, label: "Pengiriman Instan", color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20" },
            { icon: Headphones, label: "Support 24/7", color: "text-blue-600 dark:text-blue-400", bg: "bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/20" },
          ].map(({ icon: Icon, label, color, bg }) => (
            <div key={label} className="flex flex-col items-center gap-2 text-center group flex-1">
              <div className={`w-11 h-11 sm:w-14 sm:h-14 rounded-2xl ${bg} border flex items-center justify-center group-hover:scale-110 transition-all`}>
                <Icon className={`h-5 w-5 sm:h-6 sm:w-6 ${color}`} />
              </div>
              <span className="text-xs sm:text-sm font-semibold text-foreground">{label}</span>
            </div>
          ))}
        </div>

        <div className="max-w-6xl mx-auto px-2 sm:px-4 lg:px-2">
          <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2 sm:gap-4 md:gap-7">
            {filtered.map((product) => {
              const productVariants = variants[product.id] || [];
              const lowestPrice = getLowestPrice(productVariants);

              // Calculate total stock across all variants
              const totalStock = productVariants
                .filter((v: any) => v.is_active)
                .reduce((sum: number, v: any) => sum + (v.stock ?? 0), 0);
              const isOutOfStock = totalStock === 0;

              return (
                <Link
                  key={product.id}
                  to={`/product/${product.slug}`}
                  className={`group flex flex-col h-full rounded-2xl bg-card border overflow-hidden card-hover transition-all duration-300 hover:-translate-y-1 relative ${isOutOfStock ? 'border-gray-300 dark:border-gray-600 opacity-75' : 'border-card-border hover:border-primary/50 hover:shadow-xl hover:shadow-purple-500/20'}`}
                  style={{ boxShadow: isOutOfStock ? 'none' : 'var(--shadow-card)' }}
                >
                  {/* Out of Stock Badge */}
                  {isOutOfStock && (
                    <div className="absolute top-2 left-2 z-10">
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold text-white bg-gray-500 dark:bg-gray-600">
                        Habis
                      </span>
                    </div>
                  )}

                  {/* Product Image - tight fit, no empty space */}
                  <div className={`relative aspect-square overflow-hidden ${isOutOfStock ? 'bg-gray-200 dark:bg-slate-800/50' : 'bg-gradient-to-br from-gray-100 to-gray-200 dark:from-slate-800 dark:to-slate-900'}`}>
                    <img
                      src={(() => {
                        const raw = product.image || `/images/products/${product.slug}.png`;
                        const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
                        if (raw.includes(SUPABASE_URL)) {
                          const url = new URL(raw);
                          url.searchParams.set('width', '300');
                          url.searchParams.set('height', '300');
                          url.searchParams.set('quality', '75');
                          url.searchParams.set('format', 'webp');
                          return url.toString();
                        }
                        return raw.replace(/\.png$/, '.webp');
                      })()}
                      alt={product.name}
                      width={213}
                      height={213}
                      className={`object-contain w-full h-full p-1 ${isOutOfStock ? 'grayscale-[30%]' : 'transition-transform group-hover:scale-110'}`}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        const el = e.target as HTMLImageElement;
                        const fallbackPng = product.image || `/images/products/${product.slug}.png`;
                        if (el.src.endsWith('.webp')) {
                          el.src = fallbackPng;
                        } else if (!el.src.includes('placeholder')) {
                          el.src = '/images/placeholder.svg';
                        }
                      }}
                    />
                  </div>

                  {/* Gradient Divider */}
                  <div className="h-[2px] bg-gradient-to-r from-violet-500 via-indigo-500 to-blue-500 opacity-60" />

                  {/* Product Info */}
                  <div className="p-2 sm:p-3 text-center bg-white dark:bg-card flex-1 flex flex-col justify-between">
                    {/* Category Pill Badge - styled like reference image */}
                    <div className="flex justify-center mb-1">
                      <span className="inline-flex items-center px-1.5 py-0.5 sm:px-2 sm:py-0.5 rounded-full bg-card border border-border dark:bg-slate-800 dark:border-slate-700 text-[9px] sm:text-[10px] font-semibold text-foreground uppercase tracking-wide shadow-sm">
                        {product.category.split(' ')[0].toUpperCase()}
                      </span>
                    </div>

                    <h3 className="font-display text-xs sm:text-sm font-bold text-foreground group-hover:text-primary transition-colors line-clamp-2 mb-0.5 sm:mb-1">
                      {product.name}
                    </h3>

                    <div className="space-y-0.5 pt-1 border-t border-border/50 mt-1">
                      <p className="text-[9px] sm:text-[10px] text-muted-foreground uppercase tracking-wider">Mulai dari</p>
                      <p className="text-sm sm:text-lg product-price font-black leading-tight text-gray-900 dark:text-white whitespace-nowrap">
                        {lowestPrice > 0 ? formatPrice(lowestPrice) : 'Hubungi Kami'}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {filtered.length === 0 && !loading && (
          <p className="text-center text-muted-foreground mt-8">Produk tidak ditemukan.</p>
        )}

        {/* Load More Button */}
        {hasMore && !searchQuery && (
          <div className="flex justify-center mt-8">
            <button
              onClick={loadMore}
              disabled={loadingMore}
              className="group inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-700 dark:text-gray-300 hover:border-[#685AFF] hover:text-[#685AFF] dark:hover:border-[#685AFF] dark:hover:text-[#685AFF] transition-all duration-200 hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loadingMore ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Memuat...
                </>
              ) : (
                <>
                  Tampilkan lebih banyak
                  <ChevronDown className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        )}

      </div>
    </section>
  );
}
