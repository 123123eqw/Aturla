import { useLocale, SUPPORTED_LOCALES } from '@/context/LocaleContext'
import { useCurrency } from '@/context/CurrencyContext'
import { POPULAR_CURRENCIES } from '@/utils/staticRates'
import { Globe, Wallet } from 'lucide-react'
import { useNavigate, useLocation, useParams } from 'react-router-dom'

export function LocaleSwitcher() {
  const { locale, setLocale } = useLocale()
  const { currency, setCurrency } = useCurrency()
  const navigate = useNavigate()
  const location = useLocation()
  const { locale: urlLocale } = useParams<{ locale: string }>()

  const handleLocaleChange = (newLocale: string) => {
    if (newLocale === locale) return
    setLocale(newLocale)

    // Navigate to the same page with new locale prefix
    const currentPath = location.pathname
    const search = location.search
    let newPath: string

    // Replace the locale segment in the URL
    if (urlLocale && ['id', 'en', 'ms'].includes(urlLocale)) {
      newPath = currentPath.replace(`/${urlLocale}`, `/${newLocale}`)
    } else {
      // If no locale in URL (shouldn't happen normally), prepend it
      newPath = `/${newLocale}${currentPath}`
    }

    navigate(`${newPath}${search}`, { replace: true })
  }

  return (
    <div className="flex items-center gap-2">
      {/* Language Selector */}
      <div className="relative">
        <Globe className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <select 
          value={locale} 
          onChange={(e) => handleLocaleChange(e.target.value)}
          className="text-sm border rounded-md pl-8 pr-6 py-1.5 cursor-pointer bg-background hover:bg-accent transition-colors focus:outline-none focus:ring-2 focus:ring-ring"
          aria-label="Select language"
        >
          {SUPPORTED_LOCALES.map(({ code, name, flag }) => (
            <option key={code} value={code}>{flag} {name}</option>
          ))}
        </select>
      </div>

      {/* Currency Selector */}
      <div className="relative">
        <Wallet className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <select 
          value={currency} 
          onChange={(e) => setCurrency(e.target.value)}
          className="text-sm border rounded-md pl-8 pr-6 py-1.5 cursor-pointer bg-background hover:bg-accent transition-colors focus:outline-none focus:ring-2 focus:ring-ring"
          aria-label="Select currency"
        >
          {POPULAR_CURRENCIES.map(({ code, label }) => (
            <option key={code} value={code}>{label}</option>
          ))}
        </select>
      </div>
    </div>
  )
}

// Compact version for mobile/navbar
export function LocaleSwitcherCompact() {
  const { locale, setLocale } = useLocale()
  const { currency, setCurrency } = useCurrency()
  const navigate = useNavigate()
  const location = useLocation()
  const { locale: urlLocale } = useParams<{ locale: string }>()

  const handleLocaleChange = (newLocale: string) => {
    if (newLocale === locale) return
    setLocale(newLocale)

    const currentPath = location.pathname
    const search = location.search
    let newPath: string

    if (urlLocale && ['id', 'en', 'ms'].includes(urlLocale)) {
      newPath = currentPath.replace(`/${urlLocale}`, `/${newLocale}`)
    } else {
      newPath = `/${newLocale}${currentPath}`
    }

    navigate(`${newPath}${search}`, { replace: true })
  }

  return (
    <div className="flex items-center gap-1">
      {/* Language Button */}
      <select 
        value={locale} 
        onChange={(e) => handleLocaleChange(e.target.value)}
        className="text-xs border rounded px-2 py-1 cursor-pointer bg-background hover:bg-accent transition-colors"
        aria-label="Select language"
      >
        {SUPPORTED_LOCALES.map(({ code, flag }) => (
          <option key={code} value={code}>{flag} {code.toUpperCase()}</option>
        ))}
      </select>

      {/* Currency Button */}
      <select 
        value={currency} 
        onChange={(e) => setCurrency(e.target.value)}
        className="text-xs border rounded px-2 py-1 cursor-pointer bg-background hover:bg-accent transition-colors"
        aria-label="Select currency"
      >
        {POPULAR_CURRENCIES.map(({ code }) => (
          <option key={code} value={code}>{code}</option>
        ))}
      </select>
    </div>
  )
}
