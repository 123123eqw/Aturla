/**
 * nokos-api.ts
 *
 * Client-side API helper untuk fitur Virtual Number (Nokos).
 *
 * ─── PENTING ─────────────────────────────────────────────────────────────────
 * Semua query catalog (countries, apps, services, operators, products) TIDAK
 * boleh langsung hit Supabase dari browser. Alasannya:
 *   1. CORS — Supabase REST tidak izinkan cross-origin request tanpa konfigurasi.
 *   2. 503   — Supabase free-tier bisa di-pause dan return 503.
 *   3. Key leak — anon key terekspos di browser.
 *
 * Solusi: semua catalog query → /api/nokos/catalog (server-side proxy).
 *
 * Satu-satunya yang tetap pakai supabase.functions.invoke() adalah:
 *   - createOrder, checkOrder, cancelOrder (Edge Functions, sudah aman di server)
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { supabase } from '@/lib/supabase'
import type { NokosOrder, CountryOption, OperatorOption, ProductOption } from '../types/nokos.types'

// ─── Service Icon Map ─────────────────────────────────────────────────────────
const SERVICE_ICONS: Record<string, string> = {
  // Messaging
  whatsapp: 'https://img.icons8.com/color/96/whatsapp.png',
  telegram: 'https://img.icons8.com/color/96/telegram-app.png',
  viber: 'https://img.icons8.com/color/96/viber.png',
  line: 'https://img.icons8.com/color/96/line-me.png',
  wechat: 'https://img.icons8.com/color/96/wechat.png',
  signal: 'https://img.icons8.com/color/96/signal-app.png',
  kakaotalk: 'https://img.icons8.com/color/96/kakaotalk.png',
  zalo: 'https://img.icons8.com/color/96/zalo.png',
  imo: 'https://img.icons8.com/color/96/video-call.png',
  icq: 'https://img.icons8.com/color/96/icq.png',

  // Social Media
  facebook: 'https://img.icons8.com/color/96/facebook-new.png',
  instagram: 'https://img.icons8.com/color/96/instagram-new.png',
  twitter: 'https://img.icons8.com/color/96/twitter--v1.png',
  tiktok: 'https://img.icons8.com/color/96/tiktok--v1.png',
  youtube: 'https://img.icons8.com/color/96/youtube-play.png',
  linkedin: 'https://img.icons8.com/color/96/linkedin.png',
  snapchat: 'https://img.icons8.com/color/96/snapchat.png',
  pinterest: 'https://img.icons8.com/color/96/pinterest.png',
  reddit: 'https://img.icons8.com/color/96/reddit.png',
  discord: 'https://img.icons8.com/color/96/discord-logo.png',
  threads: 'https://img.icons8.com/color/96/threads.png',
  quora: 'https://img.icons8.com/color/96/quora.png',
  tumblr: 'https://img.icons8.com/color/96/tumblr.png',
  weibo: 'https://img.icons8.com/color/96/weibo.png',
  xiaohongshu: 'https://img.icons8.com/color/96/xiaohongshu.png',

  // Google / Microsoft / Apple
  google: 'https://img.icons8.com/color/96/google-logo.png',
  microsoft: 'https://img.icons8.com/color/96/microsoft.png',
  apple: 'https://img.icons8.com/ios-filled/96/mac-os.png',
  yahoo: 'https://img.icons8.com/color/96/yahoo.png',
  outlook: 'https://img.icons8.com/color/96/microsoft-outlook-2019.png',
  gmail: 'https://img.icons8.com/color/96/gmail.png',
  protonmail: 'https://img.icons8.com/color/96/protonmail.png',
  proton: 'https://img.icons8.com/color/96/protonmail.png',

  // E-Commerce
  shopee: 'https://img.icons8.com/color/96/shopee.png',
  tokopedia: 'https://img.icons8.com/color/96/tokopedia.png',
  lazada: 'https://img.icons8.com/color/96/lazada.png',
  amazon: 'https://img.icons8.com/color/96/amazon.png',
  ebay: 'https://img.icons8.com/color/96/ebay.png',
  alibaba: 'https://img.icons8.com/color/96/alibaba.png',
  taobao: 'https://img.icons8.com/color/96/taobao.png',
  aliexpress: 'https://img.icons8.com/color/96/aliexpress.png',
  bukalapak: 'https://img.icons8.com/color/96/bukalapak.png',
  blibli: 'https://img.icons8.com/color/96/blibli.png',
  ozon: 'https://img.icons8.com/color/96/ozon.png',

  // Ride & Food
  grab: 'https://img.icons8.com/color/96/grab.png',
  gojek: 'https://img.icons8.com/color/96/gojek.png',
  uber: 'https://img.icons8.com/color/96/uber.png',
  foodpanda: 'https://img.icons8.com/color/96/foodpanda.png',
  airbnb: 'https://img.icons8.com/color/96/airbnb.png',
  lyft: 'https://img.icons8.com/color/96/lyft.png',

  // Streaming & Gaming
  netflix: 'https://img.icons8.com/color/96/netflix.png',
  spotify: 'https://img.icons8.com/color/96/spotify--v1.png',
  steam: 'https://img.icons8.com/color/96/steam.png',
  epicgames: 'https://img.icons8.com/ios-filled/96/epic-games.png',
  twitch: 'https://img.icons8.com/color/96/twitch.png',
  disney: 'https://img.icons8.com/color/96/disney-plus.png',
  hbomax: 'https://img.icons8.com/color/96/hbo-max.png',
  roblox: 'https://img.icons8.com/color/96/roblox.png',
  pubg: 'https://img.icons8.com/color/96/pubg.png',
  mobilelegends: 'https://img.icons8.com/color/96/mobile-legends.png',
  playstation: 'https://img.icons8.com/color/96/playstation.png',
  xbox: 'https://img.icons8.com/color/96/xbox.png',
  nintendo: 'https://img.icons8.com/color/96/nintendo.png',

  // Finance & Crypto
  binance: 'https://img.icons8.com/color/96/binance.png',
  coinbase: 'https://img.icons8.com/color/96/coinbase.png',
  bybit: 'https://img.icons8.com/color/96/cryptocurrency.png',
  okx: 'https://img.icons8.com/color/96/cryptocurrency.png',
  kucoin: 'https://img.icons8.com/color/96/cryptocurrency.png',
  paypal: 'https://img.icons8.com/color/96/paypal.png',
  skrill: 'https://img.icons8.com/color/96/skrill.png',
  ovo: 'https://img.icons8.com/color/96/ovo.png',
  dana: 'https://img.icons8.com/color/96/dana.png',
  gopay: 'https://img.icons8.com/color/96/gopay.png',
  cashapp: 'https://img.icons8.com/color/96/cash-app.png',
  wise: 'https://img.icons8.com/color/96/wise.png',
  revolut: 'https://img.icons8.com/color/96/revolut.png',

  // Dating
  tinder: 'https://img.icons8.com/color/96/tinder.png',
  bumble: 'https://img.icons8.com/color/96/bumble.png',
  badoo: 'https://img.icons8.com/color/96/badoo.png',
  hinge: 'https://img.icons8.com/color/96/hinge.png',

  // Productivity
  zoom: 'https://img.icons8.com/color/96/zoom.png',
  slack: 'https://img.icons8.com/color/96/slack.png',
  dropbox: 'https://img.icons8.com/color/96/dropbox.png',
  notion: 'https://img.icons8.com/color/96/notion.png',
  github: 'https://img.icons8.com/color/96/github.png',
  chatgpt: 'https://img.icons8.com/color/96/chatgpt.png',
  openai: 'https://img.icons8.com/color/96/chatgpt.png',

  // Other
  mailru: 'https://img.icons8.com/color/96/mail-ru.png',
  yandex: 'https://img.icons8.com/color/96/yandex.png',
  naver: 'https://img.icons8.com/color/96/naver.png',
  vk: 'https://img.icons8.com/color/96/vk.png',
  okru: 'https://img.icons8.com/color/96/odnoklassniki.png',
}

const GENERIC_ICON = 'https://img.icons8.com/color/96/smartphone.png'

// App slug → website domain untuk Google Favicon CDN
const SLUG_TO_DOMAIN: Record<string, string> = {
  whatsapp: 'whatsapp.com', telegram: 'telegram.org', google: 'google.com',
  facebook: 'facebook.com', instagram: 'instagram.com', twitter: 'twitter.com',
  tiktok: 'tiktok.com', snapchat: 'snapchat.com', discord: 'discord.com',
  linkedin: 'linkedin.com', youtube: 'youtube.com', reddit: 'reddit.com',
  pinterest: 'pinterest.com', spotify: 'spotify.com', netflix: 'netflix.com',
  amazon: 'amazon.com', ebay: 'ebay.com', shopee: 'shopee.com',
  tokopedia: 'tokopedia.com', lazada: 'lazada.com', grab: 'grab.com',
  gojek: 'gojek.com', ovo: 'ovo.id', dana: 'dana.id', gopay: 'gopay.id',
  steam: 'steampowered.com', epicgames: 'epicgames.com', roblox: 'roblox.com',
  binance: 'binance.com', coinbase: 'coinbase.com', bybit: 'bybit.com',
  okx: 'okx.com', kraken: 'kraken.com', kucoin: 'kucoin.com',
  paypal: 'paypal.com', wise: 'wise.com', revolut: 'revolut.com',
  apple: 'apple.com', microsoft: 'microsoft.com', google_voice: 'voice.google.com',
  line: 'line.me', viber: 'viber.com', wechat: 'wechat.com',
  signal: 'signal.org', kakaotalk: 'kakaotalk.com', zalo: 'zalo.me',
  tinder: 'tinder.com', bumble: 'bumble.com', badoo: 'badoo.com',
  hinge: 'hinge.co', airbnb: 'airbnb.com', uber: 'uber.com',
  lyft: 'lyft.com', doordash: 'doordash.com', ubereats: 'ubereats.com',
  foodpanda: 'foodpanda.com', zoom: 'zoom.us', slack: 'slack.com',
  notion: 'notion.so', dropbox: 'dropbox.com', github: 'github.com',
  gitlab: 'gitlab.com', twitter_x: 'x.com', threads: 'threads.net',
  bluesky: 'bsky.app', twitch: 'twitch.tv', yahoo: 'yahoo.com',
  yandex: 'yandex.com', vk: 'vk.com', ok: 'ok.ru', mailru: 'mail.ru',
  aliexpress: 'aliexpress.com', alibaba: 'alibaba.com', taobao: 'taobao.com',
  jd: 'jd.com', pinduoduo: 'pinduoduo.com', shein: 'shein.com',
  walmart: 'walmart.com', target: 'target.com', bestbuy: 'bestbuy.com',
  etsy: 'etsy.com', mercado: 'mercadolibre.com', olx: 'olx.com',
  avito: 'avito.ru', ozon: 'ozon.ru', blibli: 'blibli.com',
  bukalapak: 'bukalapak.com', carousell: 'carousell.com',
  playstation: 'playstation.com', xbox: 'xbox.com', nintendo: 'nintendo.com',
  ea: 'ea.com', ubisoft: 'ubisoft.com', activision: 'activision.com',
  pubg: 'pubg.com', mobilelegends: 'mobilelegends.com',
  garena: 'garena.com', supercell: 'supercell.com',
  netflix_logo: 'netflix.com', disneyplus: 'disneyplus.com',
  hbo: 'hbomax.com', hulu: 'hulu.com', paramount: 'paramountplus.com',
  deezer: 'deezer.com', tidal: 'tidal.com', soundcloud: 'soundcloud.com',
  duolingo: 'duolingo.com', coursera: 'coursera.org', udemy: 'udemy.com',
  protonmail: 'proton.me', proton: 'proton.me',
  outlook: 'outlook.com', gmail: 'gmail.com',
  fitbit: 'fitbit.com', strava: 'strava.com', nike: 'nike.com',
  adidas: 'adidas.com', samsung: 'samsung.com', xiaomi: 'mi.com',
  huawei: 'huawei.com', oneplus: 'oneplus.com',
  flipkart: 'flipkart.com', swiggy: 'swiggy.com', zomato: 'zomato.com',
  paytm: 'paytm.com', phonepe: 'phonepe.com', googlepay: 'pay.google.com',
  applepay: 'apple.com', samsungpay: 'samsung.com',
  '1win': '1win.com', '1xbet': '1xbet.com', bet365: 'bet365.com',
  betway: 'betway.com', draftkings: 'draftkings.com',
  coinex: 'coinex.com', gate: 'gate.io', bitget: 'bitget.com',
  mexc: 'mexc.com', htx: 'htx.com', bingx: 'bingx.com',
  naver: 'naver.com', kakao: 'kakaocorp.com', daum: 'daum.net',
  weibo: 'weibo.com', baidu: 'baidu.com', douyin: 'douyin.com',
  kuaishou: 'kuaishou.com', bilibili: 'bilibili.com', zhihu: 'zhihu.com',
  momo: 'immomo.com', tantan: 'tantanapp.com',
}

/** Proxy an external image URL through our API to avoid hotlink blocking */
export function proxyImg(url: string): string {
  if (!url || url.startsWith('/') || url.startsWith('data:')) return url
  return `/api/image-proxy?url=${encodeURIComponent(url)}`
}

/**
 * Get icon URL for a service/app slug.
 *
 * Priority:
 * 1. icons8 map — curated high-quality icons untuk apps populer
 * 2. Google Favicon CDN via domain map — cover 100+ apps lainnya
 * 3. Google Favicon CDN via slug-as-domain guess
 * 4. Generic smartphone icon
 */
export function getServiceIcon(service: string): string {
  if (!service) return proxyImg(GENERIC_ICON)

  const key = service.toLowerCase().trim()
  const normalized = key.replace(/[_\-\s'.]/g, '')

  // 1. Curated icons8 map
  if (SERVICE_ICONS[key]) return proxyImg(SERVICE_ICONS[key])
  if (SERVICE_ICONS[normalized]) return proxyImg(SERVICE_ICONS[normalized])
  for (const [iconKey, iconUrl] of Object.entries(SERVICE_ICONS)) {
    if (normalized.includes(iconKey) || iconKey.includes(normalized)) {
      return proxyImg(iconUrl)
    }
  }

  // 2. Google Favicon CDN via domain map
  const domain = SLUG_TO_DOMAIN[key] || SLUG_TO_DOMAIN[normalized]
  if (domain) {
    return proxyImg(`https://www.google.com/s2/favicons?domain=${domain}&sz=96`)
  }

  // 3. Guess domain dari slug (e.g. "binance" → "binance.com")
  if (key.length > 2 && !key.includes(' ')) {
    return proxyImg(`https://www.google.com/s2/favicons?domain=${key}.com&sz=96`)
  }

  // 4. Fallback generic
  return proxyImg(GENERIC_ICON)
}

// ─── Product names ────────────────────────────────────────────────────────────
const PRODUCT_NAMES: Record<string, string> = {
  whatsapp: 'WhatsApp', telegram: 'Telegram', google: 'Google',
  instagram: 'Instagram', facebook: 'Facebook', twitter: 'Twitter / X',
  tiktok: 'TikTok', snapchat: 'Snapchat', discord: 'Discord',
  linkedin: 'LinkedIn', shopee: 'Shopee', tokopedia: 'Tokopedia',
  lazada: 'Lazada', bukalapak: 'Bukalapak', blibli: 'Blibli',
  gojek: 'GoJek', grab: 'Grab', ovo: 'OVO', dana: 'DANA',
  steam: 'Steam', epicgames: 'Epic Games', amazon: 'Amazon',
  netflix: 'Netflix', spotify: 'Spotify', apple: 'Apple',
  microsoft: 'Microsoft', binance: 'Binance', bybit: 'Bybit',
  coinbase: 'Coinbase', line: 'Line', viber: 'Viber',
  wechat: 'WeChat', yahoo: 'Yahoo', airbnb: 'Airbnb',
  ebay: 'eBay', uber: 'Uber', tinder: 'Tinder', zalo: 'Zalo',
  paypal: 'PayPal', skrill: 'Skrill', paysafecard: 'Paysafecard',
  youtube: 'YouTube', twitch: 'Twitch', reddit: 'Reddit',
  pinterest: 'Pinterest', bumble: 'Bumble', hinge: 'Hinge',
  badoo: 'Badoo', okru: 'OK.ru', yandex: 'Yandex',
  mailru: 'Mail.ru', vk: 'VK', chatgpt: 'ChatGPT', openai: 'OpenAI',
}

const POPULAR_APPS = [
  'whatsapp', 'telegram', 'google', 'facebook', 'instagram', 'tiktok', 'twitter',
  'discord', 'netflix', 'spotify', 'binance', 'amazon', 'apple', 'microsoft', 'steam',
  'shopee', 'tokopedia', 'grab', 'gojek', 'ovo', 'dana', 'bybit', 'coinbase', 'snapchat', 'linkedin',
]

function getProductName(product: string): string {
  if (!product) return ''
  return PRODUCT_NAMES[product.toLowerCase()] || product.charAt(0).toUpperCase() + product.slice(1)
}

function getProductIcon(product: string): string {
  // Gunakan getServiceIcon yang sudah punya Google Favicon CDN fallback
  return getServiceIcon(product)
}

export function getCountryFlag(countryCode: string): string {
  if (!countryCode || countryCode.length < 2) return proxyImg('https://flagcdn.com/w40/xx.png')
  return proxyImg(`https://flagcdn.com/w40/${countryCode.slice(0, 2).toLowerCase()}.png`)
}

// ─── Operator display names ───────────────────────────────────────────────────
export function getOperatorDisplayName(operatorValue: string): string {
  if (!operatorValue) return operatorValue
  if (operatorValue === 'nokos:s2') return '🟢 NOKOS Server Plus'
  if (operatorValue === 'nokos:s1') return '🔵 NOKOS Server Express'
  if (operatorValue.startsWith('nokos:')) {
    return `NOKOS ${operatorValue.replace('nokos:', '').toUpperCase()}`
  }
  if (operatorValue.toLowerCase().startsWith('virtual')) {
    const match = operatorValue.match(/virtual(\d*)/i)
    if (match) {
      const number = match[1]
      return number ? `Zux ${number}` : 'Zux'
    }
  }
  return operatorValue
}

// ─── API Proxy Helper ─────────────────────────────────────────────────────────

/**
 * Fetch from /api/nokos/catalog with a mode and optional params.
 * Always returns an array (empty on failure) — never throws.
 */
async function fetchCatalog<T = any>(
  mode: string,
  params: Record<string, string> = {},
  timeoutMs = 15000
): Promise<T[]> {
  const qs = new URLSearchParams({ mode, ...params }).toString()
  const url = `/api/nokos/catalog?${qs}`

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    clearTimeout(timeout)

    if (!res.ok) {
      console.warn(`[nokos-api] ${mode} returned ${res.status}`)
      return []
    }

    const json = await res.json()
    return Array.isArray(json?.data) ? (json.data as T[]) : []
  } catch (err: any) {
    clearTimeout(timeout)
    if (err?.name !== 'AbortError') {
      console.warn(`[nokos-api] fetchCatalog(${mode}) failed:`, err?.message)
    }
    return []
  }
}

// ─── Edge Function Helper (for order operations) ─────────────────────────────
async function invokeFunction(name: string, body: object, timeoutMs = 30000) {
  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => reject({ error: `Request timeout - ${name} took too long` }), timeoutMs)
  })

  try {
    const invokePromise = supabase.functions.invoke(name, { body })
    const result = await Promise.race([invokePromise, timeoutPromise]) as { data?: any; error?: any }

    if (result.error) {
      let errorMsg = `Gagal memanggil fungsi ${name}`
      try {
        if (result.error.context) {
          const responseBody = await result.error.context.json()
          if (responseBody?.error) errorMsg = responseBody.error
        } else if (result.error.message && !result.error.message.includes('non-2xx')) {
          errorMsg = result.error.message
        }
      } catch {
        if (result.error.message && !result.error.message.includes('non-2xx')) {
          errorMsg = result.error.message
        }
      }
      throw { error: errorMsg }
    }
    if (result.data?.error) throw { error: result.data.error }
    return result.data
  } catch (error: any) {
    console.error(`[nokos-api] ${name} failed:`, error)
    if (error?.error) throw error
    throw { error: error.message || `Gagal memanggil fungsi ${name}` }
  }
}

// ─── nokosApi ─────────────────────────────────────────────────────────────────
export const nokosApi = {
  /**
   * Get all available countries.
   * Uses /api/nokos/catalog?mode=countries (server-side, no CORS issues).
   */
  getCountries: async (): Promise<CountryOption[]> => {
    const { COUNTRY_MAP, getCodeForCountry } = await import('@/utils/nokosCountryMap')
    const countries = await fetchCatalog<string>('countries')

    return countries
      .map((country) => {
        const info = COUNTRY_MAP[country]
        const code = getCodeForCountry(country)
        const display = info?.display || country.charAt(0).toUpperCase() + country.slice(1)
        const flag = info?.flag || proxyImg(`https://flagcdn.com/w40/${code}.png`)
        return {
          value: country,
          display,
          flag,
          code,
          priority: info?.priority ?? 999,
          product_count: 0,
        }
      })
      .sort((a, b) => a.priority - b.priority)
  },

  /**
   * Get all unique app slugs (for "Pilih Aplikasi" dropdown).
   * Uses /api/nokos/catalog?mode=apps — queries BOTH catalog tables server-side.
   */
  getApps: async (): Promise<Array<{ value: string; label: string }>> => {
    const apps = await fetchCatalog<string>('apps')

    return apps
      .map((product) => ({
        value: product,
        label: getProductName(product),
      }))
      .sort((a, b) => {
        const ai = POPULAR_APPS.indexOf(a.value)
        const bi = POPULAR_APPS.indexOf(b.value)
        if (ai !== -1 && bi !== -1) return ai - bi
        if (ai !== -1) return -1
        if (bi !== -1) return 1
        return a.label.localeCompare(b.label)
      })
  },

  /**
   * Countries that have a specific app.
   * /api/nokos/catalog?mode=countries_for_app&product=whatsapp
   */
  getCountriesForApp: async (app: string): Promise<CountryOption[]> => {
    const { COUNTRY_MAP, getCodeForCountry } = await import('@/utils/nokosCountryMap')
    const countries = await fetchCatalog<string>('countries_for_app', { product: app })

    return countries
      .map((country) => {
        const info = COUNTRY_MAP[country]
        const code = getCodeForCountry(country)
        const display = info?.display || country.charAt(0).toUpperCase() + country.slice(1)
        const flag = info?.flag || proxyImg(`https://flagcdn.com/w40/${code}.png`)
        return {
          value: country,
          display,
          flag,
          code,
          priority: info?.priority ?? 999,
          product_count: 0,
        }
      })
      .sort((a, b) => a.priority - b.priority)
  },

  /**
   * Services + operators for a country + app.
   * /api/nokos/catalog?mode=services&country=indonesia&product=whatsapp
   * Returns merged 5SIM + NOKOS.ID data untuk 1 app spesifik.
   * Jauh lebih cepat dari fetch semua 700+ apps.
   */
  getServices: async (country: string, product?: string): Promise<Array<{
    value: string
    label: string
    icon: string
    operators: Array<{
      value: string
      name: string
      stock: number
      price_idr: number
      rate: number | null
    }>
    totalStock: number
  }>> => {
    const params: Record<string, string> = { country }
    if (product) params.product = product

    const rows = await fetchCatalog<{
      value: string
      totalStock: number
      operators: Array<{ value: string; price_idr: number; stock: number; provider: string }>
    }>('services', params)

    return rows.map((r) => ({
      value: r.value,
      label: getProductName(r.value),
      icon: getProductIcon(r.value),
      totalStock: r.totalStock,
      operators: (r.operators || []).map((op) => ({
        value: op.value,
        name: getOperatorDisplayName(op.value),
        stock: op.stock,
        price_idr: op.price_idr,
        rate: null,
      })),
    }))
  },

  /**
   * Operator list for a country (merged from 5SIM + NOKOS.ID).
   * /api/nokos/catalog?mode=operators&country=indonesia
   */
  getOperators: async (country: string): Promise<OperatorOption[]> => {
    const rows = await fetchCatalog<{
      value: string
      totalStock: number
      productCount: number
      provider: string
    }>('operators', { country })

    return rows.map((r) => ({
      value: r.value,
      label: getOperatorDisplayName(r.value),
      totalStock: r.totalStock,
      productCount: r.productCount,
      provider: r.provider,
    }))
  },

  /**
   * Products for a country + operator.
   * /api/nokos/catalog?mode=products&country=indonesia&operator=virtual
   */
  getProducts: async (country: string, operator: string): Promise<ProductOption[]> => {
    const rows = await fetchCatalog<{ value: string; price_idr: number; stock: number }>(
      'products',
      { country, operator }
    )

    return rows.map((r) => ({
      value: r.value,
      label: getProductName(r.value),
      price_idr: r.price_idr,
      stock: r.stock,
    }))
  },

  searchProducts: (q: string): Promise<any[]> =>
    invokeFunction('nokos-get-options', { mode: 'search', q })
      .then(r => r.data),

  /**
   * Create order — routes to the correct Edge Function based on operator prefix.
   *   nokos:s2 / nokos:s1 → nokosapi-create-order  (NOKOS.CO.ID)
   *   everything else     → nokos-create-order      (5SIM)
   */
  createOrder: (country: string, operator: string, product: string): Promise<NokosOrder> => {
    if (operator.startsWith('nokos:')) {
      const server = operator.replace('nokos:', '')
      return invokeFunction('nokosapi-create-order', { country, product, server }, 45000)
        .then(r => {
          const d = r.data
          return {
            ...d,
            id: d.id,
            upstream_id: d.activation_id,
            phone: d.phone,
            service: d.service,
            country: d.country,
            operator: operator,
            status: d.status,
            price_idr: d.price_idr,
            otp: d.otp ?? null,
            sms_text: d.sms_text ?? null,
            expires_at: d.expires_at,
            _provider: 'nokosapi',
          } as NokosOrder
        })
    }
    return invokeFunction('nokos-create-order', { country, operator, product }, 45000)
      .then(r => ({ ...r.data, _provider: '5sim' } as NokosOrder))
  },

  /**
   * Check order status — routes based on provider tag.
   */
  checkOrder: (order_id: string, provider?: string): Promise<NokosOrder> => {
    if (provider === 'nokosapi') {
      return invokeFunction('nokosapi-check-order', { order_id })
        .then(r => ({ ...r.data, _provider: 'nokosapi' } as NokosOrder))
    }
    return invokeFunction('nokos-check-order', { order_id })
      .then(r => r.data as NokosOrder)
  },

  cancelOrder: (order_id: string, provider?: string): Promise<{ success: boolean; refunded: number }> => {
    if (provider === 'nokosapi') {
      return invokeFunction('nokosapi-cancel-order', { order_id })
        .then(r => r.data)
    }
    return invokeFunction('nokos-cancel-order', { order_id })
      .then(r => r.data)
  },
}
