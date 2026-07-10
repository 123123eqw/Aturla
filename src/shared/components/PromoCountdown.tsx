import { useState, useEffect } from 'react'
import { Clock, Flame } from 'lucide-react'
import { cn } from '@/shared/utils'

interface PromoCountdownProps {
  endTime?: Date
  title?: string
  className?: string
}

export function PromoCountdown({ 
  endTime = new Date(Date.now() + 24 * 60 * 60 * 1000), // Default 24 hours
  title = 'Promo berakhir dalam',
  className 
}: PromoCountdownProps) {
  const [timeLeft, setTimeLeft] = useState({
    hours: 0,
    minutes: 0,
    seconds: 0,
  })
  const [isExpired, setIsExpired] = useState(false)

  useEffect(() => {
    const calculateTimeLeft = () => {
      const difference = endTime.getTime() - Date.now()
      
      if (difference <= 0) {
        setIsExpired(true)
        return
      }

      setTimeLeft({
        hours: Math.floor(difference / (1000 * 60 * 60)),
        minutes: Math.floor((difference / (1000 * 60)) % 60),
        seconds: Math.floor((difference / 1000) % 60),
      })
    }

    calculateTimeLeft()
    const timer = setInterval(calculateTimeLeft, 1000)

    return () => clearInterval(timer)
  }, [endTime])

  if (isExpired) return null

  const formatNumber = (num: number) => num.toString().padStart(2, '0')

  return (
    <div className={cn(
      'bg-gradient-to-r from-orange-500 to-red-500 rounded-xl p-4 text-white',
      className
    )}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 animate-pulse" />
          <span className="font-medium text-sm">{title}</span>
        </div>
        
        <div className="flex items-center gap-1.5">
          <Clock className="w-4 h-4" />
          <div className="flex items-center gap-1 font-mono font-bold text-lg">
            <span className="bg-white/20 rounded px-1.5 py-0.5">
              {formatNumber(timeLeft.hours)}
            </span>
            <span>:</span>
            <span className="bg-white/20 rounded px-1.5 py-0.5">
              {formatNumber(timeLeft.minutes)}
            </span>
            <span>:</span>
            <span className="bg-white/20 rounded px-1.5 py-0.5">
              {formatNumber(timeLeft.seconds)}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

export function PromoCountdownBanner({ className }: { className?: string }) {
  return (
    <div className={cn(
      'bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 py-2 px-4',
      className
    )}>
      <div className="container mx-auto flex items-center justify-center gap-3 text-white text-sm">
        <Flame className="w-4 h-4 animate-pulse" />
        <span className="font-medium">Flash Sale!</span>
        <PromoCountdownInline />
        <span className="hidden sm:inline">- Diskon hingga 50%</span>
      </div>
    </div>
  )
}

export function PromoCountdownInline() {
  const [timeLeft, setTimeLeft] = useState({ h: 0, m: 0, s: 0 })
  
  useEffect(() => {
    // Reset countdown at midnight
    const getEndOfDay = () => {
      const end = new Date()
      end.setHours(23, 59, 59, 999)
      return end
    }

    const calculateTimeLeft = () => {
      const diff = getEndOfDay().getTime() - Date.now()
      if (diff <= 0) return
      
      setTimeLeft({
        h: Math.floor(diff / (1000 * 60 * 60)),
        m: Math.floor((diff / (1000 * 60)) % 60),
        s: Math.floor((diff / 1000) % 60),
      })
    }

    calculateTimeLeft()
    const timer = setInterval(calculateTimeLeft, 1000)
    return () => clearInterval(timer)
  }, [])

  const pad = (n: number) => n.toString().padStart(2, '0')

  return (
    <span className="font-mono font-bold">
      {pad(timeLeft.h)}:{pad(timeLeft.m)}:{pad(timeLeft.s)}
    </span>
  )
}

export default PromoCountdown
