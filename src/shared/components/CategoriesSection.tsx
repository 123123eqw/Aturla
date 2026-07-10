import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import {
  Play,
  Briefcase,
  Brain,
  Palette,
  Shield,
  Gamepad2,
  BookOpen,
  Smartphone,
  Zap,
  Ticket,
  Phone,
  Video,
  Wrench,
  Wallet,
  Music,
  Cloud,
  Share2,
  Globe,
  Code,
  Camera,
  ShoppingBag,
  Package,
  Rocket,
  TrendingUp,
  Database,
  Server,
  Wifi,
  FileText,
  Search,
  Mic,
  PenTool,
  Layers,
  Cpu,
  HardDrive,
  Lock,
  Monitor,
  Headphones,
  type LucideIcon,
} from "lucide-react";

interface CategoryWithCount {
  name: string;
  slug: string;
  icon: string | null;
  product_count: number;
}

// Color config per category with icon color for the Lucide icon
const categoryConfig: Record<string, { bg: string; border: string; text: string; iconColor: string }> = {
  "Apps Premium": { bg: "bg-violet-50 dark:bg-violet-500/10", border: "border-violet-200 dark:border-violet-500/20 hover:border-violet-300 dark:hover:border-violet-400/40", text: "text-violet-600 dark:text-violet-400", iconColor: "text-violet-500" },
  "AI Tools": { bg: "bg-violet-50 dark:bg-violet-500/10", border: "border-violet-200 dark:border-violet-500/20 hover:border-violet-300 dark:hover:border-violet-400/40", text: "text-violet-600 dark:text-violet-400", iconColor: "text-violet-500" },
  "Streaming": { bg: "bg-rose-50 dark:bg-rose-500/10", border: "border-rose-200 dark:border-rose-500/20 hover:border-rose-300 dark:hover:border-rose-400/40", text: "text-rose-600 dark:text-rose-400", iconColor: "text-rose-500" },
  "Productivity": { bg: "bg-blue-50 dark:bg-blue-500/10", border: "border-blue-200 dark:border-blue-500/20 hover:border-blue-300 dark:hover:border-blue-400/40", text: "text-blue-600 dark:text-blue-400", iconColor: "text-blue-500" },
  "Creative Tools": { bg: "bg-amber-50 dark:bg-amber-500/10", border: "border-amber-200 dark:border-amber-500/20 hover:border-amber-300 dark:hover:border-amber-400/40", text: "text-amber-600 dark:text-amber-400", iconColor: "text-amber-500" },
  "VPN": { bg: "bg-emerald-50 dark:bg-emerald-500/10", border: "border-emerald-200 dark:border-emerald-500/20 hover:border-emerald-300 dark:hover:border-emerald-400/40", text: "text-emerald-600 dark:text-emerald-400", iconColor: "text-emerald-500" },
  "Gaming": { bg: "bg-orange-50 dark:bg-orange-500/10", border: "border-orange-200 dark:border-orange-500/20 hover:border-orange-300 dark:hover:border-orange-400/40", text: "text-orange-600 dark:text-orange-400", iconColor: "text-orange-500" },
  "Education": { bg: "bg-indigo-50 dark:bg-indigo-500/10", border: "border-indigo-200 dark:border-indigo-500/20 hover:border-indigo-300 dark:hover:border-indigo-400/40", text: "text-indigo-600 dark:text-indigo-400", iconColor: "text-indigo-500" },
  "VPN & Security": { bg: "bg-emerald-50 dark:bg-emerald-500/10", border: "border-emerald-200 dark:border-emerald-500/20 hover:border-emerald-300 dark:hover:border-emerald-400/40", text: "text-emerald-600 dark:text-emerald-400", iconColor: "text-emerald-500" },
  "Voucher Digital": { bg: "bg-purple-50 dark:bg-purple-500/10", border: "border-purple-200 dark:border-purple-500/20 hover:border-purple-300 dark:hover:border-purple-400/40", text: "text-purple-600 dark:text-purple-400", iconColor: "text-purple-500" },
  "Nomor Virtual": { bg: "bg-pink-50 dark:bg-pink-500/10", border: "border-pink-200 dark:border-pink-500/20 hover:border-pink-300 dark:hover:border-pink-400/40", text: "text-pink-600 dark:text-pink-400", iconColor: "text-pink-500" },
  "Nokos": { bg: "bg-pink-50 dark:bg-pink-500/10", border: "border-pink-200 dark:border-pink-500/20 hover:border-pink-300 dark:hover:border-pink-400/40", text: "text-pink-600 dark:text-pink-400", iconColor: "text-pink-500" },
  "Editing Video": { bg: "bg-fuchsia-50 dark:bg-fuchsia-500/10", border: "border-fuchsia-200 dark:border-fuchsia-500/20 hover:border-fuchsia-300 dark:hover:border-fuchsia-400/40", text: "text-fuchsia-600 dark:text-fuchsia-400", iconColor: "text-fuchsia-500" },
  "Jasa Digital": { bg: "bg-cyan-50 dark:bg-cyan-500/10", border: "border-cyan-200 dark:border-cyan-500/20 hover:border-cyan-300 dark:hover:border-cyan-400/40", text: "text-cyan-600 dark:text-cyan-400", iconColor: "text-cyan-500" },
  "Keuangan": { bg: "bg-lime-50 dark:bg-lime-500/10", border: "border-lime-200 dark:border-lime-500/20 hover:border-lime-300 dark:hover:border-lime-400/40", text: "text-lime-600 dark:text-lime-400", iconColor: "text-lime-600" },
};

const defaultConfig = { bg: "bg-slate-50 dark:bg-slate-500/10", border: "border-slate-200 dark:border-slate-500/20 hover:border-slate-300 dark:hover:border-slate-400/40", text: "text-slate-600 dark:text-slate-400", iconColor: "text-slate-500" };

const getCategoryConfig = (name: string) => categoryConfig[name] || defaultConfig;

// Lucide icon name (from DB) → React component
const lucideIconMap: Record<string, LucideIcon> = {
  "play": Play,
  "play-circle": Play,
  "briefcase": Briefcase,
  "brain": Brain,
  "palette": Palette,
  "paintbrush": Palette,
  "shield": Shield,
  "shield-check": Shield,
  "lock": Lock,
  "gamepad": Gamepad2,
  "gamepad-2": Gamepad2,
  "book": BookOpen,
  "book-open": BookOpen,
  "graduation-cap": BookOpen,
  "smartphone": Smartphone,
  "monitor": Monitor,
  "zap": Zap,
  "lightbulb": Zap,
  "ticket": Ticket,
  "phone": Phone,
  "video": Video,
  "film": Video,
  "scissors": PenTool,
  "wrench": Wrench,
  "settings": Wrench,
  "tool": Wrench,
  "wallet": Wallet,
  "credit-card": Wallet,
  "banknote": Wallet,
  "dollar-sign": Wallet,
  "coins": Wallet,
  "music": Music,
  "headphones": Headphones,
  "cloud": Cloud,
  "share-2": Share2,
  "globe": Globe,
  "code": Code,
  "terminal": Code,
  "camera": Camera,
  "image": Camera,
  "shopping-bag": ShoppingBag,
  "shopping-cart": ShoppingBag,
  "package": Package,
  "box": Package,
  "rocket": Rocket,
  "trending-up": TrendingUp,
  "bar-chart": TrendingUp,
  "database": Database,
  "server": Server,
  "wifi": Wifi,
  "file-text": FileText,
  "folder": FileText,
  "search": Search,
  "mic": Mic,
  "pen-tool": PenTool,
  "edit": PenTool,
  "layers": Layers,
  "grid": Layers,
  "cpu": Cpu,
  "hard-drive": HardDrive,
};

// Category name → Lucide icon component (fallback when DB icon is missing)
const categoryIconMap: Record<string, LucideIcon> = {
  "AI Tools": Brain,
  "Apps Premium": Smartphone,
  "Streaming": Play,
  "Productivity": Briefcase,
  "Creative Tools": Palette,
  "VPN": Shield,
  "VPN & Security": Shield,
  "Gaming": Gamepad2,
  "Education": BookOpen,
  "Voucher Digital": Ticket,
  "Nomor Virtual": Phone,
  "Nokos": Phone,
  "Editing Video": Video,
  "Jasa Digital": Wrench,
  "Keuangan": Wallet,
  "Social Media": Share2,
  "Design": Palette,
  "Cloud Storage": Cloud,
  "Music": Music,
  "Antivirus": Shield,
};

/**
 * Resolve icon from DB value to a Lucide React component.
 * DB may store a Lucide icon name like "play", "briefcase", etc.
 */
function resolveIcon(dbIcon: string | null, categoryName: string): LucideIcon {
  if (dbIcon) {
    const normalized = dbIcon.toLowerCase().trim();
    if (lucideIconMap[normalized]) return lucideIconMap[normalized];
  }
  return categoryIconMap[categoryName] || Package;
}


// Satu fungsi fetch yang menjalankan kedua query SECARA PARALLEL.
// Sebelumnya: query 1 selesai → baru jalankan query 2 (serial waterfall).
// Sekarang: Promise.all → keduanya jalan bersamaan, selesai dalam waktu
// yang sama dengan query paling lambat (bukan jumlah keduanya).
async function fetchCategoriesWithCount(): Promise<CategoryWithCount[]> {
  const [productsResult, catsResult] = await Promise.all([
    supabase
      .from("products")
      .select("category")
      .eq("is_active", true),
    supabase
      .from("categories")
      .select("name, slug, icon")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
  ]);

  if (productsResult.error) throw productsResult.error;

  // Count products per category
  const countMap = new Map<string, number>();
  for (const p of productsResult.data || []) {
    if (p.category) {
      countMap.set(p.category, (countMap.get(p.category) || 0) + 1);
    }
  }

  // Build category lookup map from DB
  const catLookup = new Map<string, { slug: string; icon: string | null }>();
  for (const cat of catsResult.data || []) {
    catLookup.set(cat.name, { slug: cat.slug, icon: cat.icon });
    catLookup.set(cat.name.toLowerCase(), { slug: cat.slug, icon: cat.icon });
  }

  // Build final categories list from product counts
  const result: CategoryWithCount[] = [];
  for (const [name, count] of countMap.entries()) {
    const dbInfo = catLookup.get(name) || catLookup.get(name.toLowerCase());
    const slug =
      dbInfo?.slug ||
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    const icon = dbInfo?.icon || null;
    result.push({ name, slug, icon, product_count: count });
  }

  // Sort by product count desc, then alphabetically
  result.sort(
    (a, b) => b.product_count - a.product_count || a.name.localeCompare(b.name)
  );

  return result;
}

interface CategoriesSectionProps {
  className?: string;
}

export default function CategoriesSection({ className }: CategoriesSectionProps) {
  const { data: categories = [], isLoading: loading } = useQuery<CategoryWithCount[]>({
    queryKey: ["home", "categories-with-count"],
    queryFn: fetchCategoriesWithCount,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  if (loading) {
    return (
      <section className={cn("py-4", className)}>
        <div className="container">
          <div className="grid grid-cols-4 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-[110px] rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (categories.length === 0) return null;

  return (
    <section id="categories" className={cn("py-4", className)}>
      <div className="container">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-display text-lg md:text-xl font-bold text-foreground">
              Jelajahi <span className="text-[#685AFF]">Kategori</span>
            </h2>
            <p className="text-muted-foreground text-sm">
              Temukan produk digital sesuai kebutuhan Anda
            </p>
          </div>
          <Link
            to="/categories"
            className="text-sm font-medium text-primary hover:text-primary/80 transition-colors whitespace-nowrap"
          >
            Lihat Semua →
          </Link>
        </div>

        {/* Grid Categories */}
        <div className="grid grid-cols-4 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-3">
          {categories.map((cat) => {
            const config = getCategoryConfig(cat.name);
            const IconComponent = resolveIcon(cat.icon, cat.name);
            return (
              <Link
                key={cat.slug}
                to={`/category/${cat.slug}`}
                className={cn(
                  "group rounded-xl p-3 text-center transition-all duration-200 border",
                  config.bg, config.border,
                  "hover:shadow-lg hover:-translate-y-1"
                )}
              >
                <div className={cn(
                  "w-11 h-11 mx-auto rounded-xl bg-white dark:bg-gray-800 shadow-sm",
                  "flex items-center justify-center mb-2",
                  "group-hover:scale-110 transition-transform duration-200"
                )}>
                  <IconComponent className={cn("w-5 h-5", config.iconColor)} strokeWidth={1.8} />
                </div>
                <h3 className="font-semibold text-foreground text-xs mb-0.5 line-clamp-1">
                  {cat.name}
                </h3>
                <p className={cn("text-[10px] font-medium", config.text)}>
                  {cat.product_count} Produk
                </p>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
