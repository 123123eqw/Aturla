import { ShoppingCart, ArrowRight, Loader2 } from 'lucide-react';
import { formatPrice } from '@/data/products';

interface StickyCheckoutBarProps {
  productName: string;
  packageDuration: string;
  price: number;
  onBuyNow: () => void;
  onAddToCart: () => void;
  isVisible: boolean;
  hasVariantSelected?: boolean;
  loading?: boolean;
}

export default function StickyCheckoutBar({
  productName,
  packageDuration,
  price,
  onBuyNow,
  onAddToCart,
  isVisible,
  hasVariantSelected = false,
  loading = false
}: StickyCheckoutBarProps) {
  if (!isVisible) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 md:bottom-6 md:left-1/2 md:right-auto md:transform md:-translate-x-1/2 md:w-[90%] md:max-w-4xl">
      <div className="bg-background/98 backdrop-blur-xl border-t md:border border-border/40 md:rounded-2xl shadow-[0_-4px_20px_-4px_rgba(0,0,0,0.1)] md:shadow-2xl p-3 md:p-4">

        {/* Mobile Layout - Clean 2-row design */}
        <div className="flex md:hidden flex-col gap-2.5">
          {/* Row 1: Product Info */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#685AFF]/20 to-[#9B8FFF]/5 flex items-center justify-center flex-shrink-0 border border-[#685AFF]/20">
              <ShoppingCart className="w-5 h-5 text-[#685AFF] dark:text-[#9B8FFF]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-foreground text-sm leading-tight line-clamp-1">
                {productName}
              </p>
              {hasVariantSelected ? (
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs text-muted-foreground line-clamp-1">{packageDuration}</span>
                  <span className="text-sm font-bold text-[#685AFF] dark:text-[#9B8FFF]">{formatPrice(price)}</span>
                </div>
              ) : (
                <p className="text-xs text-amber-600 dark:text-amber-400 font-medium mt-0.5">Pilih varian terlebih dahulu</p>
              )}
            </div>
          </div>

          {/* Row 2: Action Buttons - Full width */}
          <div className="flex items-center gap-2">
            <button
              onClick={onAddToCart}
              className="flex-1 py-2.5 rounded-xl border border-border bg-secondary/50 hover:bg-secondary active:scale-[0.98] transition-all flex items-center justify-center gap-2"
              aria-label="Tambah ke Keranjang"
            >
              <ShoppingCart className="w-4 h-4 text-foreground" />
              <span className="text-sm font-medium text-foreground">Keranjang</span>
            </button>

            <button
              onClick={onBuyNow}
              disabled={loading}
              className="flex-[1.5] py-2.5 rounded-xl bg-gradient-to-r from-[#685AFF] via-[#7C6FFF] to-[#9B8FFF] hover:from-[#5849EE] hover:via-[#6C5FEF] hover:to-[#8B7FEF] active:scale-[0.98] text-white font-semibold flex items-center justify-center gap-2 text-sm transition-all disabled:opacity-50 shadow-md shadow-[#685AFF]/30"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  Beli Sekarang
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Desktop Layout - Horizontal */}
        <div className="hidden md:flex items-center justify-between gap-4">
          {/* Product Info */}
          <div className="flex items-center gap-4 min-w-0 flex-1">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#685AFF]/20 to-[#9B8FFF]/10 flex items-center justify-center flex-shrink-0">
              <ShoppingCart className="w-6 h-6 text-[#685AFF] dark:text-[#9B8FFF]" />
            </div>
            <div className="min-w-0">
              <p className="font-display font-semibold text-foreground text-sm truncate">
                {productName}
              </p>
              {hasVariantSelected ? (
                <p className="text-xs text-muted-foreground">
                  {packageDuration} • <span className="text-[#685AFF] dark:text-[#9B8FFF] font-semibold">{formatPrice(price)}</span>
                </p>
              ) : (
                <p className="text-xs text-amber-500 font-medium">Silahkan pilih produk</p>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3">
            <button
              onClick={onAddToCart}
              className="px-4 py-2.5 rounded-xl border border-border/50 bg-secondary/50 hover:bg-secondary/80 text-sm font-medium button-hover"
            >
              <ShoppingCart className="w-4 h-4 mr-2" />
              Tambah ke Keranjang
            </button>

            <button
              onClick={onBuyNow}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#685AFF] via-[#7C6FFF] to-[#9B8FFF] hover:from-[#5849EE] hover:via-[#6C5FEF] hover:to-[#8B7FEF] text-white font-semibold button-hover flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-[#685AFF]/30"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Memproses...
                </>
              ) : (
                <>
                  Beli Sekarang
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
