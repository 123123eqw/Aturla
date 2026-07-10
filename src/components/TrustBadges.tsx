import { cn } from "@/lib/utils";
import {
  ShieldCheck,
  Clock,
  Headphones,
  BadgeCheck,
} from "lucide-react";
import StatsBar from "./StatsBar";

interface TrustBadge {
  icon: React.ElementType;
  title: string;
  description: string;
  color: string;
}

const TRUST_BADGES: TrustBadge[] = [
  {
    icon: ShieldCheck,
    title: "Produk Legal",
    description: "Resmi dari provider terpercaya",
    color: "text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20",
  },
  {
    icon: Clock,
    title: "Proses Instan",
    description: "Pengiriman otomatis dalam menit",
    color: "text-blue-500 bg-blue-50 dark:bg-blue-900/20",
  },
  {
    icon: Headphones,
    title: "Support 24/7",
    description: "CS siap bantu kapan saja",
    color: "text-purple-500 bg-purple-50 dark:bg-purple-900/20",
  },
  {
    icon: BadgeCheck,
    title: "Garansi",
    description: "Uang kembali jika bermasalah",
    color: "text-amber-500 bg-amber-50 dark:bg-amber-900/20",
  },
];

const PAYMENT_METHODS = [
  { name: "QRIS", icon: "QRIS" },
  { name: "GoPay", icon: "GoPay" },
  { name: "OVO", icon: "OVO" },
  { name: "DANA", icon: "DANA" },
  { name: "Transfer Bank", icon: "Bank" },
  { name: "Virtual Account", icon: "VA" },
];

interface TrustBadgesProps {
  variant?: "default" | "compact" | "payment-only";
  className?: string;
  showPaymentMethods?: boolean;
}

export default function TrustBadges({
  variant = "default",
  className,
  showPaymentMethods = true,
}: TrustBadgesProps) {
  // Compact variant for product pages
  if (variant === "compact") {
    return (
      <div className={cn("flex flex-wrap gap-2", className)}>
        {TRUST_BADGES.slice(0, 4).map((badge, idx) => {
          const Icon = badge.icon;
          return (
            <div
              key={idx}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs",
                "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300"
              )}
              title={badge.description}
            >
              <Icon className={cn("h-3.5 w-3.5", badge.color.split(" ")[0])} />
              <span className="font-medium">{badge.title}</span>
            </div>
          );
        })}
      </div>
    );
  }

  // Payment methods only
  if (variant === "payment-only") {
    return (
      <div className={cn("space-y-3", className)}>
        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
          Metode Pembayaran
        </p>
        <div className="flex flex-wrap gap-2">
          {PAYMENT_METHODS.map((method) => (
            <div
              key={method.name}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-xs"
            >
              <span>{method.icon}</span>
              <span className="font-medium text-gray-700 dark:text-gray-300">
                {method.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Default full variant
  return (
    <section className={cn("py-10 bg-gray-50/50 dark:bg-gray-900/50", className)}>
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="text-center mb-8">
          <h2 className="text-xl md:text-2xl font-bold mb-1">
            Mengapa Memilih <span className="text-[#685AFF]">Zuxop Store</span>?
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto">
            Pengalaman terbaik dengan layanan premium
          </p>
        </div>

        {/* Trust Badges Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-4xl mx-auto">
          {TRUST_BADGES.map((badge, idx) => {
            const Icon = badge.icon;
            return (
              <div
                key={idx}
                className="group p-3 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 hover:shadow-sm transition-all duration-200"
              >
                <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center mb-2", badge.color)}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-sm mb-0.5">{badge.title}</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {badge.description}
                </p>
              </div>
            );
          })}
        </div>

        {/* Payment Methods - Static Grid */}
        {showPaymentMethods && (
          <div className="mt-10 max-w-4xl mx-auto">
            <p className="text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
              Metode Pembayaran
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {PAYMENT_METHODS.map((method) => (
                <div
                  key={method.name}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700"
                >
                  <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                    {method.name}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Stats Bar */}
        <div className="mt-10">
          <StatsBar />
        </div>
      </div>
    </section>
  );
}
