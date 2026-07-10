import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { 
  Sparkles, 
  ShoppingCart, 
  TrendingUp,
  Loader2,
  ChevronRight,
  RefreshCw
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/shared/hooks";
import { useStore } from "@/store/useStore";
import { cn } from "@/lib/utils";

interface RecommendedProduct {
  id: string;
  name: string;
  slug: string;
  logo: string;
  category: string;
  price: number;
  original_price: number;
  rating: number;
  review_count: number;
  reason: "trending" | "similar" | "bestseller" | "new" | "frequently_bought";
}

interface ProductRecommendationsProps {
  productId?: string;
  category?: string;
  variant?: "default" | "compact" | "product-page";
  className?: string;
  limit?: number;
}

const REASON_LABELS: Record<string, { text: string; color: string; icon: typeof TrendingUp }> = {
  trending: { text: "🔥 Trending", color: "bg-orange-100 text-orange-700", icon: TrendingUp },
  similar: { text: "✨ Serupa", color: "bg-blue-100 text-blue-700", icon: Sparkles },
  bestseller: { text: "⭐ Best Seller", color: "bg-yellow-100 text-yellow-700", icon: TrendingUp },
  new: { text: "🆕 Baru", color: "bg-green-100 text-green-700", icon: Sparkles },
  frequently_bought: { text: "🛒 Sering Dibeli Bersama", color: "bg-purple-100 text-purple-700", icon: ShoppingCart },
};

export default function ProductRecommendations({
  productId,
  category,
  variant = "default",
  className,
  limit = 6,
}: ProductRecommendationsProps) {
  const { toast } = useToast();
  const { addToCart } = useStore();
  const [products, setProducts] = useState<RecommendedProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    fetchRecommendations();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, category]);

  const fetchRecommendations = async () => {
    setIsLoading(true);
    try {
      let query = supabase
        .from('products')
        .select(`
          id,
          name,
          slug,
          logo,
          category,
          price,
          original_price,
          product_variants(price, is_active)
        `)
        .eq('is_active', true)
        .limit(limit * 2);

      // If we have a category, prioritize same category products
      if (category) {
        query = query.eq('category', category);
      }

      // Exclude current product if specified
      if (productId) {
        query = query.neq('id', productId);
      }

      const { data, error } = await query;

      if (error) throw error;

      // Transform and add recommendation reasons
      const transformed = (data || [])
        .slice(0, limit)
        .map((p: any, idx: number) => {
          const reasons: RecommendedProduct['reason'][] = ['trending', 'bestseller', 'similar', 'new'];
          // Get price from variants (minimum active variant price), fallback to product price
          const activeVariants = p.product_variants?.filter((v: any) => v.is_active !== false) || [];
          const variantPrice = activeVariants.length > 0
            ? Math.min(...activeVariants.map((v: any) => Number(v.price) || 0))
            : 0;
          const finalPrice = variantPrice > 0 ? variantPrice : (p.price || 0);
          return {
            id: p.id,
            name: p.name,
            slug: p.slug,
            logo: p.logo,
            category: p.category,
            price: finalPrice,
            original_price: p.original_price,
            rating: 0,
            review_count: 0,
            reason: reasons[idx % reasons.length],
          };
        });

      setProducts(transformed);
    } catch (error) {
      console.error('Error fetching recommendations:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchRecommendations();
    setIsRefreshing(false);
  };

  const handleAddToCart = (product: RecommendedProduct) => {
    addToCart({
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.logo,
      quantity: 1,
    });
    toast({
      title: "Ditambahkan ke keranjang",
      description: product.name,
    });
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(price);
  };

  const calculateDiscount = (original: number, current: number) => {
    if (!original || original <= current) return null;
    return Math.round(((original - current) / original) * 100);
  };

  // Compact variant for cart/checkout pages
  if (variant === "compact") {
    return (
      <div className={cn("space-y-4", className)}>
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Anda Mungkin Juga Suka</h3>
          <Link to="/products" className="text-sm text-[#685AFF] hover:underline">
            Lihat Semua
          </Link>
        </div>
        
        <div className="grid grid-cols-2 gap-3">
          {products.slice(0, 4).map((product) => (
            <Link
              key={product.id}
              to={`/product/${product.slug}`}
              className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <img
                src={product.logo}
                alt={product.name}
                className="w-12 h-12 object-contain rounded"
                loading="lazy"
                decoding="async"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{product.name}</p>
                <p className="text-sm text-[#685AFF] font-semibold">
                  {formatPrice(product.price)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  // Product page variant - "Frequently Bought Together" (Compact layout like Related Products)
  if (variant === "product-page") {
    return (
      <div className={cn("mt-8 sm:mt-10", className)}>
        <div className="flex items-center justify-between mb-3 sm:mb-4">
          <h3 className="text-sm sm:text-lg font-semibold flex items-center gap-1.5 sm:gap-2">
            <ShoppingCart className="h-4 w-4 sm:h-5 sm:w-5 text-[#685AFF]" />
            Sering Dibeli Bersama
          </h3>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="h-7 w-7 sm:h-9 sm:w-9 p-0"
          >
            {isRefreshing ? (
              <Loader2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            )}
          </Button>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-6 sm:py-8">
            <Loader2 className="h-6 w-6 sm:h-8 sm:w-8 animate-spin text-[#685AFF]" />
          </div>
        ) : products.length === 0 ? (
          <p className="text-center text-gray-400 py-4 text-sm">Tidak ada rekomendasi</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 sm:gap-3">
            {products.slice(0, 6).map((product) => {
              const discount = calculateDiscount(product.original_price, product.price);

              return (
                <Link
                  key={product.id}
                  to={`/product/${product.slug}`}
                  className="flex items-center gap-2 sm:gap-3 p-2 sm:p-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg hover:border-[#685AFF]/50 hover:shadow-sm transition-all"
                >
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-md sm:rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800 flex-shrink-0">
                    <img
                      src={product.logo}
                      alt={product.name}
                      className="w-full h-full object-contain"
                      loading="lazy"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-white truncate">
                      {product.name}
                    </p>
                    <div className="flex items-baseline gap-1.5 sm:gap-2">
                      <span className="text-xs sm:text-sm font-semibold text-[#685AFF]">
                        {formatPrice(product.price)}
                      </span>
                      {discount && (
                        <span className="text-[10px] sm:text-xs text-gray-400 line-through">
                          {formatPrice(product.original_price)}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Default variant
  return (
    <section className={cn("py-8 sm:py-12", className)}>
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between mb-5 sm:mb-8 gap-2">
          <div className="min-w-0">
            <h2 className="text-base sm:text-2xl font-bold flex items-center gap-1.5 sm:gap-2">
              <Sparkles className="h-4 w-4 sm:h-6 sm:w-6 text-[#685AFF] flex-shrink-0" />
              <span className="truncate">Rekomendasi Untuk Anda</span>
            </h2>
            <p className="text-gray-500 mt-1 text-xs sm:text-sm hidden sm:block">Produk pilihan berdasarkan tren dan popularitas</p>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="h-7 px-2 sm:h-9 sm:px-3 text-xs sm:text-sm"
            >
              {isRefreshing ? (
                <Loader2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 sm:h-4 sm:w-4 sm:mr-2" />
              )}
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Button variant="outline" size="sm" asChild className="h-7 px-2 sm:h-9 sm:px-3 text-xs sm:text-sm">
              <Link to="/products">
                <span className="hidden sm:inline">Lihat Semua</span>
                <span className="sm:hidden">Semua</span>
                <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 ml-0.5 sm:ml-1" />
              </Link>
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-8 sm:py-12">
            <Loader2 className="h-8 w-8 sm:h-10 sm:w-10 animate-spin text-[#685AFF]" />
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-8 sm:py-12">
            <p className="text-gray-500 text-sm">Tidak ada rekomendasi saat ini</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-4">
            {products.map((product) => {
              const discount = calculateDiscount(product.original_price, product.price);
              const reasonConfig = REASON_LABELS[product.reason];

              return (
                <Link
                  key={product.id}
                  to={`/product/${product.slug}`}
                  className="group"
                >
                  <Card className="overflow-hidden border-0 shadow-sm hover:shadow-md transition-all hover:-translate-y-1">
                    <CardContent className="p-0">
                      <div className="relative bg-gray-100 dark:bg-gray-800 p-2 sm:p-3 aspect-square">
                        <img
                          src={product.logo}
                          alt={product.name}
                          className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                          loading="lazy"
                          decoding="async"
                        />
                        <span className={cn("absolute top-1.5 left-1.5 sm:top-2 sm:left-2 text-[9px] sm:text-[10px] px-1.5 sm:px-2 py-0.5 rounded-full font-medium", reasonConfig.color)}>
                          {reasonConfig.text}
                        </span>
                      </div>
                      <div className="p-2 sm:p-3">
                        <h3 className="font-medium text-xs sm:text-sm line-clamp-2 group-hover:text-[#685AFF] transition-colors leading-tight">
                          {product.name}
                        </h3>
                        <div className="mt-1 flex items-baseline gap-1.5 sm:gap-2">
                          <span className="font-bold text-[#685AFF] text-xs sm:text-sm">
                            {formatPrice(product.price)}
                          </span>
                          {discount && (
                            <span className="text-[10px] sm:text-xs text-gray-400 line-through">
                              {formatPrice(product.original_price)}
                            </span>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
