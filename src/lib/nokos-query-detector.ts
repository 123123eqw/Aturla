/**
 * nokos-query-detector
 *
 * Detects whether a search query relates to Nokos (virtual number / OTP).
 * Used in admin analytics to smart-route zero-result queries to /nokos
 * instead of /admin/products, and in search to surface nokos results.
 */

// ── Known app names that live in nokos_catalog ─────────────────────────────
const NOKOS_APP_KEYWORDS = new Set([
  // Messaging
  'whatsapp', 'wa', 'wh', 'telegram', 'viber', 'line', 'wechat', 'signal',
  'kakaotalk', 'zalo', 'imo', 'discord',
  // Social
  'instagram', 'facebook', 'twitter', 'tiktok', 'snapchat', 'linkedin',
  'youtube', 'reddit', 'pinterest', 'vk', 'okru', 'threads',
  // E-Commerce
  'shopee', 'shoope', 'shope', 'tokopedia', 'lazada', 'bukalapak',
  'amazon', 'ebay', 'aliexpress', 'alibaba', 'taobao',
  // Streaming
  'netflix', 'spotify', 'disney', 'hulu', 'twitch',
  // Crypto & Finance
  'binance', 'bybit', 'coinbase', 'paypal', 'skrill', 'ovo', 'dana', 'gopay',
  // Ride / Food
  'gojek', 'grab', 'uber', 'gofood', 'grabfood',
  // Dating
  'tinder', 'bumble', 'hinge', 'badoo',
  // Google / MS / Apple
  'google', 'microsoft', 'apple', 'yahoo', 'outlook', 'yandex',
  // Gaming
  'steam', 'epicgames', 'blizzard', 'roblox',
  // AI / Productivity
  'chatgpt', 'openai', 'claude', 'gemini',
])

// ── Generic nokos trigger words ────────────────────────────────────────────
const NOKOS_TRIGGER_WORDS = [
  'nokos', 'noko', 'nomor', 'nom', 'virtual', 'otp', 'sms', 'verif',
  'nomor kosong', 'no hp', 'no telp',
]

/**
 * Returns true if the query is related to Nokos (virtual number / OTP).
 * Checks exact starts-with match against known app names and trigger words.
 */
export function isNokosQuery(query: string): boolean {
  if (!query) return false
  const q = query.trim().toLowerCase()
  if (q.length < 2) return false

  // Check trigger words
  if (NOKOS_TRIGGER_WORDS.some((kw) => q.includes(kw))) return true

  // Check app name prefix match (e.g. "wh" → whatsapp, "shop" → shopee)
  for (const app of NOKOS_APP_KEYWORDS) {
    if (app.startsWith(q) || q.startsWith(app)) return true
    if (q.includes(app) || app.includes(q)) return true
  }

  return false
}

/**
 * Returns the smart action link for a zero-result query.
 * Nokos queries → /nokos/apps?q=...
 * Everything else → /admin/products (to add the product)
 */
export function getZeroResultActionLink(query: string): {
  href: string
  label: string
  isNokos: boolean
} {
  if (isNokosQuery(query)) {
    return {
      href: `/nokos/apps?q=${encodeURIComponent(query)}`,
      label: 'Lihat di Nokos',
      isNokos: true,
    }
  }
  return {
    href: `/admin/products?q=${encodeURIComponent(query)}`,
    label: 'Tambah produk',
    isNokos: false,
  }
}
