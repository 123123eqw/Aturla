import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import type { NokosOrder } from '../types/nokos.types'

type FilterStatus = 'ALL' | 'PENDING' | 'RECEIVED' | 'CANCELED' | 'TIMEOUT' | 'FINISHED' | 'BANNED'

export function useNokosHistory(filter: FilterStatus = 'ALL', page = 1, pageSize = 20) {
  const [orders, setOrders] = useState<NokosOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [totalCount, setTotalCount] = useState(0)
  const [syncingIds, setSyncingIds] = useState<string[]>([])

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true)
      
      let query = supabase
        .from('nokos_orders')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1)

      if (filter !== 'ALL') {
        query = query.eq('status', filter)
      }

      const { data, error: fetchError, count } = await query

      if (fetchError) throw fetchError

      setOrders(data || [])
      setTotalCount(count || 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders')
    } finally {
      setLoading(false)
    }
  }, [filter, page, pageSize])

  useEffect(() => {
    fetchOrders()
  }, [fetchOrders])

  // Process refund for a specific order
  const processRefund = useCallback(async (orderId: string) => {
    try {
      setSyncingIds(prev => [...prev, orderId])
      
      const { data, error } = await supabase.functions.invoke('nokos-process-refund', {
        body: { order_id: orderId, reason: 'manual' }
      })
      
      if (error) {
        throw new Error(error.message || 'Refund failed')
      }
      
      // Refresh orders to show updated refund status
      await fetchOrders()
      
      return data
    } catch (err) {
      console.error('Failed to process refund:', err)
      throw err
    } finally {
      setSyncingIds(prev => prev.filter(id => id !== orderId))
    }
  }, [fetchOrders])

  // Sync all orders from 5SIM API
  const syncAllOrders = useCallback(async () => {
    try {
      setSyncingIds(prev => [...prev, 'sync-all'])
      
      const { data, error } = await supabase.functions.invoke('nokos-sync-all-orders', {
        body: {}
      })
      
      if (error) {
        throw new Error(error.message || 'Sync failed')
      }
      
      console.log('Sync all orders result:', data)
      
      // Refresh orders to show updated status
      await fetchOrders()
      
      return data
    } catch (err) {
      console.error('Failed to sync all orders:', err)
      throw err
    } finally {
      setSyncingIds(prev => prev.filter(id => id !== 'sync-all'))
    }
  }, [fetchOrders])

  // Cancel an active order and trigger refund
  const cancelOrder = useCallback(async (orderId: string) => {
    try {
      setSyncingIds(prev => [...prev, orderId])
      
      const { data, error } = await supabase.functions.invoke('nokos-cancel-order', {
        body: { order_id: orderId }
      })
      
      if (error) {
        throw new Error(error.message || 'Cancel failed')
      }
      
      // Refresh orders to show updated status
      await fetchOrders()
      
      return data
    } catch (err) {
      console.error('Failed to cancel order:', err)
      throw err
    } finally {
      setSyncingIds(prev => prev.filter(id => id !== orderId))
    }
  }, [fetchOrders])

  const totalPages = Math.ceil(totalCount / pageSize)

  return {
    orders,
    loading,
    error,
    totalCount,
    totalPages,
    currentPage: page,
    refresh: fetchOrders,
    processRefund,
    cancelOrder,
    syncAllOrders,
    syncingIds,
  }
}
