/**
 * Aturla Wishlist Store
 * Persisted to localStorage — works offline, no auth required.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface WishlistItem {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  category: string;
  price: number;
  addedAt: string; // ISO
}

interface WishlistStore {
  items: WishlistItem[];
  add:    (item: WishlistItem) => void;
  remove: (id: string)         => void;
  toggle: (item: WishlistItem) => void;
  has:    (id: string)         => boolean;
  clear:  ()                   => void;
}

export const useWishlistStore = create<WishlistStore>()(
  persist(
    (set, get) => ({
      items: [],

      add: (item) => {
        if (get().has(item.id)) return;
        set((s) => ({ items: [{ ...item, addedAt: new Date().toISOString() }, ...s.items] }));
      },

      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),

      toggle: (item) => {
        if (get().has(item.id)) {
          get().remove(item.id);
        } else {
          get().add(item);
        }
      },

      has: (id) => get().items.some((i) => i.id === id),

      clear: () => set({ items: [] }),
    }),
    {
      name: "aturla-wishlist",
      version: 1,
    }
  )
);
