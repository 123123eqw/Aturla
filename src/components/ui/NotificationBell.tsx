import { useState, useRef, useEffect } from 'react'
import { Bell, X, CheckCheck, ExternalLink } from 'lucide-react'
import { useNotifications } from '@/hooks/useNotifications'
import { useNavigate } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { id as localeID } from 'date-fns/locale'

const TYPE_CONFIG: Record<string, { emoji: string; bg: string }> = {
  ORDER_CREATED:          { emoji: '🛒', bg: 'bg-blue-100 dark:bg-blue-900/30' },
  ORDER_CONFIRMED:        { emoji: '✅', bg: 'bg-green-100 dark:bg-green-900/30' },
  ORDER_COMPLETED:        { emoji: '🎉', bg: 'bg-emerald-100 dark:bg-emerald-900/30' },
  ORDER_CANCELED:         { emoji: '❌', bg: 'bg-red-100 dark:bg-red-900/30' },
  PAYMENT_CONFIRMED:      { emoji: '💰', bg: 'bg-yellow-100 dark:bg-yellow-900/30' },
  PRODUCT_DELIVERED:      { emoji: '📦', bg: 'bg-purple-100 dark:bg-purple-900/30' },
  ADMIN_NEW_ORDER:        { emoji: '🔔', bg: 'bg-amber-100 dark:bg-amber-900/30' },
  ADMIN_PAYMENT_RECEIVED: { emoji: '💵', bg: 'bg-green-100 dark:bg-green-900/30' },
  ADMIN_PRODUCT_SENT:     { emoji: '📤', bg: 'bg-blue-100 dark:bg-blue-900/30' },
  ADMIN_NEW_USER:         { emoji: '👤', bg: 'bg-indigo-100 dark:bg-indigo-900/30' },
  WALLET_TOPUP:           { emoji: '💳', bg: 'bg-teal-100 dark:bg-teal-900/30' },
  refund:                 { emoji: '💰', bg: 'bg-orange-100 dark:bg-orange-900/30' },
  admin_alert:            { emoji: '🔄', bg: 'bg-rose-100 dark:bg-rose-900/30' },
  order:                  { emoji: '🔑', bg: 'bg-violet-100 dark:bg-violet-900/30' },
}

interface Props { userId: string | undefined }

export function NotificationBell({ userId }: Props) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const { items, unread, isLoading, isRealtimeConnected, markRead, markAllRead } = useNotifications(userId)

  // Close on outside click
  useEffect(() => {
    const fn = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', fn)
    return () => document.removeEventListener('mousedown', fn)
  }, [])

  const handleClick = async (n: any) => {
    if (!n.is_read) await markRead(n.id)
    if (n.link) navigate(n.link)
    setOpen(false)
  }

  const cfg = (type: string) =>
    TYPE_CONFIG[type] ?? { emoji: '🔔', bg: 'bg-gray-100 dark:bg-gray-700' }

  return (
    <div ref={ref} className="relative">

      {/* Bell button -- always visible in both modes */}
      <button
        onClick={() => setOpen(v => !v)}
        className="relative p-2 rounded-full
          text-gray-600 dark:text-gray-300
          hover:bg-gray-100 dark:hover:bg-gray-700
          transition-colors focus:outline-none focus-visible:ring-2
          focus-visible:ring-primary"
        aria-label={`Notifikasi${unread > 0 ? `, ${unread} belum dibaca` : ''}`}
        title={isRealtimeConnected ? 'Realtime connected' : 'Realtime disconnected'}
      >
        <Bell className="h-5 w-5 text-gray-600 dark:text-gray-300" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5
            min-w-[18px] h-[18px] px-1
            flex items-center justify-center
            bg-red-500 text-white text-[10px] font-bold
            rounded-full pointer-events-none">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
        {/* Realtime indicator */}
        <span 
          className={`absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-gray-800 transition-colors ${
            isRealtimeConnected ? 'bg-emerald-500' : 'bg-red-500'
          }`}
        />
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute -right-2 sm:right-0 top-full mt-2
          w-[calc(100vw-2rem)] sm:w-96 max-w-96 max-h-[520px]
          bg-white dark:bg-gray-800
          border border-gray-200 dark:border-gray-700
          rounded-2xl shadow-2xl z-50 flex flex-col
          animate-in fade-in slide-in-from-top-1 duration-150">

          {/* Header */}
          <div className="flex items-center justify-between
            px-4 py-3 border-b border-gray-100 dark:border-gray-700
            shrink-0">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-gray-700 dark:text-gray-200" />
              <span className="font-semibold text-sm
                text-gray-900 dark:text-white">
                Notifikasi
              </span>
              {unread > 0 && (
                <span className="px-1.5 py-0.5 text-[11px] font-semibold
                  bg-red-100 text-red-600
                  dark:bg-red-900/30 dark:text-red-400 rounded-full">
                  {unread} baru
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {unread > 0 && (
                <button onClick={markAllRead}
                  className="flex items-center gap-1 px-2 py-1 rounded-md
                    text-xs text-blue-600 dark:text-blue-400
                    hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors">
                  <CheckCheck className="h-3.5 w-3.5
                    text-blue-600 dark:text-blue-400" />
                  Baca semua
                </button>
              )}
              <button onClick={() => setOpen(false)}
                className="p-1 rounded-md
                  text-gray-500 dark:text-gray-400
                  hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                <X className="h-4 w-4 text-gray-500 dark:text-gray-400" />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="overflow-y-auto flex-1">
            {isLoading ? (
              <div className="p-4 space-y-3">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="flex gap-3 animate-pulse">
                    <div className="w-9 h-9 rounded-full bg-gray-200
                      dark:bg-gray-700 shrink-0" />
                    <div className="flex-1 space-y-2 pt-1">
                      <div className="h-3 bg-gray-200 dark:bg-gray-700
                        rounded w-3/4" />
                      <div className="h-3 bg-gray-200 dark:bg-gray-700
                        rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="py-14 text-center">
                <Bell className="h-10 w-10 mx-auto mb-3
                  text-gray-300 dark:text-gray-600" />
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Belum ada notifikasi
                </p>
              </div>
            ) : items.map(n => (
              <button key={n.id} onClick={() => handleClick(n)}
                className={`
                  w-full text-left flex gap-3 px-4 py-3
                  hover:bg-gray-50 dark:hover:bg-gray-700/40
                  border-b border-gray-50 dark:border-gray-700/50
                  transition-colors
                  ${!n.is_read
                    ? 'bg-blue-50/40 dark:bg-blue-900/10'
                    : ''}
                `}>
                <div className={`w-9 h-9 rounded-full flex items-center
                  justify-center text-base shrink-0 ${cfg(n.type).bg}`}>
                  {cfg(n.type).emoji}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-1">
                    <p className={`text-sm leading-snug
                      text-gray-900 dark:text-white
                      ${!n.is_read ? 'font-semibold' : 'font-medium'}`}>
                      {n.title}
                    </p>
                    {!n.is_read && (
                      <span className="w-2 h-2 bg-blue-500 rounded-full
                        shrink-0 mt-1.5" />
                    )}
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400
                    mt-0.5 line-clamp-2 leading-relaxed">
                    {n.body}
                  </p>
                  <p className="text-[11px] text-gray-400
                    dark:text-gray-500 mt-1">
                    {formatDistanceToNow(new Date(n.created_at), {
                      addSuffix: true, locale: localeID,
                    })}
                  </p>
                </div>
                {n.link && (
                  <ExternalLink className="h-3 w-3 shrink-0 mt-1
                    text-gray-400 dark:text-gray-500" />
                )}
              </button>
            ))}
          </div>

          {/* Footer */}
          {items.length > 0 && (
            <div className="px-4 py-2.5 border-t
              border-gray-100 dark:border-gray-700 shrink-0">
              <button
                onClick={() => { navigate('/dashboard/notifications'); setOpen(false) }}
                className="w-full text-xs text-center
                  text-blue-600 dark:text-blue-400
                  hover:underline">
                Lihat semua →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
