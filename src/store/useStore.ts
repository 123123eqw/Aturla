import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CartItem {
  productId: string;
  productName: string;
  productSlug: string;
  productImage: string;
  packageDuration: string;
  price: number;
  quantity: number;
  email: string;
  whatsappNumber?: string;
  notes?: string;
  // Variant support
  variantId?: string;
  variantName?: string;
  // Cashback support
  cashbackType?: string;
  cashbackValue?: number;
}

export interface LocalOrder {
  id: string;
  productName: string;
  packageDuration: string;
  email: string;
  whatsappNumber?: string;
  price: number;
  notes?: string;
  status: 'Pending' | 'Processing' | 'Completed';
  createdAt: string;
}

interface StoreSettings {
  whatsappNumber: string;
  storeName: string;
  footerText: string;
  storeEmail: string;
  storeAddress: string;
  socialLinks: {
    instagram: string;
    twitter: string;
    youtube: string;
    telegram: string;
  };
}

/**
 * @deprecated Cart operations have been consolidated into `useCartStore`
 *   (src/features/cart/cart.store.ts).  The cart fields on this store are
 *   kept for backward compatibility with persisted `zuxop-store` data during
 *   migration but new code should import from `@/features/cart/cart.store`.
 */
interface Store {
  // Cart — DEPRECATED: use useCartStore from @/features/cart/cart.store
  /** @deprecated Use useCartStore */
  cart: CartItem[];
  /** @deprecated Use useCartStore.addToCart */
  addToCart: (item: Omit<CartItem, 'quantity'>) => void;
  /** @deprecated Use useCartStore.removeFromCart */
  removeFromCart: (productId: string, packageDuration: string) => void;
  /** @deprecated Use useCartStore.removeFromCartByIndex */
  removeFromCartByIndex: (index: number) => void;
  /** @deprecated Use useCartStore.updateQuantity */
  updateQuantity: (productId: string, packageDuration: string, quantity: number) => void;
  /** @deprecated Use useCartStore.updateQuantityByIndex */
  updateQuantityByIndex: (index: number, quantity: number) => void;
  /** @deprecated Use useCartStore.clearCart */
  clearCart: () => void;
  /** @deprecated Use useCartStore.getTotalPrice */
  getTotalPrice: () => number;
  /** @deprecated Use useCartStore.getTotalItems */
  getTotalItems: () => number;
  
  // Orders (local only)
  orders: LocalOrder[];
  addOrder: (order: Omit<LocalOrder, 'id' | 'createdAt'>) => void;
  
  // Settings
  settings: StoreSettings;
  updateSettings: (settings: Partial<StoreSettings>) => void;
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      // Cart
      cart: [],
      addToCart: (item) => {
        // Match by variantId if available, otherwise by productId + packageDuration
        const existingItem = get().cart.find((i) => {
          if (item.variantId && i.variantId) {
            return i.variantId === item.variantId;
          }
          return i.productId === item.productId && i.packageDuration === item.packageDuration;
        });
        
        if (existingItem) {
          set((state) => ({
            cart: state.cart.map((i) => {
              const isMatch = item.variantId && i.variantId
                ? i.variantId === item.variantId
                : i.productId === item.productId && i.packageDuration === item.packageDuration;
              return isMatch ? { ...i, quantity: i.quantity + 1 } : i;
            }),
          }));
        } else {
          set((state) => ({
            cart: [...state.cart, { ...item, quantity: 1 }],
          }));
        }
      },
      
      removeFromCart: (productId, packageDuration) => {
        set((state) => ({
          cart: state.cart.filter(
            (item) => !(item.productId === productId && item.packageDuration === packageDuration)
          ),
        }));
      },
      
      removeFromCartByIndex: (index) => {
        set((state) => ({
          cart: state.cart.filter((_, i) => i !== index),
        }));
      },
      
      updateQuantity: (productId, packageDuration, quantity) => {
        if (quantity <= 0) {
          get().removeFromCart(productId, packageDuration);
        } else {
          set((state) => ({
            cart: state.cart.map((item) =>
              item.productId === productId && item.packageDuration === packageDuration
                ? { ...item, quantity }
                : item
            ),
          }));
        }
      },
      
      updateQuantityByIndex: (index, quantity) => {
        if (quantity <= 0) {
          get().removeFromCartByIndex(index);
        } else {
          set((state) => ({
            cart: state.cart.map((item, i) =>
              i === index ? { ...item, quantity } : item
            ),
          }));
        }
      },
      
      clearCart: () => {
        set({ cart: [] });
      },
      
      getTotalPrice: () => {
        return get().cart.reduce((total, item) => total + item.price * item.quantity, 0);
      },
      
      getTotalItems: () => {
        return get().cart.reduce((total, item) => total + item.quantity, 0);
      },
      
      // Orders (local only)
      orders: [],
      addOrder: (order) => {
        const newOrder: LocalOrder = {
          ...order,
          id: Date.now().toString(),
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          orders: [...state.orders, newOrder],
        }));
      },
      
      // Settings
      settings: {
        whatsappNumber: '6285830277488',
        storeName: 'Zuxop',
        footerText: 'Zuxop menyediakan berlangganan digital terjangkau termasuk Apps Premium, layanan streaming, aplikasi produktivitas, dan layanan VPN.',
        storeEmail: 'support@zuxop.store',
        storeAddress: 'Indonesia',
        socialLinks: {
          instagram: 'https://instagram.com/zuxop.store',
          twitter: 'https://twitter.com/zuxopstore',
          youtube: 'https://youtube.com/@zuxopstore',
          telegram: 'https://t.me/zuxopstore',
        },
      },
      
      updateSettings: (newSettings) => {
        set((state) => ({
          settings: { ...state.settings, ...newSettings },
        }));
      },
    }),
    {
      name: 'zuxop-store',
      partialize: (state) => ({
        cart: state.cart,
        orders: state.orders,
        settings: state.settings,
      }),
    }
  )
);
