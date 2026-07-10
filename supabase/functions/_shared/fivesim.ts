// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

/*
 * 5SIM API CLIENT
 * Base URL: https://5sim.net/v1
 * Auth: Authorization: Bearer {FIVESIM_API_KEY}
 * Accept: application/json
 *
 * VERIFIED RESPONSE STRUCTURES FROM OFFICIAL DOCS:
 *
 * GET /guest/prices
 * → { [country]: { [product]: { [operator]: { cost: number, count: number, rate: number } } } }
 * cost = price in USD (float), count = stock, rate = delivery %
 *
 * GET /guest/prices?country=indonesia
 * → same structure but only for that country
 *
 * GET /guest/prices?product=whatsapp
 * → { [product]: { [country]: { [operator]: { cost, count, rate } } } }
 *
 * GET /guest/prices?country=indonesia&product=whatsapp
 * → { [country]: { [product]: { [operator]: { cost, count, rate } } } }
 *
 * GET /guest/products/{country}/{operator}
 * → { [product]: { Category: "activation"|"hosting", Qty: number, Price: number } }
 *
 * GET /guest/countries
 * → { [country_key]: { iso: object, prefix: object, text_en: string, ...operators } }
 *
 * GET /user/buy/activation/{country}/{operator}/{product}
 * → { id: number, phone: string, operator: string, product: string,
 *     price: number, status: "PENDING", expires: string, sms: null,
 *     created_at: string, country: string }
 *
 * GET /user/check/{id}
 * → { id, phone, product, price, status, expires, sms: [{
 *       created_at, date, sender, text, code  ← OTP IS IN .code
 *     }], country }
 *   status values: PENDING | RECEIVED | CANCELED | TIMEOUT | FINISHED | BANNED
 *
 * GET /user/cancel/{id}
 * → same structure as check, status becomes CANCELED
 *
 * GET /user/finish/{id}
 * → same structure, status becomes FINISHED
 */

const FIVESIM_BASE = 'https://5sim.net/v1'
const API_KEY = Deno.env.get('FIVESIM_API_KEY')!

const headers = {
  'Authorization': `Bearer ${API_KEY}`,
  'Accept': 'application/json',
}

export async function fivesimFetch(path: string) {
  const res = await fetch(`${FIVESIM_BASE}${path}`, { headers })
  if (!res.ok) {
    const body = await res.text()
    throw new Error(`5SIM API error ${res.status}: ${body}`)
  }
  return res.json()
}

// Price conversion: cost (USD) → IDR with tiered markup
// cost field from 5SIM is in USD
// IMPORTANT: Kurs harus selalu di-update mengikuti kurs real + buffer
// Kurs real Juni 2026 ~16,500. Kita pakai 18,000 sebagai buffer aman.
const IDR_RATE = 18000 // 1 USD = 18,000 IDR (kurs + buffer proteksi rugi)
const MIN_SELLING_IDR = 2000  // harga jual minimum absolut

export function toIDR(costUSD: number): number {
  if (!costUSD || costUSD <= 0) return MIN_SELLING_IDR

  const baseIDR = costUSD * IDR_RATE
  let markup: number
  // Markup tiered — semakin murah semakin tinggi markup (persentase)
  // Minimum profit harus cover fluktuasi kurs + fee payment gateway
  if      (baseIDR < 1_500)  markup = 2.20  // extremely cheap, high overhead
  else if (baseIDR < 3_000)  markup = 1.80  // 80% markup
  else if (baseIDR < 5_000)  markup = 1.60  // 60% markup
  else if (baseIDR < 10_000) markup = 1.40  // 40% markup
  else if (baseIDR < 20_000) markup = 1.30  // 30% markup
  else if (baseIDR < 50_000) markup = 1.25  // 25% markup
  else                       markup = 1.20  // 20% markup

  const finalPrice = Math.ceil((baseIDR * markup) / 500) * 500 // Round up to nearest 500 IDR

  // Safety net: minimum profit Rp 3,000 per transaksi (protects against kurs moves)
  const minProfit = 3_000
  const minPrice  = Math.ceil((baseIDR + minProfit) / 500) * 500
  return Math.max(finalPrice, minPrice, MIN_SELLING_IDR)
}

export type FivesimOrderStatus =
  | 'PENDING' | 'RECEIVED' | 'CANCELED' | 'TIMEOUT' | 'FINISHED' | 'BANNED'

export interface FivesimOrder {
  id: number
  phone: string
  operator: string
  product: string
  price: number
  status: FivesimOrderStatus
  expires: string
  sms: Array<{ created_at: string; date: string; sender: string; text: string; code: string }> | null
  created_at: string
  country: string
}
