import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { toast } from 'sonner'

export interface Warranty {
  id: string
  order_id: string
  user_id: string
  product_id: string
  customer_name: string
  whatsapp_number: string
  purchase_date: string
  duration_days: number
  warranty_expiry_date: string
  warranty_claims_count: number
  max_warranty_claims: number
  account_changes_count: number
  max_account_changes: number
  status: 'active' | 'expired' | 'claimed'
  claim_history: Array<{
    claimed_at: string
    reason: string
    claim_number: number
  }>
  account_change_history: Array<{
    changed_at: string
    new_account: string
    change_number: number
  }>
  notes: string | null
  product_name?: string
  days_remaining: number
}

export interface WarrantyStats {
  active: number
  expired: number
  claimed: number
  total_claims: number
  total_account_changes: number
  total: number
}

export function useWarranties(userId?: string, isAdmin = false) {
  const [warranties, setWarranties] = useState<Warranty[]>([])
  const [stats, setStats] = useState<WarrantyStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false)
  
  const channelRef = useRef<any>(null)
  const reconnectTimeoutRef = useRef<any>(null)
  const reconnectAttemptsRef = useRef(0)
  const MAX_RECONNECT_ATTEMPTS = 5

  // Fetch warranties
  const fetchWarranties = useCallback(async (search?: string, status?: string) => {
    setIsLoading(true)
    try {
      let mappedData: Warranty[] = []

      // Admin mode: try RPC first, fallback to direct query
      if (isAdmin) {
        try {
          const { data: warrantiesData, error: warrantiesError } = await supabase
            .rpc('get_all_warranties', {
              p_status: status || null,
              p_search: search || null,
              p_limit: 100,
              p_offset: 0
            })

          if (!warrantiesError && warrantiesData) {
            mappedData = (warrantiesData || []).map((w: any) => ({
              ...w,
              days_remaining: Math.max(0, Math.ceil(
                (new Date(w.warranty_expiry_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
              ))
            }))
          } else {
            throw warrantiesError || new Error('RPC failed')
          }
        } catch (rpcError: any) {
          // Fallback: query warranties table directly
          try {
            let query = supabase
              .from('warranties')
              .select('*')
              .order('created_at', { ascending: false })
              .limit(100)

            if (status) {
              query = query.eq('status', status)
            }

            if (search) {
              query = query.or(`customer_name.ilike.%${search}%,whatsapp_number.ilike.%${search}%`)
            }

            const { data: warrantiesData, error: warrantiesError } = await query

            if (warrantiesError) {
              toast.error('Gagal memuat data garansi: ' + warrantiesError.message)
              setWarranties([])
              return
            }

            // Fetch product names separately
            let productMap = new Map()
            if (warrantiesData && warrantiesData.length > 0) {
              const productIds = [...new Set(warrantiesData.map(w => w.product_id).filter(Boolean))]
              if (productIds.length > 0) {
                try {
                  const { data: products } = await supabase
                    .from('products')
                    .select('id, name')
                    .in('id', productIds.slice(0, 100))
                  if (products) {
                    productMap = new Map(products.map(p => [p.id, p.name]))
                  }
                } catch (e) {
                  // Silently handle error
                }
              }
            }

            mappedData = (warrantiesData || []).map((w: any) => ({
              ...w,
              product_name: productMap.get(w.product_id) || null,
              days_remaining: Math.max(0, Math.ceil(
                (new Date(w.warranty_expiry_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
              ))
            }))
          } catch (fallbackError: any) {
            toast.error('Gagal memuat data garansi')
            setWarranties([])
            return
          }
        }
      } else {
        // User mode: fetch own warranties
        let query = supabase
          .from('warranties')
          .select('*')
          .order('created_at', { ascending: false })

        if (userId) {
          query = query.eq('user_id', userId)
        }

        if (status) {
          query = query.eq('status', status)
        }

        if (search) {
          query = query.or(`customer_name.ilike.%${search}%,whatsapp_number.ilike.%${search}%`)
        }

        const { data: warrantiesData, error: warrantiesError } = await query.limit(100)

        if (warrantiesError) {
          toast.error('Gagal memuat data garansi')
          setWarranties([])
          return
        }

        // Try to enrich with product names separately
        let enrichedData = warrantiesData || []
        if (enrichedData.length > 0) {
          const productIds = [...new Set(enrichedData.map(w => w.product_id).filter(Boolean))]
          
          if (productIds.length > 0) {
            try {
              const { data: products } = await supabase
                .from('products')
                .select('id, name')
                .in('id', productIds.slice(0, 100))
              
              if (products) {
                const productMap = new Map(products.map(p => [p.id, p]))
                enrichedData = enrichedData.map(w => ({
                  ...w,
                  product_name: productMap.get(w.product_id)?.name
                }))
              }
            } catch (productErr) {
              // Silently handle error
            }
          }
        }

        mappedData = enrichedData.map((w: any) => ({
          ...w,
          days_remaining: Math.max(0, Math.ceil(
            (new Date(w.warranty_expiry_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
          ))
        }))
      }

      setWarranties(mappedData)
    } catch (error) {
      toast.error('Gagal memuat data garansi')
      setWarranties([])
    } finally {
      setIsLoading(false)
    }
  }, [userId, isAdmin])

  // Calculate stats from warranties data
  const calculateStats = useCallback((warrantyData: Warranty[]) => {
    if (!warrantyData || warrantyData.length === 0) return null
    
    return {
      active: warrantyData.filter(w => w.status === 'active').length,
      expired: warrantyData.filter(w => w.status === 'expired').length,
      claimed: warrantyData.filter(w => w.status === 'claimed').length,
      total_claims: warrantyData.reduce((sum, w) => sum + (w.warranty_claims_count || 0), 0),
      total_account_changes: warrantyData.reduce((sum, w) => sum + (w.account_changes_count || 0), 0),
      total: warrantyData.length,
    }
  }, [])

  // Fetch stats (admin only) - uses calculateStats from loaded warranties
  const fetchStats = useCallback(async () => {
    if (!isAdmin) return
    
    // Calculate from existing warranties data instead of separate query
    const stats = calculateStats(warranties)
    if (stats) {
      setStats(stats)
    }
  }, [isAdmin, warranties, calculateStats])

  // Setup polling instead of realtime (warranties removed from publication)
  const setupRealtimeSubscription = useCallback(() => {
    // No-op: realtime disabled for warranties table to reduce DB load
    // Polling is handled in the Initialize effect below
  }, [])

  // Reconnection logic (no longer needed but kept for interface compatibility)
  const handleReconnect = useCallback(() => {
    // No-op
  }, [])

  // Handle realtime changes
  const handleRealtimeChange = (payload: any) => {
    const { eventType, new: newRecord, old: oldRecord } = payload

    switch (eventType) {
      case 'INSERT':
        if (newRecord) {
          // Check if this warranty belongs to current user (for non-admin)
          if (!isAdmin && newRecord.user_id !== userId) return
          
          toast.success('Garansi baru dibuat!', {
            description: `Untuk ${newRecord.customer_name}`,
          })
          fetchWarranties()
          fetchStats()
        }
        break

      case 'UPDATE':
        if (newRecord) {
          setWarranties(prev => prev.map(w => 
            w.id === newRecord.id 
              ? { 
                  ...w, 
                  ...newRecord,
                  days_remaining: Math.max(0, Math.ceil(
                    (new Date(newRecord.warranty_expiry_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
                  ))
                } 
              : w
          ))
          fetchStats()
        }
        break

      case 'DELETE':
        if (oldRecord) {
          setWarranties(prev => prev.filter(w => w.id !== oldRecord.id))
          fetchStats()
        }
        break
    }
  }

  // Claim warranty
  const claimWarranty = useCallback(async (warrantyId: string, reason: string) => {
    try {
      const { data, error } = await supabase
        .rpc('claim_warranty', {
          p_warranty_id: warrantyId,
          p_reason: reason
        })

      if (error) throw error

      if (data.success) {
        toast.success('Garansi berhasil diklaim!', {
          description: `Sisa klaim: ${data.remaining_claims}x`,
        })
        fetchWarranties()
        return true
      } else {
        toast.error(data.error || 'Gagal mengklaim garansi')
        return false
      }
    } catch (error) {
      toast.error('Gagal mengklaim garansi')
      return false
    }
  }, [fetchWarranties])

  // Change account
  const changeAccount = useCallback(async (warrantyId: string, newAccount: string) => {
    try {
      const { data, error } = await supabase
        .rpc('change_warranty_account', {
          p_warranty_id: warrantyId,
          p_new_account: newAccount
        })

      if (error) throw error

      if (data.success) {
        toast.success('Akun berhasil diganti!', {
          description: `Sisa ganti akun: ${data.remaining_changes}x`,
        })
        fetchWarranties()
        return true
      } else {
        toast.error(data.error || 'Gagal mengganti akun')
        return false
      }
    } catch (error) {
      toast.error('Gagal mengganti akun')
      return false
    }
  }, [fetchWarranties])

  // Update notes
  const updateNotes = useCallback(async (warrantyId: string, notes: string) => {
    try {
      const { error } = await supabase
        .from('warranties')
        .update({ notes, updated_at: new Date().toISOString() })
        .eq('id', warrantyId)

      if (error) throw error

      setWarranties(prev => prev.map(w => 
        w.id === warrantyId ? { ...w, notes } : w
      ))
      
      toast.success('Catatan diperbarui')
      return true
    } catch (error) {
      toast.error('Gagal memperbarui catatan')
      return false
    }
  }, [])

  // Memoized: Calculate days_remaining and auto-expire warranties
  const warrantiesWithCalculatedData = useMemo(() => {
    const now = Date.now()
    return warranties.map(w => {
      const expiryTime = new Date(w.warranty_expiry_date).getTime()
      const daysRemaining = Math.max(0, Math.ceil((expiryTime - now) / (1000 * 60 * 60 * 24)))
      const newStatus = daysRemaining === 0 && w.status === 'active' ? 'expired' : w.status
      return { 
        ...w, 
        days_remaining: daysRemaining, 
        status: newStatus 
      }
    })
  }, [warranties])

  // Auto-calculate stats when warranties change
  useEffect(() => {
    if (isAdmin && warrantiesWithCalculatedData.length > 0) {
      const stats = calculateStats(warrantiesWithCalculatedData)
      if (stats) setStats(stats)
    }
  }, [warrantiesWithCalculatedData, isAdmin, calculateStats])

  // Initialize
  useEffect(() => {
    fetchWarranties()
    setupRealtimeSubscription()

    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps
      const channel = channelRef.current;
      // eslint-disable-next-line react-hooks/exhaustive-deps
      const timeout = reconnectTimeoutRef.current;
      if (channel) {
        supabase.removeChannel(channel)
      }
      if (timeout) {
        clearTimeout(timeout)
      }
    }
  }, [fetchWarranties, setupRealtimeSubscription])

  return {
    warranties: warrantiesWithCalculatedData,
    stats,
    isLoading,
    isRealtimeConnected,
    fetchWarranties,
    claimWarranty,
    changeAccount,
    updateNotes,
  }
}
