import { useState, useEffect, useCallback, useRef } from 'react'
import { ShoppingBag, X } from 'lucide-react'
import { cn } from '@/shared/utils'

interface PurchaseNotification {
  id: number
  productName: string
  location: string
  timeAgo: string
}

const productNames = [
  'Netflix Premium',
  'Spotify Premium',
  'Canva Pro',
  'YouTube Premium',
  'Disney+ Hotstar',
  'HBO Max',
  'Apple Music',
  'Microsoft 365',
  'Adobe Creative Cloud',
  'CapCut Pro',
]

const locations = [
  'Jakarta',
  'Surabaya',
  'Bandung',
  'Medan',
  'Semarang',
  'Makassar',
  'Palembang',
  'Tangerang',
  'Depok',
  'Bekasi',
]

const timeAgos = [
  'baru saja',
  '1 menit lalu',
  '2 menit lalu',
  '3 menit lalu',
  '5 menit lalu',
]

function generateNotification(): PurchaseNotification {
  return {
    id: Date.now(),
    productName: productNames[Math.floor(Math.random() * productNames.length)],
    location: locations[Math.floor(Math.random() * locations.length)],
    timeAgo: timeAgos[Math.floor(Math.random() * timeAgos.length)],
  }
}

export function LivePurchasePopup() {
  const [notification, setNotification] = useState<PurchaseNotification | null>(null)
  const [isVisible, setIsVisible] = useState(false)
  const [isDismissed, setIsDismissed] = useState(false)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const hideNotification = useCallback(() => {
    setIsVisible(false)
  }, [])

  const showNotification = useCallback(() => {
    if (isDismissed) return
    
    const newNotification = generateNotification()
    setNotification(newNotification)
    setIsVisible(true)

    // Auto hide after 5 seconds
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current)
    }
    hideTimeoutRef.current = setTimeout(hideNotification, 5000)
  }, [isDismissed, hideNotification])

  useEffect(() => {
    if (isDismissed) return

    const scheduleNext = () => {
      if (isDismissed) return
      
      const randomDelay = Math.random() * 30000 + 30000 // 30-60 seconds
      timeoutRef.current = setTimeout(() => {
        showNotification()
        scheduleNext()
      }, randomDelay)
    }

    // Show first notification after 10 seconds
    timeoutRef.current = setTimeout(() => {
      showNotification()
      scheduleNext()
    }, 10000)

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current)
      }
    }
  }, [showNotification, isDismissed])

  const handleDismiss = () => {
    setIsVisible(false)
    setIsDismissed(true)
  }

  if (!notification || !isVisible) return null

  return (
    <div
      className={cn(
        'fixed bottom-4 left-4 z-50 max-w-sm',
        'transform transition-all duration-300 ease-out',
        isVisible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
      )}
    >
      <div className="bg-card border border-border rounded-xl shadow-lg p-4 flex items-start gap-3">
        <div className="flex-shrink-0 w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-600 rounded-full flex items-center justify-center">
          <ShoppingBag className="w-5 h-5 text-white" />
        </div>
        
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground">
            🔥 Seseorang dari <span className="text-primary">{notification.location}</span>
          </p>
          <p className="text-sm text-muted-foreground mt-0.5">
            baru saja membeli <span className="font-medium text-foreground">{notification.productName}</span>
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {notification.timeAgo}
          </p>
        </div>

        <button
          onClick={handleDismiss}
          className="flex-shrink-0 p-1 rounded-full hover:bg-muted transition-colors"
          aria-label="Tutup"
        >
          <X className="w-4 h-4 text-muted-foreground" />
        </button>
      </div>
    </div>
  )
}

export default LivePurchasePopup
