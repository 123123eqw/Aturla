/**
 * Realtime sync for product variants.
 * When admin updates price/stock, all connected clients get fresh data immediately.
 * This eliminates the stale-cache problem where users see old prices.
 */
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { productKeys } from './useProductQuery';
import { logger } from '@/lib/logger';

/**
 * Subscribe to product_variants changes via Supabase Realtime.
 * When any variant is updated (price, stock, is_active), invalidate
 * all product queries so React Query refetches fresh data.
 * 
 * Mount this once at app level (e.g., in App.tsx or a layout component).
 */
export function useProductRealtimeSync() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const channel = supabase
      .channel('product-variants-sync')
      .on(
        'postgres_changes',
        {
          event: '*', // INSERT, UPDATE, DELETE
          schema: 'public',
          table: 'product_variants',
        },
        (payload) => {
          logger.log('[RealtimeSync] product_variants changed:', payload.eventType);
          
          // Invalidate all product queries — React Query will refetch
          queryClient.invalidateQueries({ queryKey: productKeys.all });
          
          // Also clear localStorage cache to prevent stale placeholderData
          clearProductLocalStorageCache();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          logger.log('[RealtimeSync] Subscribed to product variant changes');
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);
}

/**
 * Clear all product-related localStorage caches.
 * Called when realtime update is received to prevent stale placeholderData.
 */
function clearProductLocalStorageCache() {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith('zuxop_products') || key === 'zuxop_products_v2')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
    if (keysToRemove.length > 0) {
      logger.log('[RealtimeSync] Cleared', keysToRemove.length, 'localStorage product caches');
    }
  } catch {
    // Ignore localStorage errors
  }
}
