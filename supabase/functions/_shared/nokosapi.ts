// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

/**
 * NOKOS.CO.ID API CLIENT
 * SMS-Activate compatible REST API
 * Base URL: https://nokos.co.id/api/?action=<ACTION>
 * Auth: Header X-API-Key
 *
 * Supported actions:
 *   getBalance        → GET  { success, data: { balance } }
 *   getServices       → GET  { success, data: [{ code, name }] }
 *   getCountries      → GET  { success, data: [{ id, name, prefix }] }
 *   getPrices         → GET  ?service=wa&country=6&server=s2
 *   getAvailability   → GET  ?service=wa&country=6&server=s2
 *   getNumber         → POST body: service, country, operator?, server?
 *   getStatus         → GET  ?id=XXXX
 *   setStatus         → POST body: id, status
 *   cancelActivation  → POST body: id
 *   getHistory        → GET  ?limit=20&offset=0
 */

const NOKOS_BASE = 'https://nokos.co.id/api/'
const NOKOS_API_KEY = Deno.env.get('NOKOS_API_KEY') || '1aa95323bc50ebb0cf18ba86c0e1cecba20a4abb13cc387f341a03ec01cefdaf'

const NOKOS_HEADERS = {
  'X-API-Key': NOKOS_API_KEY,
  'Accept': 'application/json',
}

// ─── Core fetch helper ─────────────────────────────────────────────────────

export async function nokosGet(action: string, params: Record<string, string | number> = {}): Promise<any> {
  const url = new URL(NOKOS_BASE)
  url.searchParams.set('action', action)
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, String(v))
  }

  const res = await fetch(url.toString(), { headers: NOKOS_HEADERS })
  if (!res.ok) {
    const body = await res.text()
    throw new Error(`NOKOS API GET error ${res.status} [${action}]: ${body}`)
  }
  const json = await res.json()
  if (!json.success) {
    throw new Error(`NOKOS API error [${action}]: ${json.error || 'Unknown error'}`)
  }
  return json.data
}

export async function nokosPost(action: string, body: Record<string, string | number> = {}): Promise<any> {
  const url = `${NOKOS_BASE}?action=${action}`
  const form = new URLSearchParams()
  for (const [k, v] of Object.entries(body)) {
    form.set(k, String(v))
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      ...NOKOS_HEADERS,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form.toString(),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`NOKOS API POST error ${res.status} [${action}]: ${text}`)
  }
  const json = await res.json()
  if (!json.success) {
    throw new Error(`NOKOS API error [${action}]: ${json.error || 'Unknown error'}`)
  }
  return json.data
}

// ─── Typed API methods ─────────────────────────────────────────────────────

export interface NokosService {
  code: string
  name: string
}

export interface NokosCountry {
  id: number
  name: string
  prefix: string
}

export interface NokosPriceEntry {
  cost: number   // price in IDR (already IDR, not USD!)
  count: number  // stock
}

export interface NokosOrder {
  activation_id: number
  phone: string
  price: number      // IDR
  expires_at: string
}

export interface NokosStatus {
  status: 'STATUS_WAIT_CODE' | 'STATUS_OK' | 'STATUS_CANCEL' | 'STATUS_WAIT_RETRY' | string
  code?: string
  sms?: string
}

/** Get current wallet balance (in IDR) */
export async function nokosGetBalance(): Promise<number> {
  const data = await nokosGet('getBalance')
  return data.balance
}

/** Get list of all available services */
export async function nokosGetServices(): Promise<NokosService[]> {
  return nokosGet('getServices')
}

/** Get list of all supported countries */
export async function nokosGetCountries(): Promise<NokosCountry[]> {
  return nokosGet('getCountries')
}

/**
 * Get real-time price & stock for service+country+server
 * Returns: { [countryId]: { [serviceCode]: { cost: IDR, count: stock } } }
 * Pass no args to get ALL prices (bulk)
 */
export async function nokosGetPrices(
  service?: string,
  country?: number,
  server: 's1' | 's2' = 's2'
): Promise<Record<string, Record<string, NokosPriceEntry>>> {
  const params: Record<string, string | number> = { server }
  if (service) params.service = service
  if (country !== undefined) params.country = country
  return nokosGet('getPrices', params)
}

/** Check real-time availability for a service+country */
export async function nokosGetAvailability(
  service: string,
  country: number = 6,
  server: 's1' | 's2' = 's2'
): Promise<{ available: number; price: number }> {
  return nokosGet('getAvailability', { service, country, server })
}

/** Order a virtual number */
export async function nokosGetNumber(
  service: string,
  country: number = 6,
  server: 's1' | 's2' = 's2',
  operator?: string
): Promise<NokosOrder> {
  const body: Record<string, string | number> = { service, country, server }
  if (operator) body.operator = operator
  return nokosPost('getNumber', body)
}

/** Check OTP status for an activation */
export async function nokosGetStatus(activationId: number): Promise<NokosStatus> {
  return nokosGet('getStatus', { id: activationId })
}

/** Cancel activation (refund if OTP not yet received) */
export async function nokosCancelActivation(activationId: number): Promise<any> {
  return nokosPost('cancelActivation', { id: activationId })
}

/** Set activation status manually */
export async function nokosSetStatus(activationId: number, status: -1 | 3 | 6 | 8): Promise<any> {
  return nokosPost('setStatus', { id: activationId, status })
}

// ─── Price conversion helpers ──────────────────────────────────────────────
// NOKOS API already returns prices in IDR.
// We apply a markup for our selling price.

export function applyMarkup(costIDR: number): number {
  let markup: number
  if (costIDR < 1_500) markup = 2.50
  else if (costIDR < 3_000) markup = 2.00
  else if (costIDR < 5_000) markup = 1.80
  else if (costIDR < 10_000) markup = 1.60
  else if (costIDR < 20_000) markup = 1.50
  else if (costIDR < 50_000) markup = 1.40
  else markup = 1.30

  const finalPrice = Math.ceil((costIDR * markup) / 500) * 500

  // Minimum profit Rp 5.000 + safety: selalu minimal 30% di atas modal
  const withMinProfit = Math.ceil((costIDR + 5_000) / 500) * 500
  const minSafePrice = Math.ceil((costIDR * 1.30) / 500) * 500

  return Math.max(finalPrice, withMinProfit, minSafePrice)
}

// ─── Country ID → slug mapping ─────────────────────────────────────────────
// NOKOS uses numeric country IDs. We need to map them to string slugs
// for compatibility with existing nokos_catalog schema.

export const NOKOS_COUNTRY_ID_TO_SLUG: Record<number, string> = {
  6: 'indonesia',
  0: 'russia',
  187: 'usa',
  16: 'uk',
  2: 'ukraine',
  22: 'kazakhstan',
  1: 'china',
  4: 'philippines',
  11: 'myanmar',
  13: 'malaysia',
  10: 'vietnam',
  44: 'kyrgyzstan',
  15: 'israel',
  50: 'hongkong',
  9: 'cambodia',
  56: 'laos',
  42: 'austria',
  7: 'panama',
  73: 'brazil',
  43: 'germany',
  8: 'morocco',
  36: 'ireland',
  5: 'thailand',
  17: 'netherlands',
  18: 'latvia',
  3: 'pakistan',
  14: 'belarus',
  20: 'azerbaijan',
  12: 'korea',
  21: 'sweden',
  19: 'czech',
  23: 'tunisia',
  24: 'poland',
  25: 'bangladesh',
  26: 'senegal',
  27: 'turkey',
  28: 'finland',
  29: 'newzealand',
  30: 'france',
  31: 'togo',
  32: 'chad',
  33: 'iceland',
  34: 'albania',
  35: 'moldova',
  37: 'palestine',
  38: 'hungary',
  39: 'mali',
  40: 'paraguay',
  41: 'honduras',
  45: 'nicaragua',
  46: 'guatemala',
  47: 'uae',
  48: 'bolivia',
  49: 'algeria',
  51: 'portugal',
  52: 'japan',
  53: 'rwanda',
  54: 'italy',
  55: 'nigeria',
  57: 'saudiarabia',
  58: 'mexico',
  59: 'venezuela',
  60: 'ghana',
  61: 'romania',
  62: 'cameroon',
  63: 'spain',
  64: 'guinea',
  65: 'liberia',
  66: 'uganda',
  67: 'mauritania',
  68: 'sudan',
  69: 'nepal',
  70: 'tajikistan',
  71: 'zimbabwe',
  72: 'chile',
  74: 'congo',
  75: 'greece',
  76: 'uruguay',
  77: 'iraq',
  78: 'mauritius',
  79: 'armenia',
  80: 'malawi',
  81: 'bulgaria',
  82: 'zambia',
  83: 'estonia',
  84: 'oman',
  85: 'dominican',
  86: 'cuba',
  87: 'southafrica',
  88: 'kenya',
  89: 'ecuador',
  90: 'australia',
  91: 'taiwan',
  92: 'macedonia',
  93: 'singapore',
  94: 'brunei',
  95: 'mozambique',
  96: 'somalia',
  97: 'peru',
  98: 'mongolia',
  99: 'jordan',
  100: 'colombia',
  101: 'gabon',
  102: 'switzerland',
  103: 'bhutan',
  104: 'norway',
  105: 'kuwait',
  106: 'qatar',
  107: 'canada',
  108: 'argentina',
  109: 'india',
  110: 'denmark',
  111: 'srilanka',
  112: 'elsalvador',
  113: 'costarica',
  114: 'serbia',
  115: 'croatia',
  116: 'lithuania',
  117: 'georgia',
  118: 'uzbekistan',
  119: 'afghanistan',
  120: 'haiti',
  121: 'jamaica',
  122: 'suriname',
  123: 'guyana',
  124: 'belize',
  125: 'bahamas',
  126: 'aruba',
  127: 'seychelles',
  128: 'comoros',
  129: 'djibouti',
  130: 'guadeloupe',
  131: 'montenegro',
  132: 'samoa',
  133: 'solomonislands',
  134: 'ethiopia',
  135: 'madagascar',
  136: 'botswana',
  137: 'angola',
  138: 'benin',
  139: 'burkinafaso',
  140: 'capeverde',
  141: 'ivorycoast',
  142: 'eritrea',
  143: 'gambia',
  144: 'lesotho',
  145: 'libya',
  146: 'namibia',
  147: 'niger',
  148: 'sierraleone',
  149: 'swaziland',
  150: 'turkmenistan',
  151: 'tanzania',
  152: 'macao',
}

// Build reverse map: slug → country ID
export const NOKOS_SLUG_TO_COUNTRY_ID: Record<string, number> = Object.fromEntries(
  Object.entries(NOKOS_COUNTRY_ID_TO_SLUG).map(([id, slug]) => [slug, Number(id)])
)

// ─── Service code → slug mapping ──────────────────────────────────────────
// NOKOS uses short codes (wa, tg, oi) which map to 5SIM-style slugs
// kept for compatibility with existing nokos_catalog.product column

export const NOKOS_SERVICE_CODE_MAP: Record<string, string> = {
  wa: 'whatsapp',
  tg: 'telegram',
  oi: 'tinder',
  go: 'google',
  fb: 'facebook',
  ig: 'instagram',
  tw: 'twitter',
  tt: 'tiktok',
  sc: 'snapchat',
  dc: 'discord',
  li: 'linkedin',
  am: 'amazon',
  nf: 'netflix',
  sp: 'spotify',
  ap: 'apple',
  ms: 'microsoft',
  bn: 'binance',
  bb: 'bybit',
  cb: 'coinbase',
  ln: 'line',
  vb: 'viber',
  wc: 'wechat',
  st: 'steam',
  ep: 'epicgames',
  sh: 'shopee',
  tp: 'tokopedia',
  lz: 'lazada',
  gr: 'grab',
  gj: 'gojek',
  ov: 'ovo',
  da: 'dana',
  yt: 'youtube',
  mg: 'mail',
  yh: 'yahoo',
  eb: 'ebay',
  ab: 'airbnb',
  ub: 'uber',
  kk: 'kakao',
  zl: 'zalo',
  bd: 'baidu',
  al: 'alibaba',
}

export function nokosCodeToSlug(code: string): string {
  return NOKOS_SERVICE_CODE_MAP[code.toLowerCase()] || code.toLowerCase()
}

export function slugToNokosCode(slug: string): string | null {
  for (const [code, s] of Object.entries(NOKOS_SERVICE_CODE_MAP)) {
    if (s === slug) return code
  }
  return null
}
