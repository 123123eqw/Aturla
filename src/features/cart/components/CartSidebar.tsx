import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { X, Plus, Minus, Trash2, ShoppingBag } from "lucide-react";
import { useStore } from "@/store/useStore";
import { formatPrice } from "@/data/products";
import { useStorageSync } from "@/shared/hooks";

interface CartSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CartSidebar({ isOpen, onClose }: CartSidebarProps) {
  const { cart, removeFromCartByIndex, updateQuantityByIndex, clearCart } = useStore();
  const navigate = useNavigate();
  
  // Enable cross-tab synchronization
  useStorageSync();

  const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const handleQuantityChange = (index: number, newQuantity: number) => {
    if (newQuantity < 1) return;
    updateQuantityByIndex(index, newQuantity);
  };

  const handleCheckout = () => {
    onClose();
    navigate("/cart");
  };

  // Close on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  // Prevent body scroll when sidebar is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/20 backdrop-blur-sm z-20 animate-fade-in"
          onClick={onClose}
        />
      )}
      
      {/* Sidebar */}
      <div className={`fixed top-0 right-0 h-full w-full sm:w-[400px] bg-background shadow-2xl z-30 transform transition-transform duration-300 ease-in-out ${
        isOpen ? 'translate-x-0' : 'translate-x-full'
      }`}>
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 sm:p-4 border-b border-border bg-card/80 backdrop-blur-sm">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-primary/10">
                <ShoppingBag className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-base sm:text-lg text-foreground">
                  Keranjang Belanja
                </h2>
                <p className="text-xs text-muted-foreground">
                  {cart.length} produk
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="Tutup keranjang"
              className="p-2 text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-all rounded-lg"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Cart Items */}
          <div className="flex-1 overflow-y-auto scrollbar-hide">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full p-8 text-center">
                <ShoppingBag className="h-16 w-16 text-muted-foreground mb-4" />
                <h3 className="font-display text-lg font-semibold text-foreground mb-2">
                  Keranjang Anda kosong
                </h3>
                <p className="text-muted-foreground mb-6">
                  Sepertinya Anda belum menambahkan produk
                </p>
                <button
                  onClick={() => { onClose(); navigate("/"); }}
                  className="px-6 py-2 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors"
                >
                  Jelajahi Produk
                </button>
              </div>
            ) : (
              <div className="p-3 sm:p-4 space-y-3">
                {cart.map((item, index) => (
                  <div key={index} className="bg-card rounded-xl border border-border p-3 sm:p-4">
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                        <img
                          src={item.productImage}
                          alt={item.productName}
                          className="w-full h-full object-contain"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(item.productName)}&background=8B5CF6&color=fff&size=48`;
                          }}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <Link 
                          to={`/product/${item.productSlug}`}
                          onClick={onClose}
                          className="font-semibold text-foreground text-sm hover:text-primary transition-colors block truncate"
                        >
                          {item.productName}
                        </Link>
                        <span className="inline-flex items-center px-2 py-0.5 mt-1 rounded bg-primary/10 text-[11px] font-medium text-primary">
                          {item.packageDuration}
                        </span>
                      </div>
                      <button
                        onClick={() => removeFromCartByIndex(index)}
                        className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors rounded-lg"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    
                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/50">
                      <div className="flex items-center gap-1 bg-muted/50 rounded-lg p-0.5">
                        <button
                          onClick={() => handleQuantityChange(index, item.quantity - 1)}
                          className="w-7 h-7 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-background transition-colors rounded-md disabled:opacity-40"
                          disabled={item.quantity <= 1}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm font-semibold">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => handleQuantityChange(index, item.quantity + 1)}
                          className="w-7 h-7 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-background transition-colors rounded-md"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="text-base font-bold text-primary">{formatPrice(item.price * item.quantity)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          {cart.length > 0 && (
            <div className="border-t border-border bg-card/80 backdrop-blur-sm">
              <div className="p-3 sm:p-4 space-y-3">
                {/* Price Summary */}
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="font-medium">{formatPrice(total)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Biaya Layanan</span>
                    <span className="font-medium text-emerald-600">GRATIS</span>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-border/50">
                    <span className="font-semibold text-foreground">Total</span>
                    <span className="text-lg font-bold text-primary">{formatPrice(total)}</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2">
                  <button
                    onClick={handleCheckout}
                    className="w-full px-4 py-3 rounded-xl font-semibold text-white bg-emerald-500 hover:bg-emerald-600 active:scale-[0.98] transition-all"
                  >
                    Lanjut ke Checkout
                  </button>
                  
                  <button
                    onClick={() => { onClose(); navigate("/"); }}
                    className="w-full px-4 py-2.5 rounded-xl font-semibold text-white bg-primary hover:bg-primary/90 active:scale-[0.98] transition-all"
                  >
                    Lanjutkan Belanja
                  </button>

                  <button
                    onClick={() => { clearCart(); }}
                    className="w-full px-4 py-2.5 rounded-xl font-medium text-destructive hover:bg-destructive/10 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                  >
                    <Trash2 className="h-4 w-4" />
                    Hapus Semua
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
