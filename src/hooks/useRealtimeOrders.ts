import { useEffect, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabase';

export interface RealtimeOrder {
  id: string;
  invoice_code: string;
  customer_name: string;
  customer_whatsapp: string;
  total_amount: number;
  final_amount: number;
  status: 'pending' | 'awaiting_confirmation' | 'paid' | 'expired' | 'cancelled';
  payment_method: string;
  payment_proof_url?: string | null;
  created_at: string;
  expires_at: string;
  items?: any[];
}

interface UseRealtimeOrdersOptions {
  onInsert?: (order: RealtimeOrder) => void;
  onUpdate?: (order: RealtimeOrder) => void;
  onDelete?: (order: RealtimeOrder) => void;
  onError?: (error: Error) => void;
  filter?: {
    status?: string[];
    invoice_code?: string;
    user_id?: string;  // REQUIRED: Filter by user untuk performance
  };
  enabled?: boolean;   // Toggle subscription on/off
}

export function useRealtimeOrders(options: UseRealtimeOrdersOptions = {}) {
  const { onInsert, onUpdate, onDelete, onError, filter, enabled = true } = options;
  const channelRef = useRef<any>(null);
  
  // ⚠️ Guard: user_id wajib ada untuk performance
  // Kalau tidak ada user_id, tidak buat subscription (too expensive)
  const canSubscribe = enabled && !!filter?.user_id;

  const handlePayload = useCallback((payload: any) => {
    const { eventType, new: newRecord, old: oldRecord } = payload;

    switch (eventType) {
      case 'INSERT':
        if (newRecord && onInsert) {
          onInsert(newRecord as RealtimeOrder);
        }
        break;
      case 'UPDATE':
        if (newRecord && onUpdate) {
          onUpdate(newRecord as RealtimeOrder);
        }
        break;
      case 'DELETE':
        if (oldRecord && onDelete) {
          onDelete(oldRecord as RealtimeOrder);
        }
        break;
    }
  }, [onInsert, onUpdate, onDelete]);

  useEffect(() => {
    // Guard: tidak subscribe kalau tidak ada user_id
    if (!canSubscribe) {
      return;
    }

    // Build filter string with user_id (REQUIRED)
    let filterString = `user_id=eq.${filter.user_id}`;
    
    if (filter?.status && filter.status.length > 0) {
      filterString += `,status=in.(${filter.status.join(',')})`;
    }
    if (filter?.invoice_code) {
      filterString += `,invoice_code=eq.${filter.invoice_code}`;
    }

    // Create unique channel name
    const channelName = filter?.invoice_code 
      ? `orders-${filter.invoice_code}-${filter.user_id?.slice(0, 8)}`
      : `orders-${filter.user_id?.slice(0, 8)}-${Date.now()}`;

    // Subscribe to orders channel dengan user_id filter
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: filterString,
        },
        handlePayload
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          if (import.meta.env.DEV) {
            console.log('[Realtime] Orders channel subscribed for user:', filter.user_id?.slice(0, 8));
          }
        } else if (status === 'CHANNEL_ERROR') {
          onError?.(new Error('Failed to subscribe to orders realtime'));
        }
      });

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [filter?.user_id, filter?.invoice_code, filter?.status?.join(','), handlePayload, onError, canSubscribe]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    isSubscribed: !!channelRef.current,
    canSubscribe,      // Expose untuk komponen mengetahui kenapa tidak subscribe
  };
}
