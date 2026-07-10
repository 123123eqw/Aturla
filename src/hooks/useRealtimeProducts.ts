import { useEffect, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabase';

/**
 * ⚠️ REALTIME DISABLED untuk Products table
 * Reason: Products table sudah di-remove dari Realtime publication karena
 * menyebabkan 82% database load (1M+ queries/hari)
 * 
 * Alternatif: Gunakan useOptimizedPolling untuk data yang jarang berubah
 * atau React Query dengan refetchInterval
 */
console.warn('[useRealtimeProducts] Realtime disabled for products table. Using fallback polling.');

export interface RealtimeProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  description?: string;
  image_url?: string;
  category?: string;
  is_active: boolean;
  stock?: number;
  created_at: string;
  updated_at: string;
}

interface UseRealtimeProductsOptions {
  onInsert?: (product: RealtimeProduct) => void;
  onUpdate?: (product: RealtimeProduct) => void;
  onDelete?: (product: RealtimeProduct) => void;
  onError?: (error: Error) => void;
  filter?: {
    category?: string;
    is_active?: boolean;
  };
}

export function useRealtimeProducts(options: UseRealtimeProductsOptions = {}) {
  const { onInsert, onUpdate, onDelete, onError, filter } = options;
  const channelRef = useRef<any>(null);

  const handlePayload = useCallback((payload: any) => {
    const { eventType, new: newRecord, old: oldRecord } = payload;

    switch (eventType) {
      case 'INSERT':
        if (newRecord && onInsert) {
          onInsert(newRecord as RealtimeProduct);
        }
        break;
      case 'UPDATE':
        if (newRecord && onUpdate) {
          onUpdate(newRecord as RealtimeProduct);
        }
        break;
      case 'DELETE':
        if (oldRecord && onDelete) {
          onDelete(oldRecord as RealtimeProduct);
        }
        break;
    }
  }, [onInsert, onUpdate, onDelete]);

  useEffect(() => {
    // Realtime disabled - products table removed from publication
    // Silahkan gunakan React Query dengan refetchInterval atau useOptimizedPolling
    // Cleanup function tetap diperlukan untuk consistency
    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, []);

  return {
    isSubscribed: false, // Always false karena Realtime disabled
    isDisabled: true,    // Flag untuk komponen mengetahui status
  };
}
