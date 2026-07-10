// src/hooks/useProducts.ts
// DEPRECATED: Hooks ini menggunakan fetchProductsByCategory dari supabase-optimized
// yang queryKey-nya BERBEDA dari useProductList (useProductQuery.ts).
// Gunakan useProductList / useInfiniteProducts dari @/hooks/useProductQuery.
//
// File ini dipertahankan hanya untuk ProductGrid.tsx yang masih import useProductsInfinite.
// TODO: migrate ProductGrid.tsx ke useInfiniteProducts dari useProductQuery.ts

import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import {
  fetchProductsByCategory,
  fetchFeaturedProducts,
  fetchProductDetail,
  fetchCategories,
  searchProducts,
} from '@/lib/supabase-optimized';
import { queryKeys } from '@/lib/queryClient'; // ← fix: pakai shared instance

export function useProductsInfinite(category: string) {
  return useInfiniteQuery({
    queryKey: queryKeys.products.category(category),
    queryFn: ({ pageParam = 0 }) => fetchProductsByCategory(category, pageParam as number),
    getNextPageParam: (lastPage: any, allPages) => {
      const loaded = allPages.reduce((sum: number, p: any) => sum + p.data.length, 0);
      return loaded < lastPage.count ? allPages.length : undefined;
    },
    initialPageParam: 0,
    staleTime: 5 * 60 * 1000,
    placeholderData: (prev) => prev,
  });
}

export function useFeaturedProducts() {
  return useQuery({
    queryKey: queryKeys.products.featured(),
    queryFn: () => fetchFeaturedProducts(),
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
}

export function useProductDetail(slug: string) {
  return useQuery({
    queryKey: queryKeys.products.detail(slug),
    queryFn: () => fetchProductDetail(slug),
    enabled: !!slug,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories.all(),
    queryFn: fetchCategories,
    staleTime: 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
}

export function useProductSearch(query: string) {
  return useQuery({
    queryKey: queryKeys.products.search(query),
    queryFn: () => searchProducts(query),
    enabled: query.length >= 2,
    staleTime: 2 * 60 * 1000,
    placeholderData: [],
  });
}
