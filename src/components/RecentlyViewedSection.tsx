import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import {
  Clock,
  Trash2,
  Eye,
  Loader2
} from "lucide-react";
import { useToast } from "@/shared/hooks";
import { cn } from "@/lib/utils";

interface RecentlyViewedItem {
  product_id: string;
  product_slug: string;
  product_name: string;
  product_image: string;
  viewed_at: string;
}

interface RecentlyViewedSectionProps {
  className?: string;
}

const STORAGE_KEY = 'zuxop_recently_viewed';

function getLocalStorage(): RecentlyViewedItem[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function saveLocalStorage(items: RecentlyViewedItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 12)));
  } catch {
    // Ignore storage errors
  }
}

export default function RecentlyViewedSection({ className }: RecentlyViewedSectionProps) {
  const { toast } = useToast();
  const [items, setItems] = useState<RecentlyViewedItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);

  useEffect(() => {
    // Direct localStorage access - no async needed
    const localItems = getLocalStorage();
    setItems(localItems);
    setIsLoading(false);
  }, []);

  const handleRemove = (productId: string, e: React.MouseEvent) => {
    e.preventDefault();
    const newItems = items.filter(item => item.product_id !== productId);
    setItems(newItems);
    saveLocalStorage(newItems);
    toast({
      title: "Dihapus",
      description: "Produk dihapus dari riwayat",
    });
  };

  const handleClearAll = () => {
    setItems([]);
    saveLocalStorage([]);
    toast({
      title: "Riwayat dihapus",
      description: "Semua riwayat produk telah dihapus",
    });
  };


  const formatPrice = (price?: number) => {
    if (!price) return "-";
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(price);
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));

    if (diffInHours < 1) return "Baru saja";
    if (diffInHours < 24) return `${diffInHours} jam yang lalu`;
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays === 1) return "Kemarin";
    if (diffInDays < 7) return `${diffInDays} hari yang lalu`;
    return date.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  };

  if (isLoading) {
    return (
      <section className={cn("py-2", className)}>
        <div className="container">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="h-5 w-5 text-[#685AFF]" />
            <h2 className="text-xl font-bold">Baru Dilihat</h2>
          </div>
          <div className="flex gap-3 overflow-hidden">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="w-[160px] flex-shrink-0">
                <div className="aspect-square bg-gray-100 dark:bg-gray-800 rounded-lg animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return null; // Don't show section if no recently viewed items
  }

  return (
    <section className={cn("py-2 bg-gradient-to-r from-gray-50/50 to-gray-100/50 dark:from-gray-900/50 dark:to-gray-800/50", className)}>
      <div className="container">
        {/* Header */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-[#685AFF]" />
            <h2 className="text-lg font-bold">Baru Dilihat</h2>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearAll}
              className="text-gray-500 hover:text-red-500 h-8 px-2"
            >
              <Trash2 className="h-3.5 w-3.5 mr-1" />
              <span className="text-xs">Hapus</span>
            </Button>
          </div>
        </div>

        {/* Products Horizontal Scroll */}
        <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide -mx-4 px-4">
          {items.map((item) => (
            <Link
              key={item.product_id}
              to={`/product/${item.product_slug}`}
              className="flex items-center gap-2 p-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg hover:border-[#685AFF]/50 hover:shadow-sm transition-all flex-shrink-0 w-[200px]"
            >
              <div className="w-10 h-10 rounded-md overflow-hidden bg-gray-100 dark:bg-gray-800 flex-shrink-0 relative">
                <img
                  src={item.product_image || `/images/products/${item.product_slug}.png`}
                  alt={item.product_name || "Product"}
                  className="w-full h-full object-contain"
                  loading="lazy"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                      item.product_name || "P"
                    )}&background=8B5CF6&color=fff&size=200`;
                  }}
                />
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="text-xs font-medium text-slate-900 dark:text-white truncate">
                  {item.product_name}
                </p>
                {item.price && (
                  <p className="text-xs font-semibold text-[#685AFF]">
                    {formatPrice(item.price)}
                  </p>
                )}
                <p className="text-[10px] text-gray-400">
                  {formatTimeAgo(item.viewed_at)}
                </p>
              </div>
              <button
                onClick={(e) => handleRemove(item.product_id, e)}
                disabled={removingId === item.product_id}
                className="p-1 rounded-full text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all flex-shrink-0"
              >
                {removingId === item.product_id ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Trash2 className="h-3 w-3" />
                )}
              </button>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
