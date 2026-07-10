/**
 * Deteksi locale & currency dari browser built-in.
 * ZERO external API — pakai navigator.language + timezone.
 * Akurasi ~90%, user bisa override manual.
 */

// Mapping timezone → country code
const TIMEZONE_COUNTRY_MAP: Record<string, string> = {
  // Indonesia
  'Asia/Jakarta': 'ID', 'Asia/Makassar': 'ID', 'Asia/Jayapura': 'ID',
  // Malaysia
  'Asia/Kuala_Lumpur': 'MY', 'Asia/Kuching': 'MY',
  // Singapore
  'Asia/Singapore': 'SG',
  // USA
  'America/New_York': 'US', 'America/Chicago': 'US',
  'America/Denver': 'US', 'America/Los_Angeles': 'US', 'America/Phoenix': 'US',
  'America/Anchorage': 'US', 'Pacific/Honolulu': 'US',
  // UK
  'Europe/London': 'GB',
  // Australia
  'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU',
  'Australia/Brisbane': 'AU', 'Australia/Perth': 'AU', 'Australia/Adelaide': 'AU',
  // Japan
  'Asia/Tokyo': 'JP',
  // Philippines
  'Asia/Manila': 'PH',
  // Thailand
  'Asia/Bangkok': 'TH',
  // Vietnam
  'Asia/Ho_Chi_Minh': 'VN', 'Asia/Hanoi': 'VN',
  // Saudi Arabia
  'Asia/Riyadh': 'SA', 'Asia/Jeddah': 'SA',
  // UAE
  'Asia/Dubai': 'AE', 'Asia/Abu_Dhabi': 'AE',
  // India
  'Asia/Kolkata': 'IN', 'Asia/Delhi': 'IN', 'Asia/Mumbai': 'IN',
  // China
  'Asia/Shanghai': 'CN', 'Asia/Hong_Kong': 'HK', 'Asia/Beijing': 'CN',
  // Germany/Europe
  'Europe/Berlin': 'DE', 'Europe/Paris': 'FR',
  'Europe/Amsterdam': 'NL', 'Europe/Rome': 'IT', 'Europe/Madrid': 'ES',
  'Europe/Vienna': 'AT', 'Europe/Brussels': 'BE',
  // Canada
  'America/Toronto': 'CA', 'America/Vancouver': 'CA',
  'America/Edmonton': 'CA', 'America/Winnipeg': 'CA',
  // Brazil
  'America/Sao_Paulo': 'BR', 'America/Rio_de_Janeiro': 'BR',
  // South Korea
  'Asia/Seoul': 'KR',
  // Taiwan
  'Asia/Taipei': 'TW',
  // Turkey
  'Europe/Istanbul': 'TR',
  // Russia
  'Europe/Moscow': 'RU',
  // South Africa
  'Africa/Johannesburg': 'ZA',
  // New Zealand
  'Pacific/Auckland': 'NZ',
  // Mexico
  'America/Mexico_City': 'MX',
  // Argentina
  'America/Argentina/Buenos_Aires': 'AR',
  // Chile
  'America/Santiago': 'CL',
  // Colombia
  'America/Bogota': 'CO',
  // Peru
  'America/Lima': 'PE',
  // Egypt
  'Africa/Cairo': 'EG',
  // Nigeria
  'Africa/Lagos': 'NG',
  // Kenya
  'Africa/Nairobi': 'KE',
}

// Mapping country code → locale app
const COUNTRY_LOCALE_MAP: Record<string, string> = {
  'ID': 'id',
  'MY': 'ms',
  'SG': 'en',
  'US': 'en', 'GB': 'en', 'AU': 'en', 'CA': 'en',
  'PH': 'en', 'IN': 'en', 'HK': 'en', 'NZ': 'en',
  'IE': 'en', 'ZA': 'en', 'NG': 'en', 'KE': 'en',
  'JP': 'en', 'KR': 'en', 'TW': 'en', 'CN': 'en',
  'TH': 'en', 'VN': 'en', 'SA': 'en', 'AE': 'en',
  'DE': 'en', 'FR': 'en', 'NL': 'en', 'IT': 'en',
  'ES': 'en', 'AT': 'en', 'BE': 'en',
  'BR': 'en', 'MX': 'en', 'AR': 'en', 'CL': 'en',
  'CO': 'en', 'PE': 'en',
  'EG': 'en', 'TR': 'en', 'RU': 'en',
  // Default sisanya ke English
}

// Mapping country → currency
const COUNTRY_CURRENCY_MAP: Record<string, string> = {
  'ID': 'IDR', 'MY': 'MYR', 'SG': 'SGD',
  'US': 'USD', 'GB': 'GBP', 'AU': 'AUD',
  'JP': 'JPY', 'PH': 'PHP', 'TH': 'THB',
  'VN': 'VND', 'SA': 'SAR', 'AE': 'AED',
  'IN': 'INR', 'CN': 'CNY', 'HK': 'HKD',
  'DE': 'EUR', 'FR': 'EUR', 'NL': 'EUR', 'IT': 'EUR',
  'ES': 'EUR', 'AT': 'EUR', 'BE': 'EUR',
  'CA': 'CAD', 'BR': 'BRL', 'MX': 'MXN',
  'AR': 'ARS', 'CL': 'CLP', 'CO': 'COP', 'PE': 'PEN',
  'KR': 'KRW', 'TW': 'TWD', 'TR': 'TRY',
  'RU': 'RUB', 'ZA': 'ZAR', 'NZ': 'NZD',
  'EG': 'EGP', 'NG': 'NGN', 'KE': 'KES',
}

export function detectCountryFromBrowser(): string {
  // Step 1: Coba dari timezone (paling akurat)
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    const country = TIMEZONE_COUNTRY_MAP[tz]
    if (country) return country
  } catch (e) {
    // Ignore errors
  }

  // Step 2: Fallback ke navigator.language
  try {
    const lang = navigator.language || navigator.languages?.[0] || 'id'
    // Contoh: 'id-ID' → 'ID', 'en-US' → 'US', 'ms-MY' → 'MY'
    const parts = lang.split('-')
    if (parts.length > 1) {
      const country = parts[1].toUpperCase()
      if (COUNTRY_CURRENCY_MAP[country]) return country
    }
    // Jika hanya 'id', 'en', 'ms' tanpa region
    if (lang.startsWith('id')) return 'ID'
    if (lang.startsWith('ms')) return 'MY'
  } catch (e) {
    // Ignore errors
  }

  // Step 3: Default Indonesia
  return 'ID'
}

export function detectLocaleFromBrowser(): string {
  const country = detectCountryFromBrowser()
  return COUNTRY_LOCALE_MAP[country] || 'id'
}

export function detectCurrencyFromBrowser(): string {
  const country = detectCountryFromBrowser()
  return COUNTRY_CURRENCY_MAP[country] || 'IDR'
}
