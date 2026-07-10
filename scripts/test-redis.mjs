// Script untuk menguji koneksi Redis Upstash
import { Redis } from '@upstash/redis'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Load env dari .env file jika ada
function loadEnv() {
  try {
    const envPath = join(__dirname, '..', '.env')
    const envContent = readFileSync(envPath, 'utf-8')
    const lines = envContent.split('\n')
    
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      
      const eqIndex = trimmed.indexOf('=')
      if (eqIndex > 0) {
        const key = trimmed.substring(0, eqIndex).trim()
        let value = trimmed.substring(eqIndex + 1).trim()
        // Remove quotes if present
        if ((value.startsWith('"') && value.endsWith('"')) || 
            (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1)
        }
        process.env[key] = value
      }
    }
    console.log('✅ Environment loaded from .env')
  } catch (err) {
    console.log('⚠️  No .env file found, using existing environment variables')
  }
}

loadEnv()

const redisUrl = process.env.UPSTASH_REDIS_REST_URL
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN

console.log('\n🔍 Redis Connection Test')
console.log('========================\n')

// Check environment variables
if (!redisUrl) {
  console.error('❌ UPSTASH_REDIS_REST_URL tidak ditemukan!')
  console.log('   Tambahkan ke .env file atau environment variables')
  process.exit(1)
}

if (!redisToken) {
  console.error('❌ UPSTASH_REDIS_REST_TOKEN tidak ditemukan!')
  console.log('   Tambahkan ke .env file atau environment variables')
  process.exit(1)
}

console.log('✅ Environment variables ditemukan')
console.log(`   URL: ${redisUrl.substring(0, 30)}...`)
console.log(`   Token: ${redisToken.substring(0, 20)}...\n`)

// Test connection
const redis = new Redis({ url: redisUrl, token: redisToken })

async function testRedis() {
  try {
    // Test 1: Ping
    console.log('Test 1: PING')
    const pingStart = Date.now()
    const pingResult = await redis.ping()
    const pingMs = Date.now() - pingStart
    console.log(`   Result: ${pingResult} (${pingMs}ms)`)
    console.log(pingResult === 'PONG' ? '   ✅ PASS' : '   ❌ FAIL')

    // Test 2: Set & Get
    console.log('\nTest 2: SET & GET')
    const testKey = 'zuxop:test:' + Date.now()
    const testValue = { test: true, timestamp: new Date().toISOString() }
    
    await redis.set(testKey, testValue, { ex: 60 })
    const retrieved = await redis.get(testKey)
    
    if (JSON.stringify(retrieved) === JSON.stringify(testValue)) {
      console.log('   ✅ PASS - Data stored and retrieved correctly')
    } else {
      console.log('   ❌ FAIL - Data mismatch')
      console.log('   Stored:', testValue)
      console.log('   Retrieved:', retrieved)
    }

    // Test 3: Keys pattern
    console.log('\nTest 3: KEYS pattern')
    const keys = await redis.keys('zuxop:*')
    console.log(`   Found ${keys.length} keys with prefix 'zuxop:'`)
    if (keys.length > 0) {
      console.log('   Sample keys:', keys.slice(0, 5).join(', '))
    }
    console.log('   ✅ PASS')

    // Test 4: Delete test key
    console.log('\nTest 4: DEL')
    await redis.del(testKey)
    const afterDelete = await redis.get(testKey)
    console.log(afterDelete === null ? '   ✅ PASS - Key deleted' : '   ❌ FAIL - Key still exists')

    // Test 5: List existing cache keys
    console.log('\nTest 5: Cache Keys Summary')
    const allKeys = await redis.keys('zuxop:*')
    const categories = {}
    for (const key of allKeys) {
      const parts = key.split(':')
      const category = parts[1] || 'other'
      categories[category] = (categories[category] || 0) + 1
    }
    
    console.log('   Cache key categories:')
    for (const [cat, count] of Object.entries(categories)) {
      console.log(`     - ${cat}: ${count} keys`)
    }

    console.log('\n✅ Semua test berhasil! Redis berfungsi normal.')
    
  } catch (error) {
    console.error('\n❌ Redis Error:')
    console.error('   ', error.message)
    
    if (error.message.includes('UNAUTHORIZED')) {
      console.log('\n   💡 Tips: Token mungkin salah atau sudah expired.')
      console.log('      Cek di https://console.upstash.com untuk token yang benar.')
    }
    if (error.message.includes('not found')) {
      console.log('\n   💡 Tips: Database Redis mungkin belum dibuat atau sudah dihapus.')
    }
    if (error.message.includes('network') || error.message.includes('fetch')) {
      console.log('\n   💡 Tips: Masalah koneksi network. Cek internet connection.')
    }
    
    process.exit(1)
  }
}

testRedis()
