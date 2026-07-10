import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { toast } from 'sonner'

export interface Order {
  id: string
  user_id: string | null
  product_id: string
  voucher_code: string | null
  customer_name: string | null
  price: number
  status: string
  notes: string | null
  created_at: string
  updated_at: string
}

export interface OrderWithDetails extends Order {
  product_name?: string
  user_email?: string
}

export function useOrders() {
  const [orders, setOrders] = useState<OrderWithDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Fetch all orders with product and user details
  const fetchOrders = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          products (name),
          profiles (email)
        `)
        .order('created_at', { ascending: false })

      if (error) throw error
      
      // Transform data to include product_name and user_email
      const ordersWithDetails = (data || []).map((order: any) => ({
        ...order,
        product_name: order.products?.name || 'Unknown Product',
        user_email: order.profiles?.email || order.customer_name || 'Unknown',
      }))
      
      setOrders(ordersWithDetails)
      setError(null)
    } catch (err: any) {
      setError(err.message)
      toast.error('Failed to fetch orders')
    } finally {
      setLoading(false)
    }
  }

  // Update order status
  const updateOrderStatus = async (id: string, status: string) => {
    try {
      const { data, error } = await supabase
        .from('orders')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      toast.success(`Order status updated to ${status}`)
      await fetchOrders()
      return { data, error: null }
    } catch (err: any) {
      toast.error('Failed to update order status')
      return { data: null, error: err.message }
    }
  }

  // Get order statistics
  const getOrderStats = () => {
    const total = orders.length
    const pending = orders.filter(o => o.status === 'pending').length
    const processing = orders.filter(o => o.status === 'processing').length
    const completed = orders.filter(o => o.status === 'completed').length
    const paid = orders.filter(o => o.status === 'paid').length
    const totalRevenue = orders
      .filter(o => o.status === 'paid' || o.status === 'completed')
      .reduce((sum, o) => sum + o.price, 0)

    return {
      total,
      pending,
      processing,
      completed,
      paid,
      totalRevenue,
    }
  }

  // Initial fetch - orders use targeted realtime in specific pages (InvoicePage, DashboardOrders)
  // No need for a broad subscription here that listens to ALL orders
  useEffect(() => {
    fetchOrders()
  }, [])

  return {
    orders,
    loading,
    error,
    fetchOrders,
    updateOrderStatus,
    getOrderStats,
  }
}
