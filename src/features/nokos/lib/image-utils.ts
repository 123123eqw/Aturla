// src/features/nokos/lib/image-utils.ts
// Shared image utilities for nokos: proxy URLs, emoji fallbacks, SafeImage components

import React, { useState, useCallback } from 'react'

// ─── Image Proxy ─────────────────────────────────────────────────────────────
// Converts external CDN URLs to go through our proxy to avoid hotlink blocking
export function proxyUrl(url: string): string {
  if (!url) return ''
  // Don't proxy local/data URLs
  if (url.startsWith('/') || url.startsWith('data:') || url.startsWith('blob:')) return url
  // Don't proxy same-origin URLs
  if (url.startsWith(window.location.origin)) return url
  // Proxy external URLs through our API
  try {
    return `/api/image-proxy?url=${encodeURIComponent(url)}`
  } catch {
    return url
  }
}

// ─── Country Flag Emoji ──────────────────────────────────────────────────────
const COUNTRY_FLAGS: Record<string, string> = {
  id: '🇮🇩', my: '🇲🇾', sg: '🇸🇬', ph: '🇵🇭', th: '🇹🇭', vn: '🇻🇳', kh: '🇰🇭',
  mm: '🇲🇲', la: '🇱🇦', bn: '🇧🇳',
  cn: '🇨🇳', hk: '🇭🇰', tw: '🇹🇼', jp: '🇯🇵', kr: '🇰🇷', mn: '🇲🇳', mo: '🇲🇴',
  in: '🇮🇳', pk: '🇵🇰', bd: '🇧🇩', lk: '🇱🇰', np: '🇳🇵', bt: '🇧🇹', mv: '🇲🇻', af: '🇦🇫',
  ru: '🇷🇺', ua: '🇺🇦', kz: '🇰🇿', by: '🇧🇾', uz: '🇺🇿', kg: '🇰🇬', tj: '🇹🇯', md: '🇲🇩',
  gb: '🇬🇧', de: '🇩🇪', fr: '🇫🇷', it: '🇮🇹', es: '🇪🇸', nl: '🇳🇱', be: '🇧🇪', pt: '🇵🇹',
  gr: '🇬🇷', pl: '🇵🇱',
  us: '🇺🇸', ca: '🇨🇦', mx: '🇲🇽', br: '🇧🇷', ar: '🇦🇷', cl: '🇨🇱', co: '🇨🇴', pe: '🇵🇪',
  tr: '🇹🇷', ae: '🇦🇪', sa: '🇸🇦', il: '🇮🇱', eg: '🇪🇬', iq: '🇮🇶', jo: '🇯🇴', qa: '🇶🇦',
  za: '🇿🇦', ng: '🇳🇬', ke: '🇰🇪', gh: '🇬🇭', ma: '🇲🇦',
  // Extended mappings
  al: '🇦🇱', dz: '🇩🇿', ad: '🇦🇩', ao: '🇦🇴', am: '🇦🇲', au: '🇦🇺', at: '🇦🇹',
  az: '🇦🇿', bs: '🇧🇸', bh: '🇧🇭', bb: '🇧🇧', bz: '🇧🇿', bj: '🇧🇯', bo: '🇧🇴',
  ba: '🇧🇦', bw: '🇧🇼', bg: '🇧🇬', bf: '🇧🇫', bi: '🇧🇮', cv: '🇨🇻', cm: '🇨🇲',
  td: '🇹🇩', cg: '🇨🇬', cr: '🇨🇷', hr: '🇭🇷', cu: '🇨🇺', cy: '🇨🇾', cz: '🇨🇿',
  dk: '🇩🇰', dj: '🇩🇯', dm: '🇩🇲', do: '🇩🇴', ec: '🇪🇨', sv: '🇸🇻', ee: '🇪🇪',
  et: '🇪🇹', fj: '🇫🇯', fi: '🇫🇮', ga: '🇬🇦', gm: '🇬🇲', ge: '🇬🇪', gd: '🇬🇩',
  gt: '🇬🇹', gn: '🇬🇳', gy: '🇬🇾', ht: '🇭🇹', hn: '🇭🇳', hu: '🇭🇺', is: '🇮🇸',
  ie: '🇮🇪', jm: '🇯🇲', kw: '🇰🇼', lv: '🇱🇻', lb: '🇱🇧', lr: '🇱🇷', ly: '🇱🇾',
  lt: '🇱🇹', lu: '🇱🇺', mg: '🇲🇬', mw: '🇲🇼', ml: '🇱🇲', mt: '🇲🇹', mr: '🇲🇷',
  mu: '🇲🇺', mc: '🇲🇨', me: '🇲🇪', mz: '🇲🇿', na: '🇳🇦', nr: '🇳🇷', ni: '🇳🇮',
  ne: '🇳🇪', no: '🇳🇴', om: '🇴🇲', ps: '🇵🇸', pa: '🇵🇦', py: '🇵🇾', ro: '🇷🇴',
  rw: '🇷🇼', sn: '🇸🇳', rs: '🇷🇸', sc: '🇸🇨', sk: '🇸🇰', si: '🇸🇮', so: '🇸🇴',
  sd: '🇸🇩', sr: '🇸🇷', se: '🇸🇪', ch: '🇨🇭', sy: '🇸🇾', tz: '🇹🇿', tg: '🇹🇬',
  tn: '🇹🇳', tm: '🇹🇲', ug: '🇺🇬', uy: '🇺🇾', ve: '🇻🇪', ye: '🇾🇪', zm: '🇿🇲',
  zw: '🇿🇼', xx: '🌐',
}

export function countryCodeToEmoji(code: string): string {
  if (!code || code.length < 2) return '🌐'
  const c = code.slice(0, 2).toLowerCase()
  return COUNTRY_FLAGS[c] || '🌐'
}

// ─── Service Icon Emoji Fallbacks ────────────────────────────────────────────
const SERVICE_EMOJI: Record<string, string> = {
  whatsapp: '💬', telegram: '✈️', viber: '💜', line: '🟢', wechat: '💚',
  signal: '🔒', kakaotalk: '💛', zalo: '🔵',
  facebook: '📘', instagram: '📷', twitter: '🐦', tiktok: '🎵', youtube: '▶️',
  linkedin: '💼', snapchat: '👻', pinterest: '📌', reddit: '🤖', discord: '🎮',
  clubhouse: '🎤', threads: '🧵',
  google: '🔍', microsoft: '🪟', apple: '🍎', yahoo: '🟣', outlook: '📧',
  shopee: '🛒', tokopedia: '💚', lazada: '🛍️', amazon: '📦', ebay: '🏪',
  alibaba: '🟠', taobao: '🧡', aliexpress: '🏪', bukalapak: '🔴',
  grab: '🟢', gojek: '💚', uber: '⬛', foodpanda: '🐼', deliveroo: '🛴', airbnb: '🏠',
  netflix: '🎬', spotify: '🎧', steam: '🎮', epicgames: '🎯', blizzard: '❄️', twitch: '📺',
  binance: '🟡', coinbase: '🔵', bybit: '🟠', paypal: '💙', skrill: '💜',
  ovo: '💜', dana: '💙', gopay: '🟢', paysafecard: '💳',
  tinder: '🔥', bumble: '🐝', badoo: '💜', pof: '🐟', tantan: '💕', skout: '📍',
  tencentqq: '🐧', baidu: '🔵', redbook: '📕', weibo: '🔴', douyin: '🎵',
  nike: '✅', craigslist: '📋', bolt: '⚡', lyft: '💜', didi: '🚗', olx: '🏷️',
  proton: '📧', mailru: '✉️', yandex: '🔴', naver: '🟢',
}

export function serviceToEmoji(service: string): string {
  if (!service) return '📱'
  return SERVICE_EMOJI[service.toLowerCase()] || '📱'
}

// ─── Safe Flag Image Component ───────────────────────────────────────────────
interface SafeImageProps {
  src: string
  alt?: string
  className?: string
  style?: React.CSSProperties
  width?: number
  height?: number
  loading?: 'lazy' | 'eager'
  fallback?: React.ReactNode
  useProxy?: boolean
}

export function SafeFlagImage({ src, alt, className, style, width = 24, height = 16, loading = 'lazy', useProxy = true }: SafeImageProps) {
  const [hasError, setHasError] = useState(false)
  const [isLoaded, setIsLoaded] = useState(false)

  // Extract country code from URL for emoji fallback
  const countryCode = src?.match(/\/([a-z]{2})\.png$/i)?.[1] || src?.split('/').pop()?.replace('.png', '') || ''
  const emoji = countryCodeToEmoji(countryCode)

  const proxiedSrc = useProxy ? proxyUrl(src) : src

  if (hasError) {
    return React.createElement('span', {
      className,
      style: { ...style, width, height, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.min(width, height) * 0.7 },
      title: alt,
    }, emoji)
  }

  return React.createElement('div', {
    className,
    style: { ...style, width, height, position: 'relative', overflow: 'hidden' },
  }, [
    !isLoaded && React.createElement('div', {
      key: 'skeleton',
      className: 'absolute inset-0 bg-gray-200 dark:bg-gray-700 animate-pulse rounded',
      style: { width, height },
    }),
    React.createElement('img', {
      key: 'img',
      src: proxiedSrc,
      alt: alt || '',
      className: `w-full h-full object-cover transition-opacity duration-200 ${isLoaded ? 'opacity-100' : 'opacity-0'}`,
      onError: () => setHasError(true),
      onLoad: () => setIsLoaded(true),
      loading,
      width,
      height,
      referrerPolicy: 'no-referrer',
    }),
  ].filter(Boolean))
}

// ─── Safe Service Icon Component ─────────────────────────────────────────────
export function SafeServiceIcon({ src, alt, className, style, size = 32, loading = 'lazy', useProxy = true }: SafeImageProps & { size?: number }) {
  const [hasError, setHasError] = useState(false)
  const [isLoaded, setIsLoaded] = useState(false)

  const serviceName = alt?.toLowerCase() || ''
  const emoji = serviceToEmoji(serviceName)

  const proxiedSrc = useProxy ? proxyUrl(src) : src

  // Emoji placeholder + fading image
  return React.createElement('div', {
    className,
    style: { ...style, width: size, height: size, position: 'relative', overflow: 'hidden' },
  }, [
    React.createElement('span', {
      key: 'emoji',
      className: `absolute inset-0 flex items-center justify-center transition-opacity duration-200 ${isLoaded && !hasError ? 'opacity-0' : 'opacity-100'}`,
      style: { fontSize: size * 0.6, background: 'transparent' },
    }, emoji),
    !hasError && React.createElement('img', {
      key: 'img',
      src: proxiedSrc,
      alt: alt || '',
      className: `absolute inset-0 w-full h-full object-contain transition-opacity duration-200 ${isLoaded ? 'opacity-100' : 'opacity-0'}`,
      onError: () => setHasError(true),
      onLoad: () => setIsLoaded(true),
      loading,
      width: size,
      height: size,
      referrerPolicy: 'no-referrer',
    }),
  ])
}

// ─── Inline onError handler for <img> tags (for quick patching) ──────────────
export function flagOnErrorFallback(e: React.SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget
  img.onerror = null
  // Extract country code from src URL
  const countryCode = img.src.match(/\/([a-z]{2})\.png$/i)?.[1] || ''
  const emoji = countryCodeToEmoji(countryCode)
  // Replace image with emoji span
  const span = document.createElement('span')
  span.textContent = emoji
  span.style.cssText = `display:inline-flex;align-items:center;justify-content:center;width:${img.width}px;height:${img.height}px;font-size:${Math.min(img.width, img.height) * 0.7}px`
  img.parentNode?.replaceChild(span, img)
}

export function iconOnErrorFallback(e: React.SyntheticEvent<HTMLImageElement>, serviceName?: string) {
  const img = e.currentTarget
  img.onerror = null
  const emoji = serviceToEmoji(serviceName || '')
  const span = document.createElement('span')
  span.textContent = emoji
  span.style.cssText = `display:inline-flex;align-items:center;justify-content:center;width:${img.width}px;height:${img.height}px;font-size:${Math.min(img.width, img.height) * 0.6}px`
  img.parentNode?.replaceChild(span, img)
}
