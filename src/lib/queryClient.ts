/**
 * src/lib/queryClient.ts
 *
 * SINGLE SOURCE OF TRUTH untuk TanStack Query client.
 *
 * Sebelumnya ada 3 instance berbeda:
 *   - App.tsx (inline) ← yang dipakai React provider
 *   - queryClient.ts   ← staleTime 30s, dipakai useProducts.ts & usePrefetch.ts
 *   - queryClientOptimized.ts ← staleTime 10min, tidak dipakai siapapun
 *
 * Akibatnya: prefetch dan useProducts hooks menulis ke cache yang berbeda
 * dari yang React render — prefetch jadi tidak berguna sama sekali.
 *
 * Fix: semua file import queryClient dari sini. App.tsx tetap pakai
 * QueryClientProvider dengan instance yang sama (diimport dari sini).
 */
import { QueryClient } from '@tanstack/react-query';
import { logger } from './logger';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 7 hari — produk apps premium jarang berubah.
      // Hanya di-invalidate saat admin update via invalidateCache.allProducts().
      // User yang buka web berkali-kali dalam seminggu tidak pernah refetch.
      staleTime: 7 * 24 * 60 * 60 * 1000,

      // 7 hari — data tetap di React Query memory selama seminggu.
      // Tutup tab dan buka lagi dalam seminggu → data langsung dari memory.
      gcTime: 7 * 24 * 60 * 60 * 1000,

      retry: 1,
      retryDelay: (attempt) => Math.min(500 * (2 ** attempt), 3000),

      networkMode: 'offlineFirst',

      // false — data freshness ditangani oleh:
      //   1. staleTime (background refetch setelah 5 menit)
      //   2. explicit invalidation (setelah mutation)
      //   3. refetchOnReconnect (setelah koneksi pulih)
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,

      // false — jika data sudah ada di cache dari navigasi sebelumnya,
      // langsung tampilkan, jangan refetch saat komponen mount ulang.
      // Semua data di-cache 7 hari — navigate halaman tidak perlu refetch.
      refetchOnMount: false,

      // Tampilkan data lama saat background refetch berjalan
      // (tidak ada loading spinner, tidak ada flash kosong)
      placeholderData: (previousData: unknown) => previousData,
    },
    mutations: {
      retry: 1,
      networkMode: 'online',
    },
  },
});

// ── Query Keys ──────────────────────────────────────────────────────────────
export const queryKeys = {
  products: {
    all: () => ['products'] as const,
    lists: () => ['products', 'list'] as const,
    list: (filters: { category?: string; search?: string; limit?: number }) =>
      ['products', 'list', filters] as const,
    details: () => ['products', 'detail'] as const,
    detail: (slug: string) => ['products', 'detail', slug] as const,
    featured: () => ['products', 'featured'] as const,
    category: (cat: string) => ['products', 'category', cat] as const,
    search: (q: string) => ['products', 'search', q] as const,
    infinite: (cat?: string) => ['products', 'infinite', cat || 'all'] as const,
  },
  flashSales: {
    all: () => ['flash-sales'] as const,
    active: () => ['flash-sales', 'active'] as const,
  },
  categories: {
    all: () => ['categories'] as const,
    withCount: () => ['home', 'categories-with-count'] as const,
  },
  banners: () => ['banners'] as const,
  config: () => ['config'] as const,
  user: {
    profile: (uid: string) => ['user', 'profile', uid] as const,
    orders: (uid: string) => ['user', 'orders', uid] as const,
    balance: (uid: string) => ['wallet-balance', uid] as const,
  },
};

// ── Cache invalidation helpers ──────────────────────────────────────────────
export const invalidateCache = {
  allProducts: () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.products.all() }),

  product: (slug: string) =>
    queryClient.invalidateQueries({ queryKey: queryKeys.products.detail(slug) }),

  productLists: () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.products.lists() }),

  categories: () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.categories.all() }),

  everything: () => {
    logger.warn('[QueryClient] Clearing entire cache');
    queryClient.clear();
  },
};
