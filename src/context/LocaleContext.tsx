/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { detectLocaleFromBrowser } from '../utils/detectLocale'

export interface LocaleInfo {
  code: string
  name: string
  flag: string
  currency: string
}

export const SUPPORTED_LOCALES: LocaleInfo[] = [
  { code: 'id', name: 'Bahasa Indonesia', flag: '🇮🇩', currency: 'IDR' },
  { code: 'en', name: 'English', flag: '🇬🇧', currency: 'USD' },
  { code: 'ms', name: 'Bahasa Melayu', flag: '🇲🇾', currency: 'MYR' },
]

interface LocaleContextType {
  locale: string
  setLocale: (locale: string) => void
  supportedLocales: LocaleInfo[]
  currentLocaleInfo: LocaleInfo | undefined
}

const LocaleContext = createContext<LocaleContextType | null>(null)

const STORAGE_KEY = 'zuxop_locale'

export function LocaleProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation()

  const [locale, setLocaleState] = useState<string>(() => {
    // Priority: URL path > localStorage > browser detection
    if (typeof window !== 'undefined') {
      // 1. Check URL path first (e.g., /en/products → "en")
      const pathLocale = window.location.pathname.split('/')[1]
      if (pathLocale && SUPPORTED_LOCALES.find(l => l.code === pathLocale)) {
        return pathLocale
      }
      
      // 2. Check localStorage
      try {
        const saved = localStorage.getItem(STORAGE_KEY)
        if (saved && SUPPORTED_LOCALES.find(l => l.code === saved)) return saved
      } catch {
        // Ignore localStorage errors
      }
    }
    // 3. Fallback to browser detection
    return detectLocaleFromBrowser()
  })

  // Sync with i18n when locale changes
  useEffect(() => {
    if (i18n.language !== locale) {
      i18n.changeLanguage(locale)
    }
  }, [locale, i18n])

  const setLocale = useCallback((newLocale: string) => {
    if (!SUPPORTED_LOCALES.find(l => l.code === newLocale)) return
    setLocaleState(newLocale)
    i18n.changeLanguage(newLocale)
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, newLocale)
      } catch {
        // Ignore localStorage errors
      }
    }
  }, [i18n])

  const value: LocaleContextType = {
    locale,
    setLocale,
    supportedLocales: SUPPORTED_LOCALES,
    currentLocaleInfo: SUPPORTED_LOCALES.find(l => l.code === locale)
  }

  return (
    <LocaleContext.Provider value={value}>
      {children}
    </LocaleContext.Provider>
  )
}

export function useLocale(): LocaleContextType {
  const ctx = useContext(LocaleContext)
  if (!ctx) throw new Error('useLocale must be used within LocaleProvider')
  return ctx
}
