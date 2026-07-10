import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface Banner {
  id: string;
  image_url: string;
  alt_text: string;
  link?: string;
  is_active: boolean;
  sort_order: number;
}

// Default banners jika database belum ada
const defaultBanners: Banner[] = [
  {
    id: "1",
    image_url: "/images/banner-1.webp",
    alt_text: "Promo langganan premium digital - Diskon spesial Apps Premium dan Streaming",
    is_active: true,
    sort_order: 1,
  },
  {
    id: "2",
    image_url: "/images/banner-2.webp",
    alt_text: "Paket hemat Microsoft 365 dan Canva Pro - Harga terjangkau",
    is_active: true,
    sort_order: 2,
  },
  {
    id: "3",
    image_url: "/images/banner-3.webp",
    alt_text: "Netflix, Spotify, YouTube Premium - Pengiriman instan 24/7",
    is_active: true,
    sort_order: 3,
  },
];

// Cached fetch shared by every PromoBanner mount via React Query.
async function fetchActiveBanners(): Promise<Banner[]> {
  const { data, error } = await supabase
    .from("banners")
    .select("id, image_url, alt_text, link, is_active, sort_order")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) {
    // Table doesn't exist yet — caller will fall back to defaults.
    return [];
  }
  return (data as Banner[]) || [];
}

export default function PromoBanner() {
  const { data: dbBanners, isLoading } = useQuery<Banner[]>({
    queryKey: ["home", "banners"],
    queryFn: fetchActiveBanners,
    staleTime: 15 * 60 * 1000, // 15 minutes
    gcTime: 60 * 60 * 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const banners = dbBanners && dbBanners.length > 0 ? dbBanners : defaultBanners;
  const loading = isLoading;
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [currentX, setCurrentX] = useState(0);
  const sliderRef = useRef<HTMLDivElement>(null);

  // Load banners — handled by React Query above (`useQuery` for "home/banners")

  const goToSlide = (index: number) => {
    if (index < 0 || index >= banners.length) return;
    setCurrentSlide(index);
    setIsAutoPlaying(false);
    setTimeout(() => setIsAutoPlaying(true), 10000);
  };

  // Auto slide every 7 seconds
  useEffect(() => {
    if (!isAutoPlaying || banners.length <= 1) return;
    
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % banners.length);
    }, 7000);
    return () => clearInterval(interval);
  }, [isAutoPlaying, banners.length]);

  // Loading skeleton
  if (loading) {
    return (
      <section className="py-1">
        <div className="container px-4 sm:px-6 lg:px-8">
          <Skeleton className="w-full h-[140px] sm:h-[200px] rounded-xl" />
          <div className="flex justify-center gap-2 mt-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="w-2 h-2 rounded-full" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  // Jika tidak ada banner aktif, tampilkan default pertama saja
  const activeBanners = banners.length > 0 ? banners : defaultBanners;

  // Mouse drag handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (activeBanners.length <= 1) return;
    setIsDragging(true);
    setStartX(e.clientX);
    setCurrentX(e.clientX);
    setIsAutoPlaying(false);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    e.preventDefault();
    setCurrentX(e.clientX);
  };

  const handleMouseUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    
    if (activeBanners.length <= 1) {
      setIsAutoPlaying(true);
      return;
    }
    
    const diff = startX - currentX;
    if (Math.abs(diff) > 50) {
      let nextSlide;
      if (diff > 0) {
        // Swipe left - next slide
        nextSlide = (currentSlide + 1) % activeBanners.length;
        goToSlide(nextSlide);
      } else {
        // Swipe right - previous slide
        nextSlide = currentSlide === 0 ? activeBanners.length - 1 : currentSlide - 1;
        goToSlide(nextSlide);
      }
    } else {
      // Not enough movement, resume auto-play
      setTimeout(() => setIsAutoPlaying(true), 1000);
    }
  };

  // Touch handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    if (activeBanners.length <= 1) return;
    setIsDragging(true);
    setStartX(e.touches[0].clientX);
    setCurrentX(e.touches[0].clientX);
    setIsAutoPlaying(false);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || activeBanners.length <= 1) return;
    setCurrentX(e.touches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (!isDragging) return;
    setIsDragging(false);
    
    if (activeBanners.length <= 1) {
      setIsAutoPlaying(true);
      return;
    }
    
    const diff = startX - currentX;
    if (Math.abs(diff) > 50) {
      let nextSlide;
      if (diff > 0) {
        // Swipe left - next slide
        nextSlide = (currentSlide + 1) % activeBanners.length;
        goToSlide(nextSlide);
      } else {
        // Swipe right - previous slide
        nextSlide = currentSlide === 0 ? activeBanners.length - 1 : currentSlide - 1;
        goToSlide(nextSlide);
      }
    } else {
      // Not enough movement, resume auto-play
      setTimeout(() => setIsAutoPlaying(true), 1000);
    }
  };

  return (
    <section className="py-1 sm:py-2">
      <div className="container px-4 sm:px-6 lg:px-8">
        {/* Banner Slider */}
        <div 
          ref={sliderRef}
          className="overflow-hidden select-none relative"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
        >
          <div
            className="flex transition-all duration-700 ease-out"
            style={{ 
              transform: `translateX(-${currentSlide * 100}%)`,
              transition: isDragging 
                ? 'none' 
                : 'transform 700ms cubic-bezier(0.4, 0, 0.2, 1), opacity 500ms ease-out'
            }}
          >
            {activeBanners.map((banner, index) => (
              <div key={banner.id} className="w-full flex-shrink-0">
                <a 
                  href={banner.link || "#"}
                  onClick={(e) => {
                    if (!banner.link || banner.link === "#") {
                      e.preventDefault();
                    }
                  }}
                  className="block"
                >
                  <img
                    src={banner.image_url}
                    alt={banner.alt_text}
                    width={1200}
                    height={320}
                    className="w-full h-auto object-contain transform transition-all duration-700 ease-out rounded-xl"
                    style={{ 
                      maxHeight: "220px",
                      filter: index === currentSlide 
                        ? 'brightness(1) contrast(1) saturate(1)' 
                        : 'brightness(0.8) contrast(0.9) saturate(0.9)',
                      transform: `scale(${index === currentSlide ? 1.01 : 1})`
                    }}
                    draggable={false}
                    loading={index === 0 ? "eager" : "lazy"}
                    decoding="async"
                    fetchpriority={index === 0 ? "high" : "low"}
                  />
                </a>
              </div>
            ))}
          </div>
        </div>

        {/* Navigation Dots - improved touch target size (min 44x44px) */}
        {activeBanners.length > 1 && (
        <div className="flex justify-center gap-1 mt-2 sm:mt-3">
          {activeBanners.map((_, index) => (
            <button
              key={index}
              onClick={() => goToSlide(index)}
              className="relative w-11 h-11 flex items-center justify-center"
              aria-label={`Go to slide ${index + 1}`}
            >
              <span className={`relative block rounded-full transition-all duration-500 ease-out overflow-hidden ${
                index === currentSlide
                  ? "w-8 h-2 bg-gradient-to-r from-purple-500 to-blue-500 shadow-lg shadow-purple-500/50"
                  : "w-2 h-2 bg-gray-600 hover:bg-gray-500 hover:scale-110"
              }`}>
                {/* Active dot animation */}
                {index === currentSlide && (
                  <span className="absolute inset-0 bg-gradient-to-r from-purple-400 to-blue-400 animate-pulse opacity-50" />
                )}
              </span>
            </button>
          ))}
        </div>
        )}
      </div>
    </section>
  );
}
