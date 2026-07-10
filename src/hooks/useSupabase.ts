import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import type { 
  Order, 
  Voucher, 
  Wallet,
  WalletTransaction,
  Category,
  Setting,
  AdminStats,
} from '@/lib/supabase'
import type { 
  ProductVariant,
  ProductWithVariants 
} from '@/services/product.service'

// ============================================
// PRODUCTS HOOK (DEPRECATED)
// ============================================
// WARNING: This hook fetches ALL products without pagination.
// Use useProductList() or useInfiniteProducts() from '@/hooks/useProductQuery' instead.
// Kept for backward compatibility with admin pages.
// ============================================
export function useProducts() {
  const [products, setProducts] = useState<ProductWithVariants[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('products')
        .select(`
          *,
          product_variants (*)
        `)
        .order('created_at', { ascending: false })

      if (error) throw error
      setProducts(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch products')
    } finally {
      setLoading(false)
    }
  }, [])

  // Fetch single product with variants for realtime updates
  const fetchSingleProduct = useCallback(async (productId: string): Promise<ProductWithVariants | null> => {
    const { data } = await supabase
      .from('products')
      .select(`*, product_variants (*)`)
      .eq('id', productId)
      .single()
    return data
  }, [])

  useEffect(() => {
    fetchProducts()
  }, [fetchProducts])

  return { products, loading, error, refetch: fetchProducts }
}

// ============================================
// PRODUCT VARIANTS HOOK
// ============================================
export function useProductVariants(productId: string | undefined) {
  const [variants, setVariants] = useState<ProductVariant[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchVariants = useCallback(async () => {
    if (!productId) {
      setVariants([])
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('product_variants')
        .select('*')
        .eq('product_id', productId)
        .eq('is_active', true)
        .order('price', { ascending: true })

      if (error) throw error
      setVariants(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch variants')
    } finally {
      setLoading(false)
    }
  }, [productId])

  useEffect(() => {
    fetchVariants()
  }, [productId, fetchVariants])

  return { variants, loading, error, refetch: fetchVariants }
}

// ============================================
// CATEGORIES HOOK
// ============================================
export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchCategories = useCallback(async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })

      if (error) throw error
      setCategories(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch categories')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchCategories()
  }, [fetchCategories])

  return { categories, loading, error, refetch: fetchCategories }
}

// ============================================
// ORDERS HOOK (with user-specific realtime updates)
// ============================================
export function useOrders(userId?: string) {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true)
      let query = supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false })

      if (userId) {
        query = query.eq('user_id', userId)
      }

      const { data, error } = await query

      if (error) throw error
      setOrders(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch orders')
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    fetchOrders()

    if (!userId) return

    // Use single realtime channel with filter (orders table is in publication)
    // Only subscribe for logged-in users viewing their own orders
    const channel = supabase
      .channel(`orders-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', filter: `user_id=eq.${userId}` },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setOrders(prev => [payload.new as Order, ...prev])
          } else if (payload.eventType === 'UPDATE') {
            setOrders(prev => prev.map(o => o.id === (payload.new as Order).id ? payload.new as Order : o))
          } else if (payload.eventType === 'DELETE') {
            setOrders(prev => prev.filter(o => o.id !== payload.old.id))
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchOrders, userId])

  return { orders, loading, error, refetch: fetchOrders }
}

// ============================================
// VOUCHERS HOOK
// ============================================
export function useVouchers() {
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchVouchers = useCallback(async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('vouchers')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false })

      if (error) throw error
      setVouchers(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch vouchers')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchVouchers()
  }, [fetchVouchers])

  return { vouchers, loading, error, refetch: fetchVouchers }
}

// ============================================
// VALIDATE VOUCHER
// ============================================
export async function validateVoucher(code: string, subtotal: number): Promise<{
  valid: boolean
  voucher?: Voucher
  discount?: number
  error?: string
}> {
  try {
    const { data, error } = await supabase
      .from('vouchers')
      .select('*')
      .eq('code', code.toUpperCase())
      .eq('is_active', true)
      .single()

    if (error || !data) {
      return { valid: false, error: 'Kode voucher tidak valid' }
    }

    const voucher = data as Voucher

    // Check if voucher is still valid
    if (voucher.valid_until && new Date(voucher.valid_until) < new Date()) {
      return { valid: false, error: 'Voucher sudah kadaluarsa' }
    }

    // Check usage limit
    if (voucher.max_usage > 0 && voucher.used_count >= voucher.max_usage) {
      return { valid: false, error: 'Voucher sudah habis digunakan' }
    }

    // Check minimum purchase
    if (subtotal < voucher.min_purchase) {
      return { valid: false, error: `Minimum pembelian Rp ${voucher.min_purchase.toLocaleString('id-ID')}` }
    }

    // Calculate discount
    let discount = voucher.discount_type === 'percent'
      ? Math.round(subtotal * voucher.discount_value / 100)
      : voucher.discount_value

    // Apply max discount if set
    if (voucher.max_discount && discount > voucher.max_discount) {
      discount = voucher.max_discount
    }

    return { valid: true, voucher: data as Voucher, discount }
  } catch {
    return { valid: false, error: 'Gagal memvalidasi voucher' }
  }
}

// ============================================
// WALLET HOOK (with realtime balance updates)
// ============================================
export function useWallet(userId?: string) {
  const [wallet, setWallet] = useState<Wallet | null>(null)
  const [transactions, setTransactions] = useState<WalletTransaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchWallet = useCallback(async () => {
    if (!userId) {
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      
      // Fetch wallet
      const { data: walletData, error: walletError } = await supabase
        .from('wallets')
        .select('*')
        .eq('user_id', userId)
        .single()

      if (walletError && walletError.code !== 'PGRST116') throw walletError
      setWallet(walletData)

      // Fetch transactions
      if (walletData) {
        const { data: txData, error: txError } = await supabase
          .from('wallet_transactions')
          .select('*')
          .eq('wallet_id', walletData.id)
          .order('created_at', { ascending: false })
          .limit(50)

        if (txError) throw txError
        setTransactions(txData || [])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch wallet')
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    fetchWallet()

    if (!userId) return

    // Poll every 5 minutes instead of 30 seconds
    // Wallet balance rarely changes — only on purchase/topup
    const interval = setInterval(() => {
      // Only poll when tab is visible
      if (document.visibilityState === 'visible') {
        fetchWallet()
      }
    }, 5 * 60_000)

    return () => {
      clearInterval(interval)
    }
  }, [fetchWallet, userId])

  return { wallet, transactions, loading, error, refetch: fetchWallet }
}

// ============================================
// SETTINGS HOOK
// ============================================
export function useSettings() {
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchSettings = useCallback(async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('settings')
        .select('key, value')

      if (error) throw error

      const settingsMap: Record<string, string> = {}
      data?.forEach(item => {
        if (item.value) settingsMap[item.key] = item.value
      })
      setSettings(settingsMap)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch settings')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSettings()
  }, [fetchSettings])

  return { settings, loading, error, refetch: fetchSettings }
}

// ============================================
// ADMIN STATS HOOK
// ============================================
export function useAdminStats() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchStats = useCallback(async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('admin_stats')
        .select('*')
        .single()

      if (error) throw error
      setStats(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch stats')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchStats()
  }, [fetchStats])

  return { stats, loading, error, refetch: fetchStats }
}

// ============================================
// REALTIME SUBSCRIPTION HOOK
// ============================================
export function useRealtimeSubscription<T>(
  table: string,
  callback: (payload: { new: T; old: T; eventType: string }) => void
) {
  useEffect(() => {
    const channel = supabase
      .channel(`${table}-realtime`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table },
        (payload) => {
          callback({
            new: payload.new as T,
            old: payload.old as T,
            eventType: payload.eventType,
          })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [table, callback])
}

// ============================================
// CREATE ORDER
// ============================================
export async function createOrder(orderData: {
  customer_name: string
  customer_email: string
  customer_whatsapp: string
  items: Array<{
    product_id: string
    product_name: string
    price: number
    quantity: number
    duration?: string
  }>
  total_amount: number
  discount_amount?: number
  final_amount: number
  payment_method?: string
  voucher_code?: string
  user_id?: string
}): Promise<{ data: Order | null; error: string | null }> {
  try {
    const expiresAt = new Date()
    expiresAt.setHours(expiresAt.getHours() + 24)

    const { data, error } = await supabase
      .from('orders')
      .insert({
        ...orderData,
        status: 'pending',
        payment_method: orderData.payment_method || 'qris',
        expires_at: expiresAt.toISOString(),
      })
      .select()
      .single()

    if (error) throw error
    return { data, error: null }
  } catch (err) {
    return { 
      data: null, 
      error: err instanceof Error ? err.message : 'Failed to create order' 
    }
  }
}

// ============================================
// UPDATE ORDER STATUS
// ============================================
export async function updateOrderStatus(
  orderId: string, 
  status: Order['status'],
  paidAt?: string
): Promise<{ success: boolean; error: string | null }> {
  try {
    const updateData: Partial<Order> = { status }
    if (paidAt) updateData.paid_at = paidAt

    const { error } = await supabase
      .from('orders')
      .update(updateData as Record<string, unknown>)
      .eq('id', orderId)

    if (error) throw error
    return { success: true, error: null }
  } catch (err) {
    return { 
      success: false, 
      error: err instanceof Error ? err.message : 'Failed to update order' 
    }
  }
}
