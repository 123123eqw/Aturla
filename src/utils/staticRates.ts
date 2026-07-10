/**
 * Kurs statis relatif terhadap IDR.
 * Update file ini 1x/bulan secara manual.
 * Cek kurs terkini di: https://www.google.com/search?q=1+USD+to+IDR
 *
 * Last updated: 2026-05-11
 */
export const RATES_FROM_IDR: Record<string, number> = {
  IDR: 1,
  USD: 0.000063,      // 1 IDR = 0.000063 USD  (~15,900 IDR/USD)
  MYR: 0.000295,      // 1 IDR = 0.000295 MYR  (~3,390 IDR/MYR)
  SGD: 0.000085,      // 1 IDR = 0.000085 SGD  (~11,750 IDR/SGD)
  GBP: 0.000050,      // 1 IDR = 0.000050 GBP  (~20,000 IDR/GBP)
  AUD: 0.000097,      // 1 IDR = 0.000097 AUD  (~10,300 IDR/AUD)
  EUR: 0.000058,      // 1 IDR = 0.000058 EUR  (~17,200 IDR/EUR)
  JPY: 0.0094,        // 1 IDR = 0.0094 JPY    (~106 IDR/JPY)
  PHP: 0.0036,        // 1 IDR = 0.0036 PHP    (~278 IDR/PHP)
  THB: 0.0023,        // 1 IDR = 0.0023 THB    (~435 IDR/THB)
  SAR: 0.000237,      // 1 IDR = 0.000237 SAR  (~4,219 IDR/SAR)
  AED: 0.000232,      // 1 IDR = 0.000232 AED  (~4,310 IDR/AED)
  INR: 0.0053,        // 1 IDR = 0.0053 INR    (~188 IDR/INR)
  CAD: 0.000086,      // 1 IDR = 0.000086 CAD  (~11,627 IDR/CAD)
  HKD: 0.000494,      // 1 IDR = 0.000494 HKD  (~2,024 IDR/HKD)
  CNY: 0.000458,      // 1 IDR = 0.000458 CNY  (~2,183 IDR/CNY)
  KRW: 0.085,         // 1 IDR = 0.085 KRW     (~11.8 IDR/KRW)
  TWD: 0.0019,        // 1 IDR = 0.0019 TWD    (~526 IDR/TWD)
  TRY: 0.0021,        // 1 IDR = 0.0021 TRY    (~476 IDR/TRY)
  RUB: 0.0055,        // 1 IDR = 0.0055 RUB    (~182 IDR/RUB)
  ZAR: 0.0011,        // 1 IDR = 0.0011 ZAR    (~909 IDR/ZAR)
  BRL: 0.00035,       // 1 IDR = 0.00035 BRL   (~2,857 IDR/BRL)
  MXN: 0.0012,        // 1 IDR = 0.0012 MXN    (~833 IDR/MXN)
  ARS: 0.065,         // 1 IDR = 0.065 ARS     (~15.4 IDR/ARS)
  CLP: 0.060,         // 1 IDR = 0.060 CLP     (~16.7 IDR/CLP)
  COP: 2.70,          // 1 IDR = 2.70 COP      (~0.37 IDR/COP)
  PEN: 0.00024,       // 1 IDR = 0.00024 PEN   (~4,167 IDR/PEN)
  EGP: 0.0031,        // 1 IDR = 0.0031 EGP    (~323 IDR/EGP)
  NGN: 0.10,          // 1 IDR = 0.10 NGN      (~10 IDR/NGN)
  KES: 0.008,         // 1 IDR = 0.008 KES     (~125 IDR/KES)
}

// Config tampilan per currency
export interface CurrencyConfig {
  symbol: string
  locale: string
  decimals: number
  name: string
}

export const CURRENCY_CONFIG: Record<string, CurrencyConfig> = {
  IDR: { symbol: 'Rp', locale: 'id-ID', decimals: 0, name: 'Rupiah' },
  USD: { symbol: '$', locale: 'en-US', decimals: 2, name: 'US Dollar' },
  MYR: { symbol: 'RM', locale: 'ms-MY', decimals: 2, name: 'Ringgit' },
  SGD: { symbol: 'S$', locale: 'en-SG', decimals: 2, name: 'S$ Dollar' },
  GBP: { symbol: '£', locale: 'en-GB', decimals: 2, name: 'Pound' },
  AUD: { symbol: 'A$', locale: 'en-AU', decimals: 2, name: 'A$ Dollar' },
  EUR: { symbol: '€', locale: 'de-DE', decimals: 2, name: 'Euro' },
  JPY: { symbol: '¥', locale: 'ja-JP', decimals: 0, name: 'Yen' },
  PHP: { symbol: '₱', locale: 'en-PH', decimals: 2, name: 'Peso' },
  THB: { symbol: '฿', locale: 'th-TH', decimals: 2, name: 'Baht' },
  SAR: { symbol: '﷼', locale: 'ar-SA', decimals: 2, name: 'Riyal' },
  AED: { symbol: 'د.إ', locale: 'ar-AE', decimals: 2, name: 'Dirham' },
  INR: { symbol: '₹', locale: 'en-IN', decimals: 2, name: 'Rupee' },
  CAD: { symbol: 'C$', locale: 'en-CA', decimals: 2, name: 'C$ Dollar' },
  HKD: { symbol: 'HK$', locale: 'zh-HK', decimals: 2, name: 'HK Dollar' },
  CNY: { symbol: '¥', locale: 'zh-CN', decimals: 2, name: 'Yuan' },
  KRW: { symbol: '₩', locale: 'ko-KR', decimals: 0, name: 'Won' },
  TWD: { symbol: 'NT$', locale: 'zh-TW', decimals: 2, name: 'NT Dollar' },
  TRY: { symbol: '₺', locale: 'tr-TR', decimals: 2, name: 'Lira' },
  RUB: { symbol: '₽', locale: 'ru-RU', decimals: 2, name: 'Ruble' },
  ZAR: { symbol: 'R', locale: 'en-ZA', decimals: 2, name: 'Rand' },
  BRL: { symbol: 'R$', locale: 'pt-BR', decimals: 2, name: 'Real' },
  MXN: { symbol: 'Mex$', locale: 'es-MX', decimals: 2, name: 'Peso' },
  ARS: { symbol: '$', locale: 'es-AR', decimals: 2, name: 'Peso' },
  CLP: { symbol: '$', locale: 'es-CL', decimals: 0, name: 'Peso' },
  COP: { symbol: '$', locale: 'es-CO', decimals: 2, name: 'Peso' },
  PEN: { symbol: 'S/', locale: 'es-PE', decimals: 2, name: 'Sol' },
  EGP: { symbol: 'E£', locale: 'ar-EG', decimals: 2, name: 'Pound' },
  NGN: { symbol: '₦', locale: 'en-NG', decimals: 2, name: 'Naira' },
  KES: { symbol: 'KSh', locale: 'en-KE', decimals: 2, name: 'Shilling' },
}

// Popular currencies for UI display (limited set for cleaner UX)
export const POPULAR_CURRENCIES = [
  { code: 'IDR', label: '🇮🇩 IDR (Rp)' },
  { code: 'USD', label: '🇺🇸 USD ($)' },
  { code: 'MYR', label: '🇲🇾 MYR (RM)' },
  { code: 'SGD', label: '🇸🇬 SGD (S$)' },
  { code: 'GBP', label: '🇬🇧 GBP (£)' },
  { code: 'AUD', label: '🇦🇺 AUD (A$)' },
  { code: 'EUR', label: '🇪🇺 EUR (€)' },
  { code: 'JPY', label: '🇯🇵 JPY (¥)' },
  { code: 'PHP', label: '🇵🇭 PHP (₱)' },
  { code: 'THB', label: '🇹🇭 THB (฿)' },
]

/**
 * CARA UPDATE KURS BULANAN:
 * 1. Buka https://www.google.com/search?q=1+IDR+to+USD
 * 2. Update angka di RATES_FROM_IDR di atas
 * 3. Update komentar tanggal "Last updated"
 * 4. Commit: "chore: update exchange rates [bulan tahun]"
 * Total waktu: ~5 menit/bulan
 */
