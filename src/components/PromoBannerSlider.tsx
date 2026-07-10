import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { Sparkles, TrendingUp, Clock, Zap, Gift, Tag } from "lucide-react";
import { Button } from "@/shared/components/ui/button";

interface PromoBanner {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  ctaText: string;
  ctaLink: string;
  bgGradient: string;
  icon: React.ElementType;
  tag?: string;
  tagColor?: string;
  expiryDate?: string;
  priority: number;
  isActive: boolean;
  imageUrl?: string;
}

// Helper to get icon by name (kept at module scope so the React Query queryFn
// can use it without depending on component state).
const getIconByName = (name?: string): React.ElementType => {
  switch (name) {
    case "zap":
      return Zap;
    case "trending":
      return TrendingUp;
    case "clock":
      return Clock;
    case "gift":
      return Gift;
    case "tag":
      return Tag;
    default:
      return Zap;
  }
};

// Cached fetch — runs once per session per 15 minutes. Without this every page
// in the SPA was hitting promo_banners on mount.
// Uses /api/promo-banners (server-side proxy) instead of direct Supabase
// to avoid CORS errors and 503s when the project is paused.
async function fetchPromoBanners(): Promise<PromoBanner[]> {
  // In dev mode, skip the API call — Vite doesn't serve serverless functions
  if (import.meta.env.DEV) return [];

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch('/api/promo-banners', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timeout);

    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return [];

    return data.map((b: any) => ({
      id: b.id,
      title: b.title || 'Promo',
      subtitle: b.subtitle || '',
      description: b.description || '',
      ctaText: b.ctaText || 'Lihat Detail',
      ctaLink: b.ctaLink || '/products',
      bgGradient: b.bgGradient || 'from-blue-500 to-purple-600',
      icon: getIconByName(b.iconName),
      tag: b.tag,
      tagColor: b.tagColor,
      expiryDate: b.expiryDate,
      priority: b.priority || 0,
      isActive: b.isActive ?? true,
      imageUrl: b.imageUrl,
    }));
  } catch {
    // Network error or timeout — fall back to default banners silently
    return [];
  }
}

const getDefaultBanners = (t: any): PromoBanner[] => [
  {
    id: "giveaway",
    title: `🎁 ${t('promo.giveawayTitle', 'GIVEAWAY')}`,
    subtitle: t('promo.giveawaySubtitle', 'Gratis Produk Premium!'),
    description: t('promo.giveawayDesc', 'Ikuti giveaway dan menangkan produk digital premium gratis! Follow, share, dan dapatkan hadiahnya.'),
    ctaText: t('promo.joinNow', 'Ikut Sekarang'),
    ctaLink: "https://s.shopee.co.id/3B4Bj8C2eF",
    bgGradient: "from-amber-500 via-orange-500 to-red-500",
    icon: Gift,
    tag: t('promo.tagGiveaway', 'GIVEAWAY'),
    tagColor: "bg-amber-300 text-amber-950",
    priority: 0,
    isActive: true,
  },
  {
    id: "new-user",
    title: `🎉 ${t('promo.newUserTitle', 'Promo New User')}`,
    subtitle: t('promo.newUserSubtitle', 'Diskon 20% Pertama'),
    description: t('promo.newUserDesc', 'Pengguna baru mendapatkan diskon 20% untuk pembelian pertama. Gunakan kode: NEWUSER20'),
    ctaText: t('promo.claimDiscount', 'Klaim Diskon'),
    ctaLink: "/products",
    bgGradient: "from-emerald-600 via-teal-600 to-cyan-600",
    icon: Gift,
    tag: t('promo.tagNewUser', 'NEW USER'),
    tagColor: "bg-emerald-300 text-emerald-950",
    priority: 3,
    isActive: true,
  },
  {
    id: "cashback",
    title: `💰 ${t('promo.cashbackTitle', 'Cashback Spesial')}`,
    subtitle: t('promo.cashbackSubtitle', 'Dapatkan 10% Cashback'),
    description: t('promo.cashbackDesc', 'Setiap pembelian mendapatkan cashback ZUX Coin. Bisa digunakan untuk pembelian berikutnya!'),
    ctaText: t('promo.startShopping', 'Mulai Belanja'),
    ctaLink: "/coin-cashback",
    bgGradient: "from-purple-600 via-violet-600 to-fuchsia-600",
    icon: TrendingUp,
    tag: t('promo.tagCashback', 'CASHBACK'),
    tagColor: "bg-purple-300 text-purple-950",
    priority: 4,
    isActive: true,
  },
];

interface PromoBannerSliderProps {
  banners?: PromoBanner[];
  autoPlayInterval?: number;
  className?: string;
  showIndicators?: boolean;
  showArrows?: boolean;
  variant?: "full" | "compact";
}

export default function PromoBannerSlider({
  banners: propBanners,
  autoPlayInterval = 5000,
  className,
  showIndicators = true,
  showArrows = true,
  variant = "full",
}: PromoBannerSliderProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [countdowns, setCountdowns] = useState<Record<string, string>>({});
  const { t } = useTranslation();

  // Fetch banners — cached via React Query. Default banners tampil INSTANTLY
  // (tidak tunggu DB query). DB result menggantikan default jika ada data.
  // Dengan placeholderData, komponen tidak pernah masuk loading state.
  const { data: dbBannersData } = useQuery<PromoBanner[]>({
    queryKey: ["home", "promo-banners"],
    queryFn: fetchPromoBanners,
    enabled: !propBanners,
    staleTime: 15 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    // Gunakan default banners sebagai placeholder — komponen render INSTANTLY
    // tanpa skeleton, lalu swap ke DB data kalau ada.
    placeholderData: () => [],
  });

  // Fall back to translated defaults if DB returned nothing
  const dbBanners = useMemo<PromoBanner[]>(() => {
    if (propBanners) return propBanners;
    // DB banners tersedia dan bukan array kosong → pakai
    if (dbBannersData && dbBannersData.length > 0) return dbBannersData;
    // Fallback instant: default banners (tidak pernah null/undefined)
    return getDefaultBanners(t);
  }, [propBanners, dbBannersData, t]);

  // loading selalu false — kita selalu punya default banners
  const loading = false;

  const banners = dbBanners;
  const activeBanners = useMemo(() => banners.filter(b => b.isActive).sort((a, b) => b.priority - a.priority), [banners]);

  // Use refs to avoid dependency cycles
  const isTransitioningRef = useRef(isTransitioning);
  const activeBannersLengthRef = useRef(activeBanners.length);
  const transitionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    isTransitioningRef.current = isTransitioning;
  }, [isTransitioning]);

  useEffect(() => {
    activeBannersLengthRef.current = activeBanners.length;
  }, [activeBanners.length]);

  // Cleanup transition timeout on unmount
  useEffect(() => {
    return () => {
      if (transitionTimeoutRef.current) {
        clearTimeout(transitionTimeoutRef.current);
      }
    };
  }, []);

  const clearTransitionTimeout = () => {
    if (transitionTimeoutRef.current) {
      clearTimeout(transitionTimeoutRef.current);
      transitionTimeoutRef.current = null;
    }
  };

  const goToNext = useCallback(() => {
    if (isTransitioningRef.current) return;
    clearTransitionTimeout();
    setIsTransitioning(true);
    setCurrentIndex((prev) => (prev + 1) % activeBannersLengthRef.current);
    transitionTimeoutRef.current = setTimeout(() => setIsTransitioning(false), 500);
  }, []);

  const goToPrev = useCallback(() => {
    if (isTransitioningRef.current) return;
    clearTransitionTimeout();
    setIsTransitioning(true);
    setCurrentIndex((prev) => (prev - 1 + activeBannersLengthRef.current) % activeBannersLengthRef.current);
    transitionTimeoutRef.current = setTimeout(() => setIsTransitioning(false), 500);
  }, []);

  // Auto-play - stable dependencies to prevent infinite loop
  useEffect(() => {
    if (isPaused || activeBanners.length <= 1) return;

    const interval = setInterval(() => {
      goToNext();
    }, autoPlayInterval);

    return () => clearInterval(interval);
  }, [isPaused, activeBanners.length, autoPlayInterval, goToNext]);

  // Countdown timer for flash sale
  useEffect(() => {
    const updateCountdowns = () => {
      const newCountdowns: Record<string, string> = {};

      activeBanners.forEach(banner => {
        if (banner.expiryDate) {
          const expiry = new Date(banner.expiryDate).getTime();
          const now = new Date().getTime();
          const diff = expiry - now;

          if (diff > 0) {
            const hours = Math.floor(diff / (1000 * 60 * 60));
            const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((diff % (1000 * 60)) / 1000);
            newCountdowns[banner.id] = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
          } else {
            newCountdowns[banner.id] = t('promo.ended', "Berakhir");
          }
        }
      });

      setCountdowns(newCountdowns);
    };

    const timer = setInterval(updateCountdowns, 1000);
    updateCountdowns();

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBanners]);

  const goToSlide = (index: number) => {
    if (isTransitioning || index === currentIndex) return;
    clearTransitionTimeout();
    setIsTransitioning(true);
    setCurrentIndex(index);
    transitionTimeoutRef.current = setTimeout(() => setIsTransitioning(false), 500);
  };

  if (activeBanners.length === 0) return null;

  // Compact variant for sidebar or small spaces
  if (variant === "compact") {
    const banner = activeBanners[currentIndex];
    const Icon = banner.icon;

    return (
      <div
        className={cn("relative overflow-hidden rounded-xl", className)}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className={cn("bg-gradient-to-r p-4", banner.bgGradient)}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center flex-shrink-0">
              <Icon className="h-5 w-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-white text-sm truncate">{banner.title}</h3>
              <p className="text-white/80 text-xs truncate">{banner.subtitle}</p>
            </div>
          </div>

          {countdowns[banner.id] && (
            <div className="mt-2 flex items-center gap-2 text-white/90 text-xs">
              <Clock className="h-3 w-3" />
              <span>{t('promo.endsIn', 'Berakhir dalam:')} {countdowns[banner.id]}</span>
            </div>
          )}

          {banner.ctaLink.startsWith('http') ? (
            <a href={banner.ctaLink} target="_blank" rel="noopener noreferrer">
              <Button size="sm" className="w-full mt-3 bg-white text-gray-900 hover:bg-white/90 text-xs">
                {banner.ctaText}
              </Button>
            </a>
          ) : (
            <Link to={banner.ctaLink}>
              <Button size="sm" className="w-full mt-3 bg-white text-gray-900 hover:bg-white/90 text-xs">
                {banner.ctaText}
              </Button>
            </Link>
          )}
        </div>

        {/* Indicators */}
        {showIndicators && activeBanners.length > 1 && (
          <div className="flex justify-center gap-1 mt-2">
            {activeBanners.map((_, idx) => (
              <button
                key={idx}
                onClick={() => goToSlide(idx)}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  idx === currentIndex ? "w-4 bg-[#685AFF]" : "w-1.5 bg-gray-300"
                )}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // Center align if less than 3 banners
  const justifyClass = activeBanners.length <= 3 ? "justify-center" : "justify-start";

  return (
    <section className={cn("relative", className)}>
      {/* ALL SCREENS: Horizontal Scroll with Center Support */}
      <div className="relative">
        <div className={cn("flex gap-3 sm:gap-4 overflow-x-auto pb-2 px-4 snap-x snap-mandatory scrollbar-hide", justifyClass)} style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
          {activeBanners.map((banner, idx) => {
            const Icon = banner.icon;
            const hasImage = banner.imageUrl && banner.imageUrl.trim() !== '';
            const isFirst = idx === 0;

            const LinkWrapper = banner.ctaLink.startsWith('http')
              ? ({ children, className: cls }: any) => <a href={banner.ctaLink} target="_blank" rel="noopener noreferrer" className={cls}>{children}</a>
              : ({ children, className: cls }: any) => <Link to={banner.ctaLink} className={cls}>{children}</Link>;

            return (
              <LinkWrapper
                key={banner.id}
                className="flex-shrink-0 w-[200px] sm:w-[220px] md:w-[260px] lg:w-[300px] snap-start"
              >
                <div className={cn("relative rounded-xl overflow-hidden h-[130px] sm:h-[150px] flex flex-col", !hasImage && banner.bgGradient ? `bg-gradient-to-br ${banner.bgGradient}` : "bg-gray-100")}>
                  {/* Background Image — first banner is the LCP candidate. */}
                  {hasImage && (
                    <img
                      src={banner.imageUrl}
                      alt={banner.title}
                      width={560}
                      height={320}
                      loading={isFirst ? 'eager' : 'lazy'}
                      // @ts-expect-error fetchpriority is a real DOM attribute, types lag
                      fetchpriority={isFirst ? 'high' : 'auto'}
                      decoding={isFirst ? 'sync' : 'async'}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  )}
                  {/* Overlay for text readability */}
                  {hasImage && <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />}

                  {/* Content */}
                  <div className="relative z-10 p-3 sm:p-4 flex flex-col h-full">
                    {/* Tag */}
                    {banner.tag && (
                      <span className={cn("self-start inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-bold mb-2", banner.tagColor || "bg-white/90 text-gray-900")}>
                        <Sparkles className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                        {banner.tag}
                      </span>
                    )}

                    {/* Icon (only if no image) */}
                    {!hasImage && Icon && (
                      <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-white/20 flex items-center justify-center mb-2">
                        <Icon className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
                      </div>
                    )}

                    {/* Title & Subtitle */}
                    <h3 className="font-bold text-white text-sm sm:text-base leading-tight mb-1 line-clamp-1 drop-shadow-sm">
                      {banner.title.replace(/[\u26A1\u{1F389}\u{1F4B0}\u{1F381}]/gu, '').trim()}
                    </h3>
                    <p className="text-white/90 text-xs sm:text-sm line-clamp-1 drop-shadow-sm">
                      {banner.subtitle}
                    </p>

                    {/* Countdown if exists */}
                    {countdowns[banner.id] && (
                      <div className="mt-auto pt-2 flex items-center gap-1 text-white/90 text-[10px] sm:text-xs">
                        <Clock className="h-3 w-3" />
                        <span className="font-mono">{countdowns[banner.id]}</span>
                      </div>
                    )}
                  </div>
                </div>
              </LinkWrapper>
            );
          })}
        </div>
      </div>

    </section>
  );
}
