import { useState, useEffect } from 'react'
import { Gift, X, Sparkles } from 'lucide-react'
import { cn } from '@/shared/utils'
import { useAuth } from '@/features/auth'

interface NewUserBannerProps {
  className?: string
  voucherCode?: string
}

export function NewUserBanner({ 
  className,
  voucherCode = 'NEWUSER10'
}: NewUserBannerProps) {
  const { user } = useAuth()
  const [isVisible, setIsVisible] = useState(false)
  const [isDismissed, setIsDismissed] = useState(false)

  useEffect(() => {
    // Check if banner was dismissed before
    const dismissed = localStorage.getItem('newUserBannerDismissed')
    if (dismissed) {
      setIsDismissed(true)
      return
    }

    // Show banner for new users (registered within last 7 days) or non-logged in users
    if (!user) {
      setIsVisible(true)
      return
    }

    // Check if user is new (created within 7 days)
    const userCreatedAt = new Date(user.created_at || Date.now())
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    
    if (userCreatedAt > sevenDaysAgo) {
      setIsVisible(true)
    }
  }, [user])

  const handleDismiss = () => {
    setIsVisible(false)
    setIsDismissed(true)
    localStorage.setItem('newUserBannerDismissed', 'true')
  }

  const handleCopyCode = () => {
    navigator.clipboard.writeText(voucherCode)
  }

  if (!isVisible || isDismissed) return null

  return (
    <div className={cn(
      'relative bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 py-3 px-4',
      className
    )}>
      <div className="container mx-auto flex items-center justify-center gap-3 text-white">
        <Gift className="w-5 h-5 flex-shrink-0" />
        
        <div className="flex items-center gap-2 text-sm">
          <Sparkles className="w-4 h-4 hidden sm:block" />
          <span className="font-medium">
            🎁 Diskon khusus pengguna baru!
          </span>
          <button
            onClick={handleCopyCode}
            className="bg-white/20 hover:bg-white/30 px-2 py-0.5 rounded font-mono font-bold transition-colors"
          >
            {voucherCode}
          </button>
          <span className="hidden sm:inline text-white/80">
            - Hemat 10% untuk pembelian pertama
          </span>
        </div>

        <button
          onClick={handleDismiss}
          className="absolute right-4 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-white/20 transition-colors"
          aria-label="Tutup"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}

export default NewUserBanner
