import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '@/lib/supabase'

export interface AppNotification {
  id: string
  type: string
  title: string
  body: string
  link: string | null
  metadata: Record<string, any> | null
  is_read: boolean
  created_at: string
}

export function useNotifications(userId: string | undefined) {
  const [items, setItems] = useState<AppNotification[]>([])
  const [unread, setUnread] = useState(0)
  const [isLoading, setLoading] = useState(true)
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false)

  const channelRef = useRef<any>(null)
  const reconnectTimeoutRef = useRef<any>(null)
  const reconnectAttemptsRef = useRef(0)
  // Stable ref to userId so callbacks don't need it in their dep array
  const userIdRef = useRef(userId)
  useEffect(() => { userIdRef.current = userId }, [userId])

  const MAX_RECONNECT_ATTEMPTS = 5

  const fetch = useCallback(async () => {
    if (!userId) return

    const { data } = await supabase
      .from('notifications')
      .select('id, type, title, body, link, metadata, is_read, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(30)

    const list = (data ?? []) as AppNotification[]
    setItems(list)
    setUnread(list.filter(n => !n.is_read).length)
    setLoading(false)
  }, [userId])

  useEffect(() => { fetch() }, [fetch])

  // ── Stable reconnect logic (no circular deps) ────────────────────────────
  // handleReconnect must not reference setupRealtimeSubscription directly to
  // avoid unstable useCallback chains. Use a ref-based approach instead.
  const setupRef = useRef<(() => void) | null>(null)

  const handleReconnect = useCallback(() => {
    if (reconnectAttemptsRef.current >= MAX_RECONNECT_ATTEMPTS) {
      // After 5 failed attempts, give up silently.
      // Showing a toast here was noisy — the reconnection is automatic.
      return
    }
    reconnectAttemptsRef.current++
    const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 30_000)
    reconnectTimeoutRef.current = setTimeout(() => {
      setupRef.current?.()
    }, delay)
  }, []) // stable — no deps needed, reads everything from refs

  const setupRealtimeSubscription = useCallback(() => {
    const uid = userIdRef.current
    if (!uid) return

    // Always clean up the old channel BEFORE creating a new one.
    // Previously, a random suffix was appended to the channel name on each
    // call, which meant Supabase could not reuse/close the prior channel —
    // every reconnect leaked a new WebSocket channel. Fixed: stable name.
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current)
      channelRef.current = null
    }

    const channel = supabase
      // Stable, deterministic channel name — no random suffix.
      // Supabase deduplicates channels by name, so this is safe to re-subscribe.
      .channel(`notifications-${uid}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${uid}`,
        },
        async (payload) => {
          const n = payload.new as AppNotification
          setItems(prev => [n, ...prev])
          setUnread(c => c + 1)

          // Browser notification (only when permission granted)
          if (Notification?.permission === 'granted') {
            new Notification(n.title, {
              body: n.body,
              icon: '/icons/icon-192x192.png',
              badge: '/icons/icon-72x72.png',
              tag: n.id,
              data: { url: n.link || '/', notificationId: n.id },
            })
          }

          // Push notification to all devices (fire-and-forget)
          try {
            await supabase.functions.invoke('send-push-notification', {
              body: {
                userId: uid,
                notification: {
                  title: n.title,
                  body: n.body,
                  url: n.link || '/',
                  type: n.type,
                  tag: n.id,
                  requireInteraction: n.type === 'order' || n.type === 'payment',
                  data: { notificationId: n.id, ...n.metadata },
                },
              },
            })
          } catch {
            // Silent fail — push is an optional enhancement
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${uid}`,
        },
        (payload) => {
          const n = payload.new as AppNotification
          setItems(prev => prev.map(x => x.id === n.id ? { ...x, ...n } : x))
        }
      )
      .subscribe((status) => {
        setIsRealtimeConnected(status === 'SUBSCRIBED')
        if (status === 'SUBSCRIBED') {
          reconnectAttemptsRef.current = 0
        } else if (status === 'CHANNEL_ERROR') {
          handleReconnect()
        }
      })

    channelRef.current = channel
  }, [handleReconnect]) // handleReconnect is stable (empty dep array)

  // Wire setupRef so handleReconnect can call it without a circular dep
  useEffect(() => { setupRef.current = setupRealtimeSubscription }, [setupRealtimeSubscription])

  // Mount realtime subscription on userId change
  useEffect(() => {
    if (!userId) return

    setupRealtimeSubscription()

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
    }
  }, [userId, setupRealtimeSubscription])

  const markRead = async (id: string) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id)
    setItems(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n))
    setUnread(c => Math.max(0, c - 1))
  }

  const markAllRead = async () => {
    if (!userId) return
    await supabase.from('notifications')
      .update({ is_read: true }).eq('user_id', userId).eq('is_read', false)
    setItems(prev => prev.map(n => ({ ...n, is_read: true })))
    setUnread(0)
  }

  return { items, unread, isLoading, isRealtimeConnected, markRead, markAllRead, refetch: fetch }
}
