/**
 * Clear semua Redis cache nokos
 * Jalankan: node scripts/clear-nokos-cache.mjs
 */
import { config } from 'dotenv'
config()

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN

if (!REDIS_URL || !REDIS_TOKEN) {
  console.error('❌ UPSTASH_REDIS_REST_URL atau UPSTASH_REDIS_REST_TOKEN tidak ada di .env')
  process.exit(1)
}

async function redisReq(path) {
  const res = await fetch(`${REDIS_URL}${path}`, {
    headers: { Authorization: `Bearer ${REDIS_TOKEN}` }
  })
  return res.json()
}

console.log('🔍 Scanning nokos cache keys...')
const { result: keys } = await redisReq('/keys/nokos*')
console.log(`Found ${keys?.length || 0} keys:`, keys)

if (keys?.length > 0) {
  for (const key of keys) {
    const r = await redisReq(`/del/${encodeURIComponent(key)}`)
    console.log(`✅ Deleted: ${key}`, r)
  }
  console.log(`\n✅ Cleared ${keys.length} nokos cache keys`)
} else {
  console.log('ℹ️  No nokos cache keys found')
}
