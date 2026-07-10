// src/lib/imageOptimizer.ts
// Optimasi URL gambar dari Supabase Storage

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string

export const IMAGE_SIZES = {
  thumbnail: { width: 300,  height: 300  },
  card:      { width: 600,  height: 600  },
  detail:    { width: 1200, height: 1200 },
  banner:    { width: 1200, height: 400  },
} as const

type ImageSize = keyof typeof IMAGE_SIZES

export function getOptimizedImageUrl(
  originalUrl: string,
  size: ImageSize = 'card',
  quality = 80
): string {
  if (!originalUrl) return '/images/placeholder-product.webp'

  if (!originalUrl.includes(SUPABASE_URL)) return originalUrl

  const { width, height } = IMAGE_SIZES[size]

  const url = new URL(originalUrl)
  url.searchParams.set('width', String(width))
  url.searchParams.set('height', String(height))
  url.searchParams.set('quality', String(quality))
  url.searchParams.set('resize', 'cover')
  url.searchParams.set('format', 'webp')

  return url.toString()
}

export function getImageSrcSet(originalUrl: string): string {
  if (!originalUrl || !originalUrl.includes(SUPABASE_URL)) return ''

  return [
    `${getOptimizedImageUrl(originalUrl, 'thumbnail')} 300w`,
    `${getOptimizedImageUrl(originalUrl, 'card')} 600w`,
    `${getOptimizedImageUrl(originalUrl, 'detail')} 1200w`,
  ].join(', ')
}
