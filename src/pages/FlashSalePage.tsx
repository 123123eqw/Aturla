import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/shared/components/ui/card';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Skeleton } from '@/shared/components/ui/skeleton';
import {
  Flame,
  Clock,
  ArrowLeft,
  Zap,
  ShoppingCart,
  TrendingDown,
  AlertCircle
} from 'lucide-react';
import { toast } from 'sonner';
import { formatPrice } from '@/shared/utils';
import { Helmet } from 'react-helmet-async';
import { useStore } from '@/store/useStore';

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
      logo: string | null;
      category: string;
    };
  };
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

  const formatNumber = (num: number) => num.toString().padStart(2, '0');

  return (
    <div className="flex items-center gap-1">
      <Clock className="h-4 w-4 text-red-500" />
      <div className="flex items-center gap-0.5">
        <div className="bg-red-500 text-white px-2 py-1 rounded text-sm font-bold min-w-[32px] text-center">
          {formatNumber(timeLeft.hours)}
        </div>
        <span className="text-red-500 font-bold">:</span>
        <div className="bg-red-500 text-white px-2 py-1 rounded text-sm font-bold min-w-[32px] text-center">
          {formatNumber(timeLeft.minutes)}
        </div>
        <span className="text-red-500 font-bold">:</span>
        <div className="bg-red-500 text-white px-2 py-1 rounded text-sm font-bold min-w-[32px] text-center">
          {formatNumber(timeLeft.seconds)}
        </div>
      </div>
    </div>
  );
}

function FlashSaleCard({ item }: { item: FlashSaleProduct }) {
  const navigate = useNavigate();
  const addToCart = useStore((state) => state.addToCart);

  // Early return if item is undefined or null
  if (!item) {
    return null;
  }

  const progressPercent = Math.min(
    ((item.sold_count || 0) / (item.stock_limit || 1)) * 100,
    100
  );
  const isLowStock = progressPercent > 80 || item.stock_limit - (item.sold_count || 0) <= 5;
  const isSoldOut = item.sold_count >= item.stock_limit;
  const discountPercent = Math.round(
    ((item.original_price - item.sale_price) / item.original_price) * 100
  );

  // Normalize image URL
  const product = item.product_variant?.product;
  const rawImage = product?.image || product?.logo || (product?.slug ? `/images/products/${product.slug}.png` : null);
  const productImage = rawImage
    ? rawImage.startsWith('http')
      ? rawImage
      : `https://zuxop.com${rawImage.startsWith('/') ? '' : '/'}${rawImage}`
    : null;

  const handleBuyNow = () => {
    if (isSoldOut) return;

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

  const productSlug = product?.slug || '';

  return (
    <Card className="group overflow-hidden border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 flex flex-col h-full bg-white dark:bg-gray-900">
      <CardContent className="p-0 flex flex-col flex-1">
        {/* Image - Clickable to product page */}
        <Link to={`/product/${productSlug}`} className="relative bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-800 dark:to-gray-900 aspect-[4/3] flex items-center justify-center overflow-hidden p-3 cursor-pointer">
          {productImage ? (
            <img
              src={productImage}
              alt={product?.name || 'Product'}
              className="w-full h-full object-contain transition-transform group-hover:scale-105"
              loading="lazy"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(product?.name || 'P')}&background=685AFF&color=fff&size=200`;
              }}
            />
          ) : (
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#685AFF]/15 to-purple-500/15 flex items-center justify-center">
              <Zap className="h-6 w-6 text-[#685AFF]" />
            </div>
          )}

          {/* Discount Badge */}
          <div className="absolute top-1.5 left-1.5">
            <Badge className="bg-red-500 hover:bg-red-600 text-white font-bold text-[10px] px-1.5 py-0.5 rounded-md">
              -{discountPercent}%
            </Badge>
          </div>

          {/* Sold Out Overlay */}
          {isSoldOut && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
              <Badge className="bg-gray-500 text-white font-bold text-xs px-2 py-1">
                Habis Terjual
              </Badge>
            </div>
          )}
        </Link>

        {/* Content */}
        <div className="p-2 sm:p-2.5 flex flex-col flex-1">
          {/* Product Name */}
          <Link to={`/product/${productSlug}`} className="block">
            <h3 className="font-medium text-xs sm:text-sm text-gray-900 dark:text-white line-clamp-1 hover:text-[#685AFF] transition-colors leading-tight">
              {product?.name || 'Produk Flash Sale'}
            </h3>
          </Link>
          <p className="text-[10px] text-gray-500 mt-0.5 truncate">
            {item.product_variant?.name || ''}
          </p>

          {/* Price */}
          <div className="mt-1">
            <span className="text-sm font-bold text-red-500">
              {formatPrice(item.sale_price)}
            </span>
            <div>
              <span className="text-[10px] text-gray-400 line-through">
                {formatPrice(item.original_price)}
              </span>
            </div>
          </div>

          {/* Sold count */}
          <p className="text-[10px] text-gray-400 mt-1">
            {item.sold_count || 0} Terjual
          </p>

          {/* CTA Button */}
          <div className="mt-auto pt-2">
            <Button
              size="sm"
              className="w-full bg-[#685AFF] hover:bg-[#574AE2] text-xs h-8 font-medium"
              disabled={isSoldOut}
              onClick={handleBuyNow}
            >
              <ShoppingCart className="h-3.5 w-3.5 mr-1" />
              {isSoldOut ? 'Habis' : 'Beli Sekarang'}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function FlashSaleSkeleton() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {[...Array(10)].map((_, i) => (
        <Card key={i} className="overflow-hidden">
          <CardContent className="p-0">
            <Skeleton className="aspect-square w-full" />
            <div className="p-3 space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-8 w-full" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function FlashSalePage() {
  const queryClient = useQueryClient();
  const [nearestEndTime, setNearestEndTime] = useState<Date | null>(null);

  // Cache management for flash sales
  const getCachedFlashSales = (): FlashSaleProduct[] => {
    try {
      const cached = localStorage.getItem('flash-sales-cache');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  };

  const setCachedFlashSales = (data: FlashSaleProduct[]) => {
    try {
      localStorage.setItem('flash-sales-cache', JSON.stringify(data));
      localStorage.setItem('flash-sales-cache-timestamp', new Date().toISOString());
    } catch {
      // Ignore cache errors
    }
  };

  const isCacheValid = (): boolean => {
    try {
      const timestamp = localStorage.getItem('flash-sales-cache-timestamp');
      if (!timestamp) return false;
      const cacheTime = new Date(timestamp);
      const now = new Date();
      // Cache valid for 2 minutes
      return (now.getTime() - cacheTime.getTime()) < 120000;
    } catch {
      return false;
    }
  };

  // OPTIMIZED: Use React Query with aggressive caching for <1s load.
  // Shared mapper — avoids duplicating the same object shape across view and RPC paths.
  const mapItem = (item: any, useFlashSaleId = false): FlashSaleProduct => ({
    id: useFlashSaleId ? item.flash_sale_id : item.id,
    product_variant_id: item.variant_id,
    sale_price: item.sale_price,
    original_price: item.original_price,
    stock_limit: item.stock_limit,
    sold_count: item.sold_count,
    start_time: new Date().toISOString(),
    end_time: item.end_time,
    is_active: true,
    max_buy_per_user: item.max_buy_per_user,
    product_variant: {
      id: item.variant_id,
      name: item.variant_name,
      product: {
        id: item.product_id,
        name: item.product_name,
        slug: item.product_slug,
        image: item.product_image,
        logo: item.product_image,
        category: item.product_category,
      },
    },
  });

  const { data: flashSales = [], isLoading, error } = useQuery({
    queryKey: ['flash-sales', 'all'],
    queryFn: async () => {
      // Return cached immediately if available and valid
      if (isCacheValid()) {
        return getCachedFlashSales();
      }

      // Race with 3s timeout to avoid blocking the UI
      const timeout = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Timeout')), 3000)
      );

      const fetchData = async (): Promise<FlashSaleProduct[]> => {
        // Phase 1: Try the optimized public view (fastest path)
        try {
          const { data } = await supabase
            .from('flash_sales_public_view')
            .select('*')
            .order('end_time', { ascending: true })
            .throwOnError();

          if (data?.length) {
            const mapped = data.map((item) => mapItem(item, true));
            setCachedFlashSales(mapped);
            return mapped;
          }
        } catch (viewErr: any) {
          console.warn('[FlashSale] View unavailable, falling back to RPC:', viewErr?.message);
        }

        // Phase 2: Fallback to RPC function
        try {
          const { data: rpcData, error: rpcError } = await supabase.rpc(
            'get_active_flash_sales_optimized',
            { limit_count: 50 }
          );

          if (rpcError) throw rpcError;

          const mapped = (rpcData || []).map((item) => mapItem(item));
          setCachedFlashSales(mapped);
          return mapped;
        } catch (rpcErr: any) {
          console.error('[FlashSale] Both view and RPC failed:', rpcErr?.message);
          return [];
        }
      };

      return Promise.race([fetchData(), timeout]);
    },
    staleTime: 60000,
    gcTime: 120000,
    refetchInterval: 120000,
    refetchIntervalInBackground: false, // Pause saat tab hidden — flash sale tidak perlu update di background
    refetchOnWindowFocus: false,
    retry: 1,
    placeholderData: (previousData) => previousData,
  });

  // Prefetch on mount
  useEffect(() => {
    const cached = getCachedFlashSales();
    if (cached && cached.length > 0) {
      console.log('[FlashSale] Using cached data on mount:', cached.length, 'items');
      const nearest = cached.reduce((nearest, sale) => {
        const saleEnd = new Date(sale.end_time);
        return saleEnd < nearest ? saleEnd : nearest;
      }, new Date(cached[0].end_time));
      setNearestEndTime(nearest);
    }
  }, []);

  // Update end time when data arrives
  useEffect(() => {
    if (!isLoading && flashSales.length > 0) {
      const nearest = flashSales.reduce((nearest, sale) => {
        const saleEnd = new Date(sale.end_time);
        return saleEnd < nearest ? saleEnd : nearest;
      }, new Date(flashSales[0].end_time));
      setNearestEndTime(nearest);
    }
  }, [flashSales, isLoading]);

  const defaultEndTime = new Date();
  defaultEndTime.setHours(23, 59, 59, 999);

  return (
    <>
      <Helmet>
        <title>Flash Sale Produk Digital — Diskon Terbatas | Zuxop</title>
        <meta name="description" content="Flash Sale produk digital Zuxop dengan diskon besar dan stok terbatas. Apps Premium, Top Up Game murah. Promo berlaku terbatas waktu. Beli sekarang!" />
        <meta name="keywords" content="flash sale zuxop, promo produk digital, diskon apps premium, sale top up game, promo harian terbatas" />
        <link rel="canonical" href="https://zuxop.com/sale" />
        <link rel="alternate" hrefLang="id" href="https://zuxop.com/id/sale" />
        <link rel="alternate" hrefLang="en" href="https://zuxop.com/en/sale" />
        <link rel="alternate" hrefLang="x-default" href="https://zuxop.com/sale" />
        <meta property="og:title" content="Flash Sale — Diskon Produk Digital Terbatas | Zuxop" />
        <meta property="og:description" content="Flash Sale produk digital dengan diskon besar. Stok terbatas, segera beli!" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://zuxop.com/sale" />
        <meta property="og:image" content="https://zuxop.com/og-image.webp" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@zuxopstore" />
        <script type="application/ld+json">{JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'SaleEvent',
          name: 'Flash Sale Zuxop — Diskon Produk Digital',
          description: 'Event flash sale Zuxop dengan diskon besar untuk Apps Premium, Top Up Game, dan produk digital lainnya. Stok terbatas, berlaku terbatas waktu.',
          url: 'https://zuxop.com/sale',
          startDate: new Date().toISOString().split('T')[0],
          endDate: nearestEndTime ? nearestEndTime.toISOString() : new Date(new Date().setHours(23, 59, 59)).toISOString(),
          location: { '@type': 'VirtualLocation', url: 'https://zuxop.com/sale' },
          organizer: { '@type': 'Organization', '@id': 'https://zuxop.com/#organization', name: 'Zuxop' },
          offers: {
            '@type': 'AggregateOffer',
            offerCount: flashSales.length,
            priceCurrency: 'IDR',
            availability: flashSales.length > 0 ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut',
          },
        })}</script>
        <script type="application/ld+json">{JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Beranda', item: 'https://zuxop.com' },
            { '@type': 'ListItem', position: 2, name: 'Flash Sale', item: 'https://zuxop.com/sale' },
          ],
        })}</script>
      </Helmet>

      <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
        {/* Header */}
        <div className="bg-gradient-to-r from-red-500 via-orange-500 to-amber-500 text-white">
          <div className="container py-4 sm:py-8">
            <div className="flex items-center gap-3 sm:gap-4 mb-3 sm:mb-4">
              <Link to="/">
                <Button variant="ghost" size="icon" className="text-white hover:bg-white/20 h-8 w-8 sm:h-10 sm:w-10">
                  <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                </Button>
              </Link>
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl bg-white/20 flex items-center justify-center">
                  <Flame className="h-5 w-5 sm:h-6 sm:w-6" />
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold">Flash Sale</h1>
                  <p className="text-white/80 text-xs sm:text-sm">Diskon terbatas waktu</p>
                </div>
              </div>
            </div>

            {/* Countdown */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white/10 rounded-lg p-3 sm:p-4 backdrop-blur-sm">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-white/20 flex items-center justify-center">
                  <TrendingDown className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm text-white/90">Penawaran Terbatas</p>
                  <p className="text-sm sm:text-lg font-bold">Segera dapatkan diskonnya!</p>
                </div>
              </div>
              <CountdownTimer endTime={nearestEndTime || defaultEndTime} />
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="container py-8">
          {isLoading ? (
            <FlashSaleSkeleton />
          ) : flashSales.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-20 h-20 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="h-10 w-10 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                Tidak ada Flash Sale aktif
              </h3>
              <p className="text-gray-500 max-w-md mx-auto mb-6">
                Saat ini tidak ada produk flash sale yang sedang berlangsung. Silakan cek kembali nanti!
              </p>
              <Link to="/products">
                <Button className="bg-[#685AFF] hover:bg-[#574AE2]">
                  Lihat Semua Produk
                </Button>
              </Link>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-6">
                <p className="text-gray-600 dark:text-gray-400">
                  Menampilkan <span className="font-medium text-gray-900 dark:text-white">{flashSales.length}</span> produk flash sale
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5 md:grid-cols-4 lg:grid-cols-5">
                {flashSales.map((item, index) => (
                  <FlashSaleCard key={`flashsale-item-${item.id || index}`} item={item} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
