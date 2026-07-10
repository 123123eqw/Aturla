import { Gift, Sparkles, ArrowRight } from "lucide-react";
import { useState, useEffect } from "react";

interface AdBannerProps {
  /** Slot identifier for tracking */
  slot?: string;
  /** Custom class for sizing/spacing */
  className?: string;
  /** Banner variant: 'horizontal' (wide) or 'box' (vertical side banner) */
  variant?: "horizontal" | "box";
}

// Giveaway configuration
// eslint-disable-next-line react-refresh/only-export-components
export const adConfig = {
  link: "https://s.shopee.co.id/2g89Xq9a5d",
  banners: {
    horizontal: "/images/ads/banner-horizontal.png",
    box: "/images/ads/banner-box.png",
  },
  fallbackTitle: "Giveaway Spesial",
  fallbackDescription: "Dapatkan hadiah menarik setiap minggu!",
  fallbackCta: "Ikut Sekarang",
};

// Animated particle component
function FloatingParticle({ delay, size, left }: { delay: number; size: number; left: string }) {
  return (
    <div
      className="absolute rounded-full bg-white/20 animate-float-up pointer-events-none"
      style={{
        width: size,
        height: size,
        left,
        bottom: "-10px",
        animationDelay: `${delay}s`,
        animationDuration: "3s",
      }}
    />
  );
}

export default function AdBanner({ slot = "default", className = "", variant = "horizontal" }: AdBannerProps) {
  const isBox = variant === "box";
  const [isHovered, setIsHovered] = useState(false);
  const [pulse, setPulse] = useState(false);

  // Subtle pulse animation every few seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setPulse(true);
      setTimeout(() => setPulse(false), 1000);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className={`relative group ${className}`} data-ad-slot={slot}>
      <a
        href={adConfig.link}
        target="_blank"
        rel="noopener noreferrer"
        className={`block ${isBox ? "h-full" : ""}`}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div
          className={`relative overflow-hidden rounded-2xl border transition-all duration-500 ${
            isBox
              ? "h-full"
              : "h-auto"
          } ${
            isHovered
              ? "border-purple-400/50 dark:border-purple-400/30 shadow-xl shadow-purple-500/20 scale-[1.01]"
              : "border-purple-200/50 dark:border-white/10 shadow-md"
          }`}
        >
          {/* Background gradient */}
          <div className={`absolute inset-0 ${
            isBox
              ? "bg-gradient-to-b from-[#685AFF] via-[#7C6FFF] to-[#9B8FFF]"
              : "bg-gradient-to-r from-[#685AFF] via-[#7C6FFF] to-[#9B8FFF]"
          }`} />

          {/* Decorative pattern overlay */}
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white rounded-full -translate-y-1/2 translate-x-1/2" />
            <div className="absolute bottom-0 left-0 w-24 h-24 bg-white rounded-full translate-y-1/2 -translate-x-1/2" />
            <div className="absolute top-1/2 left-1/3 w-16 h-16 bg-white rounded-full -translate-y-1/2" />
          </div>

          {/* Floating particles */}
          <FloatingParticle delay={0} size={6} left="15%" />
          <FloatingParticle delay={1} size={4} left="45%" />
          <FloatingParticle delay={2} size={5} left="75%" />
          <FloatingParticle delay={0.5} size={3} left="90%" />

          {/* Content */}
          <div
            className={`relative z-10 flex items-center gap-2.5 sm:gap-4 ${
              isBox
                ? "flex-col justify-center h-full px-5 py-8 text-center"
                : "flex-row px-3 py-3 sm:px-6 sm:py-5"
            }`}
          >
            {/* Icon — smaller on mobile so text gets more breathing room */}
            <div className={`relative flex-shrink-0 ${pulse ? "animate-bounce" : ""}`}>
              <div className="w-9 h-9 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center border border-white/30 shadow-lg">
                <Gift className="w-4 h-4 sm:w-7 sm:h-7 text-white" />
              </div>
              {/* Sparkle accent — hidden on mobile to reduce clutter */}
              <Sparkles className="hidden sm:block absolute -top-1 -right-1 w-4 h-4 text-yellow-300 animate-pulse" />
            </div>

            {/* Text */}
            <div className={`flex-1 min-w-0 ${isBox ? "space-y-2" : "space-y-0.5"}`}>
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <h3 className="font-bold text-white text-[13px] sm:text-base leading-tight truncate">
                  🎁 {adConfig.fallbackTitle}
                </h3>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-yellow-400/20 border border-yellow-400/30 text-[10px] font-semibold text-yellow-200 uppercase tracking-wide flex-shrink-0">
                  Gratis
                </span>
              </div>
              {/* Description visible on mobile too — kept single-line with line-clamp-1 so it stays professional */}
              <p className="text-white/80 text-[11px] sm:text-sm leading-snug line-clamp-1 sm:line-clamp-none">
                {adConfig.fallbackDescription}
              </p>
            </div>

            {/* CTA Button — compact on mobile, arrow-only fits on tiny screens */}
            <div
              className={`flex-shrink-0 flex items-center gap-1 sm:gap-2 px-2.5 py-1.5 sm:px-5 sm:py-3 rounded-lg sm:rounded-xl bg-white text-[#685AFF] text-[11px] sm:text-sm font-bold shadow-lg transition-all duration-300 ${
                isHovered ? "shadow-xl scale-105" : ""
              } ${isBox ? "mt-2" : ""}`}
            >
              <span className="whitespace-nowrap">{adConfig.fallbackCta}</span>
              <ArrowRight className={`h-3 w-3 sm:h-3.5 sm:w-3.5 transition-transform duration-300 ${isHovered ? "translate-x-1" : ""}`} />
            </div>
          </div>
        </div>
      </a>

      {/* CSS for floating animation */}
      <style>{`
        @keyframes float-up {
          0% {
            transform: translateY(0) scale(1);
            opacity: 0.6;
          }
          100% {
            transform: translateY(-80px) scale(0);
            opacity: 0;
          }
        }
        .animate-float-up {
          animation: float-up 3s ease-out infinite;
        }
      `}</style>
    </div>
  );
}
