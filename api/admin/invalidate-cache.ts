export const config = { runtime: 'nodejs' }

import { redis, CACHE_KEYS, isRedisConfigured } from '../_lib/redis.js'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || ''
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  res.setHeader('Content-Type', 'application/json')

  if (req.method === 'OPTIONS') { res.status(204).end(); return }
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return }

  // Auth: verify Supabase JWT and check admin role
  const authHeader = req.headers['authorization'] || req.headers['Authorization']
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: no token' }); return
  }

  const token = authHeader.slice(7)
  try {
    const adminClient = createClient(supabaseUrl, supabaseServiceKey)
    const { data: { user }, error } = await adminClient.auth.getUser(token)
    if (error || !user) {
      res.status(401).json({ error: 'Unauthorized: invalid token' }); return
    }

    // Check if user has admin role in profiles table
    const { data: profile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (!profile || profile.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden: admin only' }); return
    }
  } catch (err: any) {
    res.status(401).json({ error: 'Auth check failed: ' + err.message }); return
  }

  if (!isRedisConfigured) {
    // Redis not configured — nothing to clear, report success
    res.status(200).json({ success: true, deleted: 0, message: 'Redis not configured, nothing to clear' })
    return
  }

  // Delete all product cache keys v3 (current version)
  const keysToDelete = [
    CACHE_KEYS.productsAll(),
    `${CACHE_KEYS.productsAll()}:minimal`,
    CACHE_KEYS.productsFeatured(),
  ]

  // Also try to delete any category-specific keys we know about
  // by scanning for the pattern zuxop:products:cat:*:v3
  let scannedKeys: string[] = []
  try {
    // Upstash Redis supports KEYS pattern scan
    scannedKeys = await (redis as any).keys('zuxop:products:cat:*:v3') as string[]
  } catch { /* scan failed — ok, we'll delete known keys */ }

  // Also delete old v2 keys to free memory
  let oldKeys: string[] = []
  try {
    const [oldAll, oldFeat, oldCat] = await Promise.all([
      (redis as any).keys('zuxop:products:all:v2'),
      (redis as any).keys('zuxop:products:featured:v2'),
      (redis as any).keys('zuxop:products:cat:*:v2'),
    ])
    oldKeys = [...(oldAll || []), ...(oldFeat || []), ...(oldCat || [])]
  } catch { /* ignore */ }

  const allKeys = [...new Set([...keysToDelete, ...scannedKeys, ...oldKeys])]

  let deleted = 0
  for (const key of allKeys) {
    try {
      await redis.del(key as any)
      deleted++
    } catch { /* ignore individual key errors */ }
  }

  console.log(`[invalidate-cache] Deleted ${deleted} Redis keys:`, allKeys)
  res.status(200).json({
    success: true,
    deleted,
    keys: allKeys,
    message: `Cache cleared: ${deleted} keys deleted`,
  })
}
