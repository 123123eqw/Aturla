/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useCallback, useMemo, type ReactNode } from 'react'
import { RATES_FROM_IDR, CURRENCY_CONFIG, type CurrencyConfig } from '../utils/staticRates'
import { POPULAR_CURRENCIES } from '../utils/staticRates'
import { detectCurrencyFromBrowser } from '../utils/detectLocale'

interface CurrencyContextType {
  currency: string
  setCurrency: (currency: string) => void
  formatPrice: (amountInIDR: number) => string
  convertPrice: (amountInIDR: number) => number
  currencyConfig: CurrencyConfig
  availableCurrencies: string[]
  popularCurrencies: typeof POPULAR_CURRENCIES
}

const CurrencyContext = createContext<CurrencyContextType | null>(null)

const STORAGE_KEY = 'zuxop_currency'

export function CurrencyProvider({ children }: { children: ReactNode }) {
  // Auto-detect dari browser timezone, tanpa API
  const [currency, setCurrencyState] = useState<string>(() => {
    // Cek localStorage dulu (user pernah pilih manual)
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY)
        if (saved && CURRENCY_CONFIG[saved]) return saved
      } catch {
        // Ignore localStorage errors
      }
    }
    // Fallback ke deteksi browser
    return detectCurrencyFromBrowser()
  })

  const handleSetCurrency = useCallback((newCurrency: string) => {
    if (!CURRENCY_CONFIG[newCurrency]) return
    setCurrencyState(newCurrency)
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, newCurrency)
      } catch {
        // Ignore localStorage errors
      }
    }
  }, [])

  // Format harga dari IDR ke currency aktif — memoized formatter
  const formatter = useMemo(() => {
    const config = CURRENCY_CONFIG[currency] || CURRENCY_CONFIG.IDR
    return new Intl.NumberFormat(config.locale, {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: config.decimals,
      maximumFractionDigits: config.decimals
    })
  }, [currency])

  const formatPrice = useCallback((amountInIDR: number): string => {
    const rate = RATES_FROM_IDR[currency] || 1
    const converted = amountInIDR * rate
    return formatter.format(converted)
  }, [currency, formatter])

  // Konversi angka saja tanpa format
  const convertPrice = useCallback((amountInIDR: number): number => {
    const rate = RATES_FROM_IDR[currency] || 1
    return amountInIDR * rate
  }, [currency])

  const value: CurrencyContextType = {
    currency,
    setCurrency: handleSetCurrency,
    formatPrice,
    convertPrice,
    currencyConfig: CURRENCY_CONFIG[currency] || CURRENCY_CONFIG.IDR,
    availableCurrencies: Object.keys(CURRENCY_CONFIG),
    popularCurrencies: POPULAR_CURRENCIES
  }

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  )
}

export function useCurrency(): CurrencyContextType {
  const ctx = useContext(CurrencyContext)
  if (!ctx) throw new Error('useCurrency must be used within CurrencyProvider')
  return ctx
}
