import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/lib/supabase";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  Zap,
  Clock,
  Flame,
  ArrowRight,
  ShoppingCart,
  TrendingDown,
} from "lucide-react";
import { formatPrice } from "@/shared/utils";
import { cn } from "@/lib/utils";
import { useStore } from "@/store/useStore";
import { toast } from "sonner";

// localStorage cache keys
const FLASH_SALE_CACHE_KEY = 'zuxop_flashsale_cache';
const FLASH_SALE_CACHE_TIME_KEY = 'zuxop_flashsale_cache_time';
const FLASH_SALE_CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

// Get cached flash sales from localStorage
function getCachedFlashSales(): FlashSaleProduct[] | null {
  try {
    const timestamp = localStorage.getItem(FLASH_SALE_CACHE_TIME_KEY);
    if (!timestamp) return null;

    const age = Date.now() - parseInt(timestamp);
    if (age > FLASH_SALE_CACHE_DURATION) {
      localStorage.removeItem(FLASH_SALE_CACHE_KEY);
      localStorage.removeItem(FLASH_SALE_CACHE_TIME_KEY);
      return null;
    }

    const cached = localStorage.getItem(FLASH_SALE_CACHE_KEY);
    return cached ? JSON.parse(cached) : null;
  } catch {
    return null;
  }
}

// Save flash sales to localStorage
function setCachedFlashSales(data: FlashSaleProduct[]) {
  try {
    localStorage.setItem(FLASH_SALE_CACHE_KEY, JSON.stringify(data));
    localStorage.setItem(FLASH_SALE_CACHE_TIME_KEY, Date.now().toString());
  } catch {
    // Ignore localStorage errors
  }
}

interface FlashSaleProduct {
  id: string;
  product_variant_id: string;
  sale_price: number;
  original_price: number;
  stock_limit: number;
  sold_count: number;
  start_time: string;
  end_time: string;
  is_active: boolean;
  max_buy_per_user: number;
  product_variant?: {
    id: string;
    name: string;
    product?: {
      id: string;
      name: string;
      slug: string;
      image: string | null;
      category: string;
    };
  };
}

interface FlashSaleSectionProps {
  endTime?: Date;
  className?: string;
}


function CountdownTimer({ endTime }: { endTime: Date }) {
  const [timeLeft, setTimeLeft] = useState({
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = new Date().getTime();
      const end = endTime.getTime();
      const difference = end - now;

      if (difference > 0) {
        return {
          hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
          minutes: Math.floor((difference / 1000 / 60) % 60),
          seconds: Math.floor((difference / 1000) % 60),
        };
      }
      return { hours: 0, minutes: 0, seconds: 0 };
    };

    setTimeLeft(calculateTimeLeft());

    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);

    return () => clearInterval(timer);
  }, [endTime]);

  const formatNumber = (num: number) => num.toString().padStart(2, "0");

  return (
    <div className="flex items-center gap-1">
      <Clock className="h-3 w-3 text-red-500" />
      <div className="flex items-center gap-0.5">
        <div className="bg-red-600 text-white px-1 py-0.5 rounded text-[10px] font-bold min-w-[22px] text-center">
          {formatNumber(timeLeft.hours)}
        </div>
        <span className="text-red-500 font-bold text-xs">:</span>
        <div className="bg-red-600 text-white px-1 py-0.5 rounded text-[10px] font-bold min-w-[22px] text-center">
          {formatNumber(timeLeft.minutes)}
        </div>
        <span className="text-red-500 font-bold text-xs">:</span>
        <div className="bg-red-600 text-white px-1 py-0.5 rounded text-[10px] font-bold min-w-[22px] text-center">
          {formatNumber(timeLeft.seconds)}
        </div>
      </div>
    </div>
  );
}

function SaleCard({ item }: { item: FlashSaleProduct }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const addToCart = useStore((state) => state.addToCart);

  const progressPercent = Math.min(((item.sold_count || 0) / (item.stock_limit || 1)) * 100, 100);
  const isLowStock = progressPercent > 80 || item.stock_limit - (item.sold_count || 0) <= 5;
  const isSoldOut = item.sold_count >= item.stock_limit;
  const discountPercent = Math.round(((item.original_price - item.sale_price) / item.original_price) * 100);

  // Normalize image URL
  const rawImage = item.product_variant?.product?.image;
  const productImage = rawImage
    ? rawImage.startsWith('http')
      ? rawImage
      : `https://zuxop.com${rawImage.startsWith('/') ? '' : '/'}${rawImage}`
    : null;

  const handleBuyNow = () => {
    if (isSoldOut) return;

    const product = item.product_variant?.product;
    addToCart({
      productId: product?.id || item.id,
      productName: product?.name || 'Flash Sale Product',
      productSlug: product?.slug || '',
      productImage: productImage || '',
      packageDuration: item.product_variant?.name || 'Flash Sale',
      price: item.sale_price,
      email: '',
      variantId: item.product_variant_id,
      variantName: item.product_variant?.name,
    });

    toast.success('Produk ditambahkan ke keranjang');
    navigate('/cart');
  };

  const productSlug = item.product_variant?.product?.slug || '';

  return (
    <Card className="group overflow-hidden border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 flex flex-col h-full bg-white dark:bg-gray-900">
      <CardContent className="p-0 flex flex-col flex-1">
        {/* Image - Clickable to product page */}
        <Link to={`/product/${productSlug}`} className="relative bg-white dark:bg-gray-800 aspect-square flex items-center justify-center overflow-hidden p-2 cursor-pointer">
          {productImage ? (
            <img
              src={productImage}
              alt={item.product_variant?.product?.name || 'Product'}
              className="w-full h-full object-contain transition-transform group-hover:scale-105"
              loading="lazy"
              decoding="async"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(item.product_variant?.product?.name || 'P')}&background=685AFF&color=fff&size=200`;
              }}
            />
          ) : (
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-gradient-to-br from-[#685AFF]/15 to-purple-500/15 flex items-center justify-center">
              <Zap className="h-5 w-5 sm:h-6 sm:w-6 text-[#685AFF]" />
            </div>
          )}

          {/* Discount Badge */}
          <div className="absolute top-1 left-1 sm:top-2 sm:left-2">
            <Badge className="bg-red-600 hover:bg-red-700 text-white font-bold text-[9px] sm:text-[10px] px-1 sm:px-1.5 py-0 rounded">
              -{discountPercent}%
            </Badge>
          </div>

          {/* Sold Out Overlay */}
          {isSoldOut && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
              <Badge className="bg-gray-500 text-white font-bold text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5">
                {t('productGrid.outOfStock', 'Habis')}
              </Badge>
            </div>
          )}
        </Link>

        {/* Content */}
        <div className="p-2 sm:p-2.5 flex flex-col flex-1">
          {/* Product Name - Clickable to product page */}
          <Link to={`/product/${productSlug}`} className="block">
            <h3 className="font-medium text-[11px] sm:text-xs text-gray-900 dark:text-white line-clamp-2 hover:text-[#685AFF] transition-colors leading-tight">
              {item.product_variant?.product?.name || t('flashSale.product', 'Produk Flash Sale')}
            </h3>
          </Link>
          <p className="text-[9px] sm:text-[10px] text-gray-500 mt-0.5 mb-1 truncate">
            {item.product_variant?.name || ''}
          </p>

          {/* Price */}
          <div className="flex flex-col gap-0 mb-1">
            <span className="text-xs sm:text-sm font-bold text-[#685AFF]">
              {formatPrice(item.sale_price)}
            </span>
            <span className="text-[9px] sm:text-[10px] text-gray-500 line-through">
              {formatPrice(item.original_price)}
            </span>
          </div>

          {/* Progress Bar */}
          <div className="mb-1.5 sm:mb-2">
            <div className="flex justify-between text-[9px] sm:text-[10px] mb-0.5">
              <span className={isLowStock ? "text-red-500 font-medium" : "text-gray-500"}>
                {item.sold_count || 0} {t('product.sold', 'terjual')}
              </span>
            </div>
            <div className="h-1 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${isLowStock
                    ? "bg-red-500"
                    : "bg-gradient-to-r from-[#685AFF] to-purple-500"
                  }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* CTA Button - Direct to Cart */}
          <div className="mt-auto">
            <Button
              size="sm"
              className="w-full bg-[#685AFF] hover:bg-[#574AE2] text-[10px] sm:text-[11px] h-7 sm:h-8 font-medium px-1"
              disabled={isSoldOut}
              onClick={handleBuyNow}
            >
              <ShoppingCart className="h-3 w-3 mr-0.5 sm:mr-1" />
              {isSoldOut ? t('productGrid.outOfStock', 'Habis') : t('product.buyNow', 'Beli')}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function FlashSaleSection({
  endTime,
  className,
}: FlashSaleSectionProps) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  const [targetEndTime, setTargetEndTime] = useState<Date>(() => {
    const defaultEndTime = new Date();
    defaultEndTime.setHours(23, 59, 59, 999);
    return endTime || defaultEndTime;
  });

  // Prefetch on mount for instant loading
  useEffect(() => {
    // Prefetch if data exists in cache
    const cached = queryClient.getQueryData<FlashSaleProduct[]>(['flash-sales', 'active']);
    if (cached && cached.length > 0) {
      // Update end time from cached data
      const nearest = cached.reduce((nearest, sale) => {
        const saleEnd = new Date(sale.end_time);
        return saleEnd < nearest ? saleEnd : nearest;
      }, new Date(cached[0].end_time));
      setTargetEndTime(nearest);
    }
  }, [queryClient]);

  // OPTIMIZED: Use React Query with localStorage cache for INSTANT display
  const { data: flashSales = [], isLoading, error, isFetching } = useQuery({
    queryKey: ['flash-sales', 'active'],
    queryFn: async () => {
      // Check localStorage first for instant display
      const cached = getCachedFlashSales();

      const fetchData = async () => {
        // Try view first (fastest)
        try {
          const { data, error } = await supabase
            .from('flash_sales_public_view')
            .select('*')
            .order('end_time', { ascending: true })
            .limit(8)
            .throwOnError();

          if (data && data.length > 0) {
            const mapped = (data || []).map(item => ({
              id: item.flash_sale_id,
              product_variant_id: item.variant_id,
              sale_price: item.sale_price,
              original_price: item.original_price,
              stock_limit: item.stock_limit,
              sold_count: item.sold_count,
              start_time: item.start_time,
              end_time: item.end_time,
              is_active: item.is_active,
              max_buy_per_user: item.max_buy_per_user,
              product_variant: {
                id: item.variant_id,
                name: item.variant_name,
                product: {
                  id: item.product_id,
                  name: item.product_name,
                  slug: item.product_slug,
                  image: item.product_image,
                  category: item.product_category
                }
              }
            }));
            // Save to localStorage
            setCachedFlashSales(mapped);
            return mapped;
          }
        } catch (viewError) {
          // View failed, try RPC
          const { data: rpcData, error: rpcError } = await supabase.rpc('get_active_flash_sales_optimized', {
            limit_count: 8
          });

          if (rpcError) throw rpcError;

          const mapped = (rpcData || []).map(item => ({
            id: item.id,
            product_variant_id: item.variant_id,
            sale_price: item.sale_price,
            original_price: item.original_price,
            stock_limit: item.stock_limit,
            sold_count: item.sold_count,
            start_time: item.start_time,
            end_time: item.end_time,
            is_active: item.is_active,
            max_buy_per_user: item.max_buy_per_user,
            product_variant: {
              id: item.variant_id,
              name: item.variant_name,
              product: {
                id: item.product_id,
                name: item.product_name,
                slug: item.product_slug,
                image: item.product_image,
                category: item.product_category
              }
            }
          }));
          // Save to localStorage
          setCachedFlashSales(mapped);
          return mapped;
        }

        return cached || [];
      };

      // Race with timeout
      const timeout = new Promise<FlashSaleProduct[]>((_, reject) =>
        setTimeout(() => reject(new Error('Timeout')), 3000)
      );

      try {
        return await Promise.race([fetchData(), timeout]);
      } catch {
        // If timeout, return cached data
        return cached || [];
      }
    },
    staleTime: 30000, // 30 seconds
    gcTime: 60000, // Keep in cache for 1 minute
    refetchInterval: 120000, // Auto refresh every 2 minutes
    refetchIntervalInBackground: false, // Pause saat tab hidden
    refetchOnWindowFocus: false, // Don't refetch on focus
    retry: 1,
    placeholderData: (previousData) => {
      // Safely access localStorage only on client
      if (typeof window !== 'undefined') {
        try {
          return previousData || getCachedFlashSales();
        } catch {
          return previousData;
        }
      }
      return previousData;
    },
    initialData: () => {
      // Safely access localStorage only on client
      if (typeof window !== 'undefined') {
        try {
          return getCachedFlashSales() || undefined;
        } catch {
          return undefined;
        }
      }
      return undefined;
    },
  });

  // Update end time when fresh data arrives
  useEffect(() => {
    if (!isLoading && flashSales && flashSales.length > 0) {
      const nearest = flashSales.reduce((nearest, sale) => {
        const saleEnd = new Date(sale.end_time);
        return saleEnd < nearest ? saleEnd : nearest;
      }, new Date(flashSales[0].end_time));
      setTargetEndTime(nearest);
    }
  }, [flashSales, isLoading]);

  // Don't render if no flash sales and not loading
  if (!isLoading && (!flashSales || flashSales.length === 0)) {
    return null;
  }

  return (
    <section className={cn("py-2 bg-gradient-to-br from-red-50 via-orange-50 to-amber-50 dark:from-red-950/20 dark:via-orange-950/20 dark:to-amber-950/20", className)}>
      <div className="container">
        {/* Header - Compact */}
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center shadow-md">
              <Flame className="h-4 w-4 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                Flash <span className="text-red-500">Sale</span>
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t('flashSale.limitedDiscount', 'Diskon terbatas')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <CountdownTimer endTime={targetEndTime} />
          </div>
        </div>

        {/* Sale Banner - Compact */}
        <div className="bg-gradient-to-r from-red-500 via-orange-500 to-amber-500 rounded-lg p-3 mb-4 text-white shadow-md">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center flex-shrink-0">
                <TrendingDown className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs text-white/90">{t('flashSale.limitedOffer', 'Penawaran Terbatas')}</p>
                <p className="text-sm font-bold">{t('flashSale.discountUpTo', 'Diskon Hingga 25%')}</p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="bg-white text-red-500 hover:bg-gray-100 shadow-sm h-7 text-xs px-3"
              asChild
            >
              <Link
                to="/sale"
                onMouseEnter={() => {
                  // Prefetch FlashSalePage data on hover
                  queryClient.prefetchQuery({
                    queryKey: ['flash-sales', 'all'],
                    queryFn: async () => {
                      const { data } = await supabase
                        .from('flash_sales_public_view')
                        .select('*')
                        .order('end_time', { ascending: true })
                        .limit(50);
                      return data || [];
                    },
                    staleTime: 60000,
                  });
                }}
              >
                {t('header.viewAll', 'Lihat Semua')}
                <ArrowRight className="h-3 w-3 ml-1" />
              </Link>
            </Button>
          </div>
        </div>

        {/* Products Horizontal Scroll - Compact */}
        {isLoading ? (
          <div className="flex gap-1.5 overflow-x-auto pb-2 px-1" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex-shrink-0 w-[130px] sm:w-[150px]">
                <Card className="overflow-hidden">
                  <Skeleton className="aspect-square w-full" />
                  <div className="p-2 space-y-1">
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-2/3" />
                    <Skeleton className="h-5 w-1/2" />
                    <Skeleton className="h-7 w-full" />
                  </div>
                </Card>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex gap-1.5 overflow-x-auto pb-2 px-1 snap-x snap-mandatory scrollbar-hide" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
            {flashSales.map((item) => (
              <div key={item.id} className="flex-shrink-0 w-[130px] sm:w-[150px] snap-start">
                <SaleCard item={item} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
