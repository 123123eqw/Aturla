import { useState, useCallback, useEffect, useRef } from 'react'
import { nokosApi } from '../lib/nokos-api'
import type { NokosOrder } from '../types/nokos.types'

export function useNokosOrder() {
  const [order, setOrder] = useState<NokosOrder | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPolling, setIsPolling] = useState(false)
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const createOrder = useCallback(async (country: string, operator: string, product: string) => {
    try {
      setLoading(true)
      setError(null)
      const data = await nokosApi.createOrder(country, operator, product)
      
      // Defensive: ensure data is valid before setting state
      if (!data || typeof data !== 'object') {
        throw new Error('Response order tidak valid')
      }
      
      setOrder(data)
      return data
    } catch (err: any) {
      // Extract error message from edge function response
      const message = err?.error || err?.message || 'Gagal membuat order. Silakan coba lagi.'
      setError(message)
      throw new Error(message)
    } finally {
      setLoading(false)
    }
  }, [])

  const checkOrder = useCallback(async (orderId: string) => {
    try {
      // Pass provider tag so the API client calls the right edge function
      const provider = order?._provider
      const data = await nokosApi.checkOrder(orderId, provider)
      setOrder(data)
      return data
    } catch (err: any) {
      console.warn('[useNokosOrder] checkOrder edge function failed:', err?.error || err?.message || err)
      
      // FALLBACK: poll DB directly if edge function is down
      try {
        const { supabase } = await import('@/lib/supabase')
        
        // Try nokosapi_orders first if we know the provider
        if (order?._provider === 'nokosapi') {
          const { data: dbOrder } = await supabase
            .from('nokosapi_orders')
            .select('*')
            .eq('id', orderId)
            .single()
          if (dbOrder) {
            setOrder({ ...dbOrder, _provider: 'nokosapi' } as any)
            return dbOrder
          }
        } else {
          const { data: dbOrder } = await supabase
            .from('nokos_orders')
            .select('*')
            .eq('id', orderId)
            .single()
          if (dbOrder) {
            setOrder(dbOrder as any)
            return dbOrder
          }
        }
      } catch (dbErr) {
        console.warn('[useNokosOrder] DB fallback also failed:', dbErr)
      }
      
      // Don't clear the order state on polling errors — keep showing last known state
      return null
    }
  }, [order?._provider])

  const cancelOrder = useCallback(async (orderId: string) => {
    try {
      setLoading(true)
      const provider = order?._provider
      const data = await nokosApi.cancelOrder(orderId, provider)
      // Update local order status
      setOrder(prev => prev ? { ...prev, status: 'CANCELED' } : null)
      return data
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to cancel order'
      setError(message)
      throw new Error(message)
    } finally {
      setLoading(false)
    }
  }, [order?._provider])

  // Stop polling function
  const stopPolling = useCallback(() => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current)
      pollIntervalRef.current = null
    }
    setIsPolling(false)
  }, [])

  const startPolling = useCallback((orderId: string) => {
    setIsPolling(true)
    let consecutiveFailures = 0
    const MAX_FAILURES = 6 // After 6 consecutive failures (30s), show error
    
    // Poll immediately
    checkOrder(orderId)
    
    // Then every 5 seconds (first 2 minutes), then every 3 seconds (faster OTP detection)
    pollIntervalRef.current = setInterval(async () => {
      const updatedOrder = await checkOrder(orderId)
      
      if (!updatedOrder) {
        consecutiveFailures++
        if (consecutiveFailures >= MAX_FAILURES) {
          setError('Koneksi terputus. Cek halaman riwayat untuk status terbaru.')
        }
        return
      }
      
      // Reset failure counter on success
      consecutiveFailures = 0
      setError(null)
      
      // Terminal statuses that should trigger refund
      const refundableStatuses = ['BANNED', 'CANCELED', 'TIMEOUT']
      // Statuses where polling should stop completely
      const terminalStatuses = ['FINISHED', ...refundableStatuses]
      
      if (terminalStatuses.includes(updatedOrder.status)) {
        // For refundable statuses, keep polling until refund is confirmed
        if (refundableStatuses.includes(updatedOrder.status) && !updatedOrder.refunded_at) {
          // Keep polling to wait for refund confirmation
          return
        }
        // Stop polling: FINISHED or refund confirmed
        stopPolling()
      }
    }, 4000) // Poll every 4 seconds for faster OTP detection
  }, [checkOrder, stopPolling])

  const reset = useCallback(() => {
    stopPolling()
    setOrder(null)
    setError(null)
    setLoading(false)
  }, [stopPolling])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current)
      }
    }
  }, [])

  return {
    order,
    loading,
    error,
    isPolling,
    createOrder,
    checkOrder,
    cancelOrder,
    startPolling,
    stopPolling,
    reset,
  }
}
