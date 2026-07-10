export const config = { runtime: 'nodejs' }

import { redis, isRedisConfigured } from './_lib/redis.js'
import { supabase } from './_lib/supabase.js'

const CACHE_KEY = 'zuxop:promo_banners:v1'
const TTL_SECONDS = 3600 // 1 jam

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'public, max-age=1800, stale-while-revalidate=3600')

  if (req.method === 'OPTIONS') { res.status(204).end(); return }
  if (req.method !== 'GET') { res.status(405).json({ error: 'Method not allowed' }); return }

  // Try Redis cache first
  if (isRedisConfigured) {
    try {
      const cached = await redis.get(CACHE_KEY)
      if (cached) {
        res.setHeader('X-Cache', 'HIT')
        res.status(200).json(cached)
        return
      }
    } catch { /* fail-open */ }
  }

  // Fetch from Supabase
  try {
    const { data: banners, error } = await supabase
      .from('promo_banners')
      .select('id, title, description, image_url, link_url, is_active, start_date, end_date, sort_order')
      .eq('is_active', true)
      .gte('end_date', new Date().toISOString())
      .lte('start_date', new Date().toISOString())
      .order('sort_order', { ascending: true })
      .limit(10)

    if (error) {
      // Table tidak ada — return empty array gracefully
      if (error.code === '42P01') {
        res.status(200).json([])
        return
      }
      throw error
    }

    const result = banners || []

    // Cache hasil
    if (isRedisConfigured && result.length > 0) {
      redis.set(CACHE_KEY, result, { ex: TTL_SECONDS }).catch(() => {})
    }

    res.setHeader('X-Cache', 'MISS')
    res.status(200).json(result)
  } catch (err: any) {
    console.error('[promo-banners] Error:', err?.message)
    res.status(200).json([])
  }
}
