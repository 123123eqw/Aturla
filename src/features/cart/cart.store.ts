import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartItem } from '@/shared/types';

interface CartState {
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, 'quantity'>) => void;
  removeFromCart: (productId: string, packageDuration: string) => void;
  removeFromCartByIndex: (index: number) => void;
  updateQuantity: (productId: string, packageDuration: string, quantity: number) => void;
  updateQuantityByIndex: (index: number, quantity: number) => void;
  clearCart: () => void;
  getTotalPrice: () => number;
  getTotalItems: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      cart: [],
      
      addToCart: (item) => {
        // VALIDASI: Harga harus > 0 dan data lengkap
        if (!item.productId || !item.productName || (item.price === undefined || item.price === null || item.price <= 0)) {
          console.error('[CartStore] Invalid item - missing productId, productName, or price:', item);
          return; // Reject item with invalid data
        }

        const existingItem = get().cart.find(
          (i) => i.productId === item.productId && i.packageDuration === item.packageDuration
        );
        
        if (existingItem) {
          set((state) => ({
            cart: state.cart.map((i) =>
              i.productId === item.productId && i.packageDuration === item.packageDuration
                ? { ...i, quantity: i.quantity + 1 }
                : i
            ),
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
    }),
    {
      name: 'zuxop-cart',
    }
  )
);
