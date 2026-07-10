/**
 * usePrefetch — prefetch data produk saat user hover navigasi.
 *
 * Menggunakan queryClient dari @/lib/queryClient (single source of truth).
 * Sebelumnya: import dari @/lib/queryClient yang sama instance-nya dengan
 * React provider — sekarang sudah dijamin sama.
 */
import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryClient';
import {
  fetchProductsByCategory,
  fetchFeaturedProducts,
  fetchCategories,
} from '@/lib/supabase-optimized';

export function usePrefetch() {
  // Gunakan useQueryClient() agar selalu dapat instance dari Provider
  // (lebih aman daripada import langsung saat testing/SSR)
  const qc = useQueryClient();

  const prefetchCategory = useCallback((category: string) => {
    qc.prefetchQuery({
      queryKey: queryKeys.products.category(category),
      queryFn: () => fetchProductsByCategory(category),
      staleTime: 5 * 60 * 1000,
    });
  }, [qc]);

  const prefetchHome = useCallback(() => {
    qc.prefetchQuery({
      queryKey: queryKeys.products.featured(),
      queryFn: () => fetchFeaturedProducts(),
      staleTime: 10 * 60 * 1000,
    });
    qc.prefetchQuery({
      queryKey: queryKeys.categories.all(),   // fix: was queryKeys.categories() (old shape)
      queryFn: () => fetchCategories(),
      staleTime: 60 * 60 * 1000,
    });
  }, [qc]);

  return { prefetchCategory, prefetchHome };
}
