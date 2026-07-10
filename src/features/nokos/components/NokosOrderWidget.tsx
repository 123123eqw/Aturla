import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ChevronDown, Search, Check, Copy, Loader2, RefreshCw, X, XCircle, Smartphone, Wallet, AlertCircle } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Card } from '@/shared/components/ui/card'
import { Badge } from '@/shared/components/ui/badge'
import { useAuth } from '@/features/auth/auth.provider'
import { useWallet } from '@/hooks/useWallet'
import { useNokosServices, useNokosApps, useNokosCountriesForApp } from '../hooks/useNokosOptions'
import { useNokosOrder } from '../hooks/useNokosOrder'
import { getOperatorDisplayName, getServiceIcon } from '../lib/nokos-api'
import type { CountryOption, OperatorNested } from '../types/nokos.types'

type WidgetStep = 'SELECT' | 'CONFIRM' | 'ORDERING' | 'ACTIVE_ORDER' | 'OTP_RECEIVED'

const POPULAR_PRODUCTS = ['whatsapp', 'telegram', 'google', 'instagram', 'tiktok', 'facebook']

const PRODUCT_ICONS: Record<string, string> = {
  whatsapp: '💬',
  telegram: '✈️',
  google: '🔍',
  instagram: '📸',
  tiktok: '🎵',
  facebook: '👥',
  twitter: '🐦',
  discord: '🎮',
  line: '💚',
  wechat: '💬',
  snapchat: '👻',
  linkedin: '💼',
  shopee: '🛒',
  tokopedia: '🛍️',
  lazada: '📦',
  gojek: '🛵',
  grab: '🚗',
  ovo: '💳',
  dana: '💰',
  steam: '🎮',
  epicgames: '🎯',
  amazon: '📦',
  netflix: '🎬',
  spotify: '🎧',
  apple: '🍎',
  microsoft: '💻',
  binance: '💎',
  bybit: '📈',
  coinbase: '₿',
  viber: '💜',
}

function formatIDR(amount: number | null | undefined) {
  if (amount === null || amount === undefined || isNaN(amount)) {
    return 'Rp -'
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount)
}

function getProductIcon(product: string) {
  return PRODUCT_ICONS[product.toLowerCase()] || '📱'
}

// Custom Dropdown Component
interface DropdownProps<T> {
  label: string
  value: T | null
  options: T[]
  onSelect: (value: T) => void
  disabled?: boolean
  loading?: boolean
  placeholder: string
  renderOption: (option: T) => React.ReactNode
  renderSelected: (value: T) => React.ReactNode
  searchEnabled?: boolean
  searchPlaceholder?: string
}

// Image error handler hook
function useImageFallback() {
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set())

  const handleImageError = useCallback((src: string) => {
    setFailedImages(prev => new Set(prev).add(src))
  }, [])

  const isFailed = useCallback((src: string) => failedImages.has(src), [failedImages])

  return { handleImageError, isFailed }
}

// Safe image component with fallback and anti-flickering
function FlagImage({ src, alt, className, width = 24, height = 16 }: { src: string; alt?: string; className?: string; width?: number; height?: number }) {
  const [hasError, setHasError] = useState(false)
  const [isLoaded, setIsLoaded] = useState(false)
  const countryCode = src?.split('/').pop()?.replace('.png', '') || ''
  const emoji = getCountryFlagEmoji(countryCode)

  if (hasError) {
    return <span className={className} style={{ width, height, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{emoji}</span>
  }

  return (
    <div className={className} style={{ width, height, position: 'relative', overflow: 'hidden' }}>
      {!isLoaded && (
        <div
          className="absolute inset-0 bg-gray-200 animate-pulse rounded"
          style={{ width, height }}
        />
      )}
      <img
        src={src}
        alt={alt || ''}
        className={`w-full h-full object-cover transition-opacity duration-200 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
        onError={(e) => {
          const img = e.target as HTMLImageElement
          if (!img.dataset.proxyTried && src?.startsWith('http')) {
            img.dataset.proxyTried = '1'
            img.src = `/api/image-proxy?url=${encodeURIComponent(src)}`
          } else {
            setHasError(true)
          }
        }}
        onLoad={() => setIsLoaded(true)}
        loading="lazy"
        width={width}
        height={height}
      />
    </div>
  )
}

function ServiceIcon({ src, alt, className, size = 32 }: { src: string; alt?: string; className?: string; size?: number }) {
  const [hasError, setHasError] = useState(false)
  const [isLoaded, setIsLoaded] = useState(false)

  // Extract service name from URL or use generic icon
  const serviceName = alt?.toLowerCase() || ''
  const emoji = PRODUCT_ICONS[serviceName] || '📱'

  // Block clearbit URLs (service is dead/503) - use emoji instead
  const isClearbit = src?.includes('clearbit')
  const safeSrc = isClearbit ? '' : src

  // Show emoji immediately as placeholder, then fade in image when loaded
  return (
    <div className={className} style={{ width: size, height: size, position: 'relative', overflow: 'hidden' }}>
      {/* Emoji placeholder - always visible until image loads */}
      <span
        className={`absolute inset-0 flex items-center justify-center transition-opacity duration-200 ${isLoaded && !hasError && !isClearbit ? 'opacity-0' : 'opacity-100'}`}
        style={{ fontSize: size * 0.6, background: 'transparent' }}
      >
        {emoji}
      </span>

      {/* Image - fades in over emoji when loaded */}
      {!hasError && !isClearbit && (
        <img
          src={safeSrc}
          alt={alt || ''}
          className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-200 bg-white ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
          onError={(e) => {
            const img = e.target as HTMLImageElement
            if (!img.dataset.proxyTried && safeSrc?.startsWith('http')) {
              img.dataset.proxyTried = '1'
              img.src = `/api/image-proxy?url=${encodeURIComponent(safeSrc)}`
            } else {
              setHasError(true)
            }
          }}
          onLoad={() => setIsLoaded(true)}
          loading="eager"
          width={size}
          height={size}
        />
      )}
    </div>
  )
}

// Country flag emoji mapping
const COUNTRY_FLAGS: Record<string, string> = {
  indonesia: '🇮🇩', russia: '🇷🇺', philippines: '🇵🇭', india: '🇮🇳',
  vietnam: '🇻🇳', thailand: '🇹🇭', malaysia: '🇲🇾', cambodia: '🇰🇭',
  myanmar: '🇲🇲', china: '🇨🇳', hongkong: '🇭🇰', taiwan: '🇹🇼',
  japan: '🇯🇵', southkorea: '🇰🇷', singapore: '🇸🇬', ukraine: '🇺🇦',
  kazakhstan: '🇰🇿', usa: '🇺🇸', england: '🇬🇧', france: '🇫🇷',
  germany: '🇩🇪', brazil: '🇧🇷', mexico: '🇲🇽', nigeria: '🇳🇬',
  egypt: '🇪🇬', saudiarabia: '🇸🇦', uae: '🇦🇪', turkey: '🇹🇷',
  pakistan: '🇵🇰', bangladesh: '🇧🇩', nepal: '🇳🇵', afghanistan: '🇦🇫',
  albania: '🇦🇱', algeria: '🇩🇿', andorra: '🇦🇩', angola: '🇦🇴',
  argentina: '🇦🇷', armenia: '🇦🇲', australia: '🇦🇺', austria: '🇦🇹',
  azerbaijan: '🇦🇿', bahamas: '🇧🇸', bahrain: '🇧🇭',
  barbados: '🇧🇧', belarus: '🇧🇾', belgium: '🇧🇪', belize: '🇧🇿',
  benin: '🇧🇯', bhutan: '🇧🇹', bolivia: '🇧🇴', bosnia: '🇧🇦',
  botswana: '🇧🇼', bulgaria: '🇧🇬', burkinafaso: '🇧🇫', burundi: '🇧🇮',
  caboverde: '🇨🇻', cameroon: '🇨🇲', canada: '🇨🇦',
  chad: '🇹🇩', chile: '🇨🇱', colombia: '🇨🇴', congo: '🇨🇬',
  costarica: '🇨🇷', croatia: '🇭🇷', cuba: '🇨🇺', cyprus: '🇨🇾',
  czech: '🇨🇿', denmark: '🇩🇰', djibouti: '🇩🇯', dominica: '🇩🇲',
  dominican: '🇩🇴', ecuador: '🇪🇨', elsalvador: '🇸🇻',
  estonia: '🇪🇪', ethiopia: '🇪🇹', fiji: '🇫🇯', finland: '🇫🇮',
  gabon: '🇬🇦', gambia: '🇬🇲', georgia: '🇬🇪', ghana: '🇬🇭',
  greece: '🇬🇷', grenada: '🇬🇩', guatemala: '🇬🇹', guinea: '🇬🇳',
  guyana: '🇬🇾', haiti: '🇭🇹', honduras: '🇭🇳', hungary: '🇭🇺',
  iceland: '🇮🇸', ireland: '🇮🇪', israel: '🇮🇱', italy: '🇮🇹',
  jamaica: '🇯🇲', jordan: '🇯🇴', kenya: '🇰🇪', kuwait: '🇰🇼',
  kyrgyzstan: '🇰🇬', laos: '🇱🇦', latvia: '🇱🇻', lebanon: '🇱🇧',
  liberia: '🇱🇷', libya: '🇱🇾', lithuania: '🇱🇹', luxembourg: '🇱🇺',
  madagascar: '🇲🇬', malawi: '🇲🇼', maldives: '🇲🇻', mali: '🇲🇱',
  malta: '🇲🇹', mauritania: '🇲🇷', mauritius: '🇲🇺', moldova: '🇲🇩',
  monaco: '🇲🇨', mongolia: '🇲🇳', montenegro: '🇲🇪', morocco: '🇲🇦',
  mozambique: '🇲🇿', namibia: '🇳🇦', nauru: '🇳🇷', netherlands: '🇳🇱',
  newzealand: '🇳🇿', nicaragua: '🇳🇮', niger: '🇳🇪', norway: '🇳🇴',
  oman: '🇴🇲', palestine: '🇵🇸', panama: '🇵🇦', paraguay: '🇵🇾',
  peru: '🇵🇪', poland: '🇵🇱', portugal: '🇵🇹', qatar: '🇶🇦',
  romania: '🇷🇴', rwanda: '🇷🇼', senegal: '🇸🇳', serbia: '🇷🇸',
  seychelles: '🇸🇨', slovakia: '🇸🇰', slovenia: '🇸🇮', somalia: '🇸🇴',
  spain: '🇪🇸', srilanka: '🇱🇰', sudan: '🇸🇩', suriname: '🇸🇷',
  sweden: '🇸🇪', switzerland: '🇨🇭', syria: '🇸🇾', tajikistan: '🇹🇯',
  tanzania: '🇹🇿', togo: '🇹🇬', tunisia: '🇹🇳', turkmenistan: '🇹🇲',
  uganda: '🇺🇬', uruguay: '🇺🇾', uzbekistan: '🇺🇿', venezuela: '🇻🇪',
  yemen: '🇾🇪', zambia: '🇿🇲', zimbabwe: '🇿🇼',
}

function getCountryFlagEmoji(countryCode: string): string {
  const code = countryCode.toLowerCase().replace(/[^a-z]/g, '')
  return COUNTRY_FLAGS[code] || '🌐'
}

function CustomDropdown<T extends { value: string }>({
  label,
  value,
  options,
  onSelect,
  disabled,
  loading,
  placeholder,
  renderOption,
  renderSelected,
  searchEnabled = false,
  searchPlaceholder = 'Cari...',
}: DropdownProps<T>) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const dropdownRef = useRef<HTMLDivElement>(null)
  // Fixed positioning untuk bisa keluar dari container overflow-hidden
  const [dropdownStyle, setDropdownStyle] = useState<{
    top: number
    left: number
    width: number
    maxHeight: number
  }>({ top: 0, left: 0, width: 0, maxHeight: 280 })

  // Update position on open and resize
  useEffect(() => {
    const updatePosition = () => {
      if (isOpen && dropdownRef.current) {
        const rect = dropdownRef.current.getBoundingClientRect()
        const viewportHeight = window.innerHeight
        const viewportWidth = window.innerWidth
        const spaceBelow = viewportHeight - rect.bottom
        const spaceAbove = rect.top

        // Calculate position
        let top = rect.bottom + 4
        let maxHeight = 280

        // Flip to above if not enough space below
        if (spaceBelow < 280 && spaceAbove > spaceBelow) {
          maxHeight = Math.min(280, spaceAbove - 16)
          top = Math.max(8, rect.top - maxHeight - 4)
        } else {
          maxHeight = Math.min(280, spaceBelow - 16)
        }

        setDropdownStyle({
          top,
          left: Math.max(16, rect.left),
          width: Math.min(rect.width, viewportWidth - 32),
          maxHeight,
        })
      }
    }

    updatePosition()

    // Update on resize/scroll
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)

    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [isOpen])

  // Close on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false)
    }

    if (isOpen) {
      document.addEventListener('keydown', handleEscape)
      // Only prevent background scroll on mobile, not desktop
      if (window.innerWidth < 768) {
        document.body.style.overflow = 'hidden'
      }
    }

    return () => {
      document.removeEventListener('keydown', handleEscape)
      // Restore body scroll
      document.body.style.overflow = ''
    }
  }, [isOpen])

  const filteredOptions = searchEnabled && searchQuery
    ? options.filter(opt => {
      const searchStr = JSON.stringify(opt).toLowerCase()
      return searchStr.includes(searchQuery.toLowerCase())
    })
    : options

  const handleSelect = (option: T) => {
    onSelect(option)
    setIsOpen(false)
    setSearchQuery('')
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">{label}</label>
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={`w-full flex items-center justify-between px-3 py-2.5 bg-white dark:bg-slate-800 border rounded-lg text-left transition-all ${disabled
          ? 'border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-900 text-gray-400 dark:text-gray-500 cursor-not-allowed'
          : 'border-gray-300 dark:border-slate-600 hover:border-gray-400 dark:hover:border-slate-500 text-gray-900 dark:text-gray-100 cursor-pointer'
          } ${isOpen ? 'ring-2 ring-violet-500/20 border-violet-500 dark:border-violet-400' : ''}`}
      >
        <span className="truncate">
          {value ? renderSelected(value) : <span className="text-gray-400 dark:text-gray-500">{placeholder}</span>}
        </span>
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
        ) : (
          <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        )}
      </button>

      {isOpen && (
        <>
          {/* Backdrop - covers everything with highest z-index */}
          <div
            className="fixed inset-0 z-[9998] bg-black/20 dark:bg-black/40"
            onClick={() => setIsOpen(false)}
          />
          {/* Dropdown Menu - FIXED positioning with z-index above all UI elements */}
          <div
            className="fixed z-[9999] bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-lg shadow-2xl overflow-hidden"
            style={{
              top: `${dropdownStyle.top}px`,
              left: `${dropdownStyle.left}px`,
              width: `${dropdownStyle.width}px`,
              maxHeight: `${dropdownStyle.maxHeight}px`,
            }}
          >
            {searchEnabled && (
              <div className="p-2 border-b border-gray-100 dark:border-slate-700 bg-white dark:bg-slate-800">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 dark:border-slate-600 rounded-md focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500 bg-white dark:bg-slate-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
                    autoFocus
                  />
                </div>
              </div>
            )}
            <div
              className="overflow-y-auto"
              style={{ maxHeight: searchEnabled ? '200px' : '240px' }}
            >
              {filteredOptions.length === 0 ? (
                <div className="p-3 text-sm text-gray-500 dark:text-gray-400 text-center">
                  Tidak ada pilihan
                </div>
              ) : (
                filteredOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => handleSelect(option)}
                    className={`w-full px-3 py-2.5 text-left hover:bg-gray-50 dark:hover:bg-slate-700 flex items-center justify-between transition-colors ${value?.value === option.value ? 'bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300' : 'text-gray-700 dark:text-gray-200'
                      }`}
                  >
                    {renderOption(option)}
                    {value?.value === option.value && (
                      <Check className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

// Countdown Timer Component
function CountdownTimer({ expiresAt, onExpire }: { expiresAt: string; onExpire?: () => void }) {
  const [timeLeft, setTimeLeft] = useState(0)

  useEffect(() => {
    const calculateTimeLeft = () => {
      const expires = new Date(expiresAt).getTime()
      const now = Date.now()
      const diff = Math.max(0, Math.floor((expires - now) / 1000))
      return diff
    }

    setTimeLeft(calculateTimeLeft())

    const interval = setInterval(() => {
      const left = calculateTimeLeft()
      setTimeLeft(left)
      if (left === 0) {
        clearInterval(interval)
        onExpire?.()
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [expiresAt, onExpire])

  const minutes = Math.floor(timeLeft / 60)
  const seconds = timeLeft % 60
  const progress = Math.max(0, Math.min(100, (timeLeft / 900) * 100)) // 15 minutes max

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span className="text-gray-500">⏳ Menunggu OTP...</span>
        <span className="font-mono font-medium text-gray-700">
          {minutes}:{seconds.toString().padStart(2, '0')}
        </span>
      </div>
      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-violet-500 to-indigo-500 transition-all duration-1000"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  )
}

// Main Widget Component
interface NokosOrderWidgetProps {
  preselectedCountry?: string
  preselectedService?: string
}


export function NokosOrderWidget({ preselectedCountry, preselectedService }: NokosOrderWidgetProps) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { wallet } = useWallet(user?.id)
  const balance = wallet?.balance || 0

  const [step, setStep] = useState<WidgetStep>('SELECT')
  const [selectedApp, setSelectedApp] = useState<{ value: string; label: string } | null>(null)
  const [selectedCountry, setSelectedCountry] = useState<CountryOption | null>(null)
  const [selectedService, setSelectedService] = useState<{ value: string; label: string; icon: string; operators: OperatorNested[] } | null>(null)
  const [selectedOperator, setSelectedOperator] = useState<OperatorNested | null>(null)
  const [copiedOtp, setCopiedOtp] = useState(false)
  const [copiedPhone, setCopiedPhone] = useState(false)

  const { apps, loading: loadingApps } = useNokosApps()
  const { countries, loading: loadingCountries, error: countriesError, refetch: refetchCountries } = useNokosCountriesForApp(selectedApp?.value || null)
  const { services, loading: loadingServices, error: servicesError, refetch: refetchServices } = useNokosServices(selectedCountry?.value || null, selectedApp?.value || null)

  // Preselect app from URL
  useEffect(() => {
    if (preselectedService && apps.length > 0 && !selectedApp) {
      const found = apps.find(a => a.value === preselectedService)
      if (found) setSelectedApp(found)
    }
  }, [preselectedService, apps, selectedApp])

  // Preselect country from URL (after app is selected)
  useEffect(() => {
    if (preselectedCountry && countries.length > 0 && !selectedCountry) {
      const found = countries.find(c => c.value === preselectedCountry)
      if (found) setSelectedCountry(found)
    }
  }, [preselectedCountry, countries, selectedCountry])

  // Auto-select matching service after country loaded — operator dibiarkan kosong, user yang pilih
  useEffect(() => {
    if (selectedApp && services.length > 0) {
      const found = services.find(s => s.value === selectedApp.value)
      if (found && (!selectedService || selectedService.value !== found.value)) {
        setSelectedService(found)
        setSelectedOperator(null) // user pilih sendiri
      }
    }
  }, [selectedApp, services])

  const handleRefresh = () => {
    refetchCountries()
    if (selectedCountry) refetchServices()
  }

  const { order, loading: loadingOrder, error: orderError, isPolling, createOrder, cancelOrder, startPolling, stopPolling, reset } = useNokosOrder()

  const handleAppSelect = (app: { value: string; label: string }) => {
    setSelectedApp(app)
    setSelectedCountry(null)
    setSelectedService(null)
    setSelectedOperator(null)
  }

  const handleCountrySelect = (country: CountryOption) => {
    setSelectedCountry(country)
    setSelectedService(null)
    setSelectedOperator(null)
  }

  const handleServiceSelect = (service: { value: string; label: string; icon: string; operators: OperatorNested[] }) => {
    setSelectedService(service)
    setSelectedOperator(null) // user pilih sendiri dari dropdown
  }

  const handleOperatorSelect = (operator: OperatorNested) => setSelectedOperator(operator)

  const handleBuyAnother = () => {
    stopPolling(); reset(); setStep('SELECT')
    setSelectedApp(null); setSelectedCountry(null); setSelectedService(null); setSelectedOperator(null)
  }

  const handleBuyClick = () => {
    if (!user) { navigate('/login', { state: { from: '/nokos' } }); return }
    if (!selectedApp || !selectedCountry || !selectedOperator) return
    const orderPrice = selectedOperator?.price_idr || 0
    if (balance < orderPrice) {
      toast.error(`Saldo kurang ${formatIDR(orderPrice - balance)}`, {
        description: 'Silakan top up saldo terlebih dahulu.',
        action: { label: 'Top Up', onClick: () => navigate('/topup') },
      })
      return
    }
    setStep('CONFIRM')
  }

  const handleConfirmOrder = async () => {
    if (!selectedApp || !selectedCountry || !selectedService || !selectedOperator) return
    const orderPrice = selectedOperator?.price_idr || 0
    if (balance < orderPrice) { toast.error('Saldo tidak cukup'); setStep('CONFIRM'); return }
    setStep('ORDERING')
    try {
      const newOrder = await createOrder(selectedCountry.value, selectedOperator.value, selectedService.value)
      if (!newOrder) throw new Error('Order response kosong')
      const failedStatuses = ['CANCELED', 'TIMEOUT', 'BANNED']
      if (failedStatuses.includes(newOrder.status)) {
        toast.error('Nomor tidak tersedia', { description: `Provider menolak (${newOrder.status}). Saldo dikembalikan.`, duration: 8000 })
        setStep('SELECT'); setSelectedApp(null); setSelectedCountry(null); setSelectedOperator(null); return
      }
      if (newOrder.otp) { setStep('OTP_RECEIVED'); toast.success('Kode OTP langsung diterima!', { duration: 10000 }); return }
      toast.success('Order berhasil!', { description: `Nomor ${newOrder.phone} dipesan untuk ${selectedService.label}.`, duration: 5000 })
      setStep('ACTIVE_ORDER'); startPolling(newOrder.id)
    } catch (err: any) {
      if (order?.phone) { setStep('ACTIVE_ORDER'); startPolling(order.id); return }
      setStep('CONFIRM')
      toast.error('Gagal membuat order', { description: err?.message || 'Silakan coba lagi.', duration: 8000 })
    }
  }

  const handleCancelOrder = async () => {
    if (!order) return
    try { await cancelOrder(order.id); stopPolling(); reset(); setStep('SELECT'); setSelectedApp(null); setSelectedCountry(null); setSelectedOperator(null) }
    catch (_) { /* ignore cancellation errors */ }
  }

  const formatPhoneNumber = (phone: string) => {
    if (!phone) return ''
    const cleaned = phone.replace(/\D/g, '')
    if (cleaned.startsWith('62')) return `+${cleaned.slice(0, 3)}-${cleaned.slice(3, 7)}-${cleaned.slice(7)}`
    return phone
  }

  const copyToClipboard = (text: string, type: 'otp' | 'phone') => {
    navigator.clipboard.writeText(text)
    if (type === 'otp') { setCopiedOtp(true); setTimeout(() => setCopiedOtp(false), 2000) }
    else { setCopiedPhone(true); setTimeout(() => setCopiedPhone(false), 2000) }
  }

  // Watch for OTP
  useEffect(() => {
    if (step === 'ACTIVE_ORDER' && order?.otp) {
      setStep('OTP_RECEIVED'); stopPolling()
      toast.success('Kode OTP diterima!', { description: `Kode verifikasi untuk ${order?.service || 'layanan'} diterima.`, duration: 10000 })
    }
  }, [order?.otp, step, stopPolling, order?.service])

  // Watch for failed status
  useEffect(() => {
    const failedStatuses = ['CANCELED', 'TIMEOUT', 'BANNED']
    if (failedStatuses.includes(order?.status || '')) {
      if (order?.otp) { setStep('OTP_RECEIVED'); stopPolling(); return }
      stopPolling()
      if (order?.refunded_at) toast.success('Refund otomatis diproses ke wallet!', { duration: 5000 })
    }
  }, [order?.status, order?.otp, stopPolling, order?.refunded_at])

  // ── Step: OTP_RECEIVED ───────────────────────────────────────────────────
  if (step === 'OTP_RECEIVED' && order) {
    return (
      <Card className="p-6 border-green-200 bg-green-50/50">
        <div className="text-center mb-4">
          <div className="w-16 h-16 mx-auto mb-3 bg-green-100 rounded-full flex items-center justify-center">
            <span className="text-3xl">🎉</span>
          </div>
          <h3 className="text-lg font-semibold text-green-800">OTP Diterima!</h3>
          <p className="text-sm text-green-600">Kode verifikasi berhasil diterima</p>
        </div>
        <div className="bg-white rounded-lg p-4 mb-4">
          <div className="flex items-center gap-3 mb-3">
            <img src={getServiceIcon(order.service)} alt={order.service} className="w-8 h-8 object-contain rounded" onError={(e) => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22><circle cx=%2212%22 cy=%2212%22 r=%2210%22 fill=%22%238b5cf6%22/></svg>' }} />
            <div>
              <p className="font-medium text-gray-900 capitalize">{order.service}</p>
              <p className="text-sm text-gray-500">{formatPhoneNumber(order.phone || '')}</p>
            </div>
          </div>
          {order.otp && (
            <div className="mt-4">
              <p className="text-xs text-gray-500 mb-2">Kode OTP:</p>
              <div className="flex items-center gap-2">
                <div className="flex-1 bg-gray-100 rounded-lg px-4 py-3 text-center">
                  <span className="text-3xl font-bold tracking-[0.2em] text-gray-900">
                    {order.otp.split('').map((char, i) => <span key={i} className="inline-block w-6">{char}</span>)}
                  </span>
                </div>
                <Button variant="outline" size="icon" onClick={() => copyToClipboard(order.otp!, 'otp')} className="shrink-0">
                  {copiedOtp ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          )}
          {order.sms_text && (
            <div className="mt-3 p-3 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-500 mb-1">Pesan lengkap:</p>
              <p className="text-sm text-gray-700">{order.sms_text}</p>
            </div>
          )}
        </div>
        <Button onClick={handleBuyAnother} className="w-full gap-2"><Smartphone className="w-4 h-4" />Beli Nomor Lagi</Button>
      </Card>
    )
  }

  // ── Step: FAILED (CANCELED/TIMEOUT/BANNED) ───────────────────────────────
  const failedStatuses = ['CANCELED', 'TIMEOUT', 'BANNED']
  if (order && failedStatuses.includes(order.status)) {
    return (
      <Card className="p-6">
        <div className="text-center mb-4">
          <div className="w-16 h-16 mx-auto mb-3 bg-red-100 rounded-full flex items-center justify-center">
            <XCircle className="w-8 h-8 text-red-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900">Order {order.status}</h3>
          <p className="text-sm text-gray-500">{order.service} • {order.country}</p>
        </div>
        {order.refunded_at ? (
          <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-xs text-green-700 mb-1 font-medium">✅ Refund Berhasil</p>
            <p className="text-sm text-green-600">{formatIDR(order.price_idr)} dikembalikan ke wallet</p>
          </div>
        ) : (
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-xs text-amber-700 font-medium">⏳ Memproses Refund...</p>
          </div>
        )}
        <Button onClick={handleBuyAnother} className="w-full gap-2"><Smartphone className="w-4 h-4" />Beli Nomor Lagi</Button>
      </Card>
    )
  }

  // ── Step: ACTIVE_ORDER ───────────────────────────────────────────────────
  if (step === 'ACTIVE_ORDER' && order) {
    return (
      <Card className="p-6">
        <div className="text-center mb-4">
          <div className="w-16 h-16 mx-auto mb-3 bg-violet-100 rounded-full flex items-center justify-center">
            <Smartphone className="w-8 h-8 text-violet-600" />
          </div>
          <Badge className="mb-2 bg-green-100 text-green-700">✅ Nomor Aktif!</Badge>
          <h3 className="text-lg font-semibold text-gray-900">{formatPhoneNumber(order.phone || '')}</h3>
          <p className="text-sm text-gray-500 capitalize">{order.service} • {order.country}</p>
        </div>
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-xs text-blue-600 mb-1 font-medium">📱 Gunakan nomor ini untuk verifikasi:</p>
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-white rounded-lg px-3 py-2 text-center border border-blue-200">
              <span className="text-xl font-bold text-gray-900">{formatPhoneNumber(order.phone || '')}</span>
            </div>
            <Button variant="outline" size="icon" onClick={() => copyToClipboard(order.phone || '', 'phone')} className="shrink-0 h-10 w-10 bg-white">
              {copiedPhone ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
            </Button>
          </div>
        </div>
        {order.otp ? (
          <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-xs text-green-700 mb-2 font-medium">✅ Kode OTP Diterima:</p>
            <div className="flex items-center gap-2">
              <div className="flex-1 bg-white rounded-lg px-3 py-2 border border-green-200 text-center">
                <span className="text-2xl font-bold tracking-[0.15em] text-gray-900">{order.otp}</span>
              </div>
              <Button variant="outline" size="icon" onClick={() => copyToClipboard(order.otp!, 'otp')} className="shrink-0 h-10 w-10 bg-white">
                {copiedOtp ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
              </Button>
            </div>
            {order.sms_text && <div className="mt-2 p-2 bg-gray-50 rounded"><p className="text-xs text-gray-500 mb-0.5">Pesan:</p><p className="text-xs text-gray-700">{order.sms_text}</p></div>}
          </div>
        ) : (
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-xs text-amber-700 mb-2 font-medium">⏳ Menunggu Kode SMS...</p>
            <div className="flex items-center gap-2">
              <div className="flex-1 bg-white rounded-lg px-3 py-2 border border-amber-200 flex items-center justify-between">
                <span className="text-gray-400 text-sm">Kode akan muncul di sini</span>
                <div className="w-2 h-2 bg-amber-400 rounded-full animate-pulse"></div>
              </div>
            </div>
          </div>
        )}
        <div className="mb-6"><CountdownTimer expiresAt={order.expires_at || ''} /></div>
        <div className="flex gap-2">
          {!order.otp && (
            <Button variant="destructive" onClick={handleCancelOrder} className="flex-1 gap-2" disabled={loadingOrder}>
              <XCircle className="w-4 h-4" />Batalkan & Refund
            </Button>
          )}
          <Button variant="outline" onClick={() => navigate('/nokos/riwayat')} className="flex-1">Riwayat</Button>
          {order.otp && <Button onClick={handleBuyAnother} className="flex-1 gap-2"><Smartphone className="w-4 h-4" />Beli Lagi</Button>}
        </div>
      </Card>
    )
  }

  // ── Step: ORDERING ───────────────────────────────────────────────────────
  if (step === 'ORDERING') {
    return (
      <Card className="p-8">
        <div className="text-center">
          <Loader2 className="w-12 h-12 mx-auto mb-4 animate-spin text-violet-600" />
          <h3 className="text-lg font-semibold text-gray-900">Memproses Order...</h3>
          <p className="text-sm text-gray-500">Mohon tunggu sebentar</p>
        </div>
      </Card>
    )
  }

  // ── Step: CONFIRM ────────────────────────────────────────────────────────
  if (step === 'CONFIRM') {
    const orderPrice = selectedOperator?.price_idr || 0
    const hasInsufficientBalance = balance < orderPrice
    return (
      <Card className="p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Konfirmasi Order</h3>
        <div className="space-y-3 mb-6">
          <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-slate-800 rounded-lg">
            <ServiceIcon src={selectedService?.icon || ''} alt={selectedService?.label} className="w-10 h-10 rounded object-contain" />
            <div>
              <p className="font-medium text-gray-900 dark:text-gray-100">{selectedService?.label}</p>
              <div className="text-sm text-gray-500 dark:text-gray-400 capitalize flex items-center gap-1">
                <FlagImage src={selectedCountry?.flag || ''} className="w-4 h-3 rounded" />
                {selectedCountry?.display}
              </div>
            </div>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Server</span>
            <span className="font-medium text-gray-900">{selectedOperator ? getOperatorDisplayName(selectedOperator.value) : '—'}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Harga</span>
            <span className="font-semibold text-violet-600">{formatIDR(orderPrice)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Saldo Anda</span>
            <span className={`font-medium ${hasInsufficientBalance ? 'text-red-600' : 'text-gray-900'}`}>{formatIDR(balance)}</span>
          </div>
          {hasInsufficientBalance && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-semibold text-red-800">Saldo Kurang!</p>
                  <p className="text-red-700 mt-1">Kekurangan {formatIDR(orderPrice - balance)}</p>
                  <button onClick={() => navigate('/topup')} className="mt-2 text-sm font-semibold text-red-600 hover:text-red-700 underline">+ Top Up Sekarang</button>
                </div>
              </div>
            </div>
          )}
        </div>
        {orderError && <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{orderError}</div>}
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setStep('SELECT')} className="flex-1">← Kembali</Button>
          {hasInsufficientBalance ? (
            <Button onClick={() => navigate('/topup')} className="flex-1 gap-2 bg-red-600 hover:bg-red-700">
              <Wallet className="w-4 h-4" />Top Up Saldo
            </Button>
          ) : (
            <Button onClick={handleConfirmOrder} className="flex-1 gap-2" disabled={loadingOrder}>
              {loadingOrder ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Konfirmasi & Beli'}
            </Button>
          )}
        </div>
      </Card>
    )
  }

  // ── Step: SELECT ─────────────────────────────────────────────────────────
  // Operator render helper (shared)
  const renderOperatorOption = (opt: OperatorNested) => {
    const ops = selectedService?.operators || []
    const isLowPrice = ops.length > 1 && opt.value === ops.reduce((l, o) => o.price_idr < l.price_idr ? o : l, ops[0]).value
    const isNokos = opt.value?.startsWith('nokos:')
    return (
      <div className="w-full py-1">
        <div className="flex items-center gap-1.5 mb-1 flex-wrap">
          {isLowPrice && <span className="inline-block px-2 py-0.5 text-[10px] font-bold border border-green-300 text-green-700 rounded-full">TERMURAH</span>}
          {isNokos && <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-violet-100 text-violet-700 rounded-full">NOKOS.ID</span>}
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="font-bold text-sm text-gray-900">{getOperatorDisplayName(opt.value)}</p>
            <p className="text-xs text-gray-500 mt-0.5">
              {isNokos ? <span className="text-violet-600 font-medium">{opt.value === 'nokos:s2' ? '⚡ Plus' : '🔵 Express'}</span>
                : <>📩 {opt.rate != null && opt.rate > 0 ? `${opt.rate.toFixed(1)}%` : '—'}</>}
            </p>
          </div>
          <div className="text-right">
            <p className="font-bold text-sm text-gray-900">{formatIDR(opt.price_idr)}</p>
            <p className="text-xs text-green-600">{opt.stock.toLocaleString()} stok</p>
          </div>
        </div>
      </div>
    )
  }

  const renderOperatorSelected = (val: OperatorNested) => (
    <div className="flex items-center justify-between w-full gap-2">
      <span className="font-medium text-sm truncate">{getOperatorDisplayName(val.value)}</span>
      <span className="text-sm font-bold text-violet-600 shrink-0">{formatIDR(val.price_idr)}</span>
    </div>
  )

  return (
    <div className="space-y-4">
      {(countriesError || servicesError) && (
        <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-300">
          {countriesError && <p>Error load negara: {countriesError}</p>}
          {servicesError && <p>Error load layanan: {servicesError}</p>}
        </div>
      )}

      {/* Desktop: 5 columns — App | Negara | Server | Harga | Beli */}
      <div className="hidden md:grid md:grid-cols-5 gap-3 items-end">
        {/* 1. Aplikasi */}
        <CustomDropdown
          label="1. Aplikasi"
          value={selectedApp}
          options={apps}
          onSelect={handleAppSelect}
          loading={loadingApps}
          placeholder="Pilih Aplikasi"
          searchEnabled
          searchPlaceholder="Cari aplikasi..."
          renderOption={(opt) => (
            <div className="flex items-center gap-3 w-full">
              <img src={getServiceIcon(opt.value)} alt={opt.label || opt.value} className="w-7 h-7 object-contain rounded flex-shrink-0" onError={(e) => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22><circle cx=%2212%22 cy=%2212%22 r=%2210%22 fill=%22%238b5cf6%22/></svg>' }} />
              <span className="font-medium">{opt.label || opt.value}</span>
            </div>
          )}
          renderSelected={(val) => (
            <div className="flex items-center gap-2">
              <img src={getServiceIcon(val.value)} alt={val.label || val.value} className="w-6 h-6 object-contain rounded flex-shrink-0" onError={(e) => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22><circle cx=%2212%22 cy=%2212%22 r=%2210%22 fill=%22%238b5cf6%22/></svg>' }} />
              <span className="font-medium truncate">{val.label || val.value}</span>
            </div>
          )}
        />

        {/* 2. Negara — hanya enabled setelah app dipilih */}
        <CustomDropdown
          label="2. Negara"
          value={selectedCountry}
          options={countries}
          onSelect={handleCountrySelect}
          disabled={!selectedApp}
          loading={loadingCountries}
          placeholder={selectedApp ? "Pilih negara yang diinginkan..." : "Negara yang diinginkan..."}
          searchEnabled
          searchPlaceholder="Cari negara..."
          renderOption={(opt) => (
            <div className="flex items-center gap-3 w-full">
              <FlagImage src={opt.flag} className="w-8 h-5 rounded shadow-sm object-cover border border-gray-200 flex-shrink-0" />
              <span className="font-medium">{opt.display || opt.value}</span>
            </div>
          )}
          renderSelected={(val) => (
            <div className="flex items-center gap-2">
              <FlagImage src={val.flag} className="w-6 h-4 rounded shadow-sm object-cover border border-gray-200" />
              <span className="font-medium truncate">{val.display || val.value}</span>
            </div>
          )}
        />

        {/* 3. Server */}
        <CustomDropdown
          label="3. Server"
          value={selectedOperator}
          options={selectedService?.operators || []}
          onSelect={handleOperatorSelect}
          disabled={!selectedCountry || loadingServices}
          loading={loadingServices}
          placeholder={selectedCountry ? "Pilih operator yang tersedia..." : "Operator yang tersedia..."}
          searchEnabled
          searchPlaceholder="Cari server..."
          renderOption={renderOperatorOption}
          renderSelected={renderOperatorSelected}
        />

        {/* 4. Harga */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1.5">Harga</label>
          <div className={`px-3 py-3 rounded-xl border-2 text-center transition-all ${selectedOperator
            ? 'bg-gradient-to-br from-blue-50 to-violet-50 border-blue-300 shadow-sm'
            : 'bg-gray-50 border-gray-200'}`}>
            {selectedOperator ? (
              <div className="space-y-1">
                <div className="text-lg font-bold text-violet-700">{formatIDR(selectedOperator.price_idr)}</div>
                <div className="text-xs text-blue-600">{selectedOperator.stock.toLocaleString()} nomor</div>
              </div>
            ) : <span className="text-gray-400 text-sm">—</span>}
          </div>
        </div>

        {/* 5. Beli */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1.5">Aksi</label>
          {!user ? (
            <Button onClick={handleBuyClick} variant="outline" className="w-full">Login untuk Beli</Button>
          ) : (
            <Button onClick={handleBuyClick} disabled={!selectedApp || !selectedCountry || !selectedOperator} className="w-full gap-2">
              <Smartphone className="w-4 h-4" />Beli Sekarang
            </Button>
          )}
        </div>
      </div>

      {/* Mobile: Stacked */}
      <div className="md:hidden space-y-3">
        <CustomDropdown
          label="1. Pilih Aplikasi"
          value={selectedApp}
          options={apps}
          onSelect={handleAppSelect}
          loading={loadingApps}
          placeholder="WhatsApp, Telegram, Google..."
          searchEnabled
          searchPlaceholder="Cari aplikasi..."
          renderOption={(opt) => (
            <div className="flex items-center gap-3 w-full">
              <img src={getServiceIcon(opt.value)} alt={opt.label || opt.value} className="w-7 h-7 object-contain rounded flex-shrink-0" onError={(e) => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22><circle cx=%2212%22 cy=%2212%22 r=%2210%22 fill=%22%238b5cf6%22/></svg>' }} />
              <span className="font-medium">{opt.label || opt.value}</span>
            </div>
          )}
          renderSelected={(val) => (
            <div className="flex items-center gap-2">
              <img src={getServiceIcon(val.value)} alt={val.label || val.value} className="w-6 h-6 object-contain rounded flex-shrink-0" onError={(e) => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22><circle cx=%2212%22 cy=%2212%22 r=%2210%22 fill=%22%238b5cf6%22/></svg>' }} />
              <span className="font-medium truncate">{val.label || val.value}</span>
            </div>
          )}
        />
        <CustomDropdown
          label="2. Pilih Negara"
          value={selectedCountry}
          options={countries}
          onSelect={handleCountrySelect}
          disabled={!selectedApp}
          loading={loadingCountries}
          placeholder={selectedApp ? "Pilih negara yang diinginkan..." : "Negara yang diinginkan..."}
          searchEnabled
          searchPlaceholder="Cari negara..."
          renderOption={(opt) => (
            <div className="flex items-center gap-3 w-full">
              <FlagImage src={opt.flag} className="w-8 h-5 rounded shadow-sm object-cover border border-gray-200 flex-shrink-0" />
              <span className="font-medium">{opt.display || opt.value}</span>
            </div>
          )}
          renderSelected={(val) => (
            <div className="flex items-center gap-2">
              <FlagImage src={val.flag} className="w-6 h-4 rounded shadow-sm object-cover border border-gray-200" />
              <span className="font-medium truncate">{val.display || val.value}</span>
            </div>
          )}
        />
        <CustomDropdown
          label="3. Pilih Server"
          value={selectedOperator}
          options={selectedService?.operators || []}
          onSelect={handleOperatorSelect}
          disabled={!selectedCountry || loadingServices}
          loading={loadingServices}
          placeholder={selectedCountry ? "Pilih operator yang tersedia..." : "Operator yang tersedia..."}
          searchEnabled
          searchPlaceholder="Cari server..."
          renderOption={renderOperatorOption}
          renderSelected={renderOperatorSelected}
        />
        {selectedOperator && (
          <div className="pt-2 space-y-3">
            <div className="flex items-center justify-between p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <span className="text-sm text-blue-600">{selectedOperator.stock.toLocaleString()} nomor tersedia</span>
              <div className="text-lg font-bold text-violet-700">{formatIDR(selectedOperator.price_idr)}</div>
            </div>
            <div className="flex items-center justify-between text-sm px-1">
              <span className="text-gray-500 flex items-center gap-1"><Wallet className="w-4 h-4" />Saldo: {formatIDR(balance)}</span>
              <button onClick={handleRefresh} disabled={loadingCountries || loadingServices} className="flex items-center gap-1 text-violet-600 hover:text-violet-700 disabled:opacity-50">
                <RefreshCw className={`w-4 h-4 ${(loadingCountries || loadingServices) ? 'animate-spin' : ''}`} />
                <span className="text-xs">Refresh</span>
              </button>
            </div>
            {!user ? (
              <Button onClick={handleBuyClick} variant="outline" className="w-full gap-2">Login untuk Beli</Button>
            ) : (
              <Button onClick={handleBuyClick} className="w-full gap-2"><Smartphone className="w-4 h-4" />Beli Sekarang</Button>
            )}
          </div>
        )}
      </div>

      {/* Balance — Desktop */}
      <div className="hidden md:flex items-center justify-between pt-2 text-sm text-gray-500 border-t border-gray-100">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1"><Wallet className="w-4 h-4" />Saldo: {formatIDR(balance)}</span>
          {user && <button onClick={() => navigate('/topup')} className="text-violet-600 hover:text-violet-700 font-medium">+ Top Up</button>}
        </div>
        <button onClick={handleRefresh} disabled={loadingCountries || loadingServices} className="flex items-center gap-1 hover:text-violet-600 disabled:opacity-50 text-xs">
          <RefreshCw className={`w-3 h-3 ${(loadingCountries || loadingServices) ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>
    </div>
  )
}
