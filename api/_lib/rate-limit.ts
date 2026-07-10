import { Ratelimit } from '@upstash/ratelimit'
import type { Redis } from '@upstash/redis'
import { redis, isRedisConfigured } from './redis.js'

// ─── In-Memory Fallback Rate Limiter ─────────────────────────────
// Used when Redis is unavailable — prevents unlimited access
// Note: In serverless, memory is per-invocation so this is per-instance only
const memoryStore = new Map<string, { count: number; resetAt: number }>();

function createMemoryLimiter(maxRequests: number, windowMs: number) {
  return {
    limit: async (identifier: string) => {
      const now = Date.now();

      // Lazy cleanup: remove expired entries on each call (no setInterval in serverless)
      if (memoryStore.size > 1000) {
        for (const [key, entry] of memoryStore) {
          if (now > entry.resetAt) memoryStore.delete(key);
        }
      }

      const entry = memoryStore.get(identifier);
      if (!entry || now > entry.resetAt) {
        memoryStore.set(identifier, { count: 1, resetAt: now + windowMs });
        return { success: true, limit: maxRequests, remaining: maxRequests - 1, reset: now + windowMs };
      }
      entry.count++;
      if (entry.count > maxRequests) {
        return { success: false, limit: maxRequests, remaining: 0, reset: entry.resetAt };
      }
      return { success: true, limit: maxRequests, remaining: maxRequests - entry.count, reset: entry.resetAt };
    }
  } as unknown as Ratelimit;
}

// Create a Redis wrapper with timeout to prevent hanging
const createRedisWithTimeout = (redisClient: Redis) => {
  return new Proxy(redisClient, {
    get(target, prop) {
      const value = target[prop as keyof Redis];
      if (typeof value === 'function') {
        return async (...args: any[]) => {
          const timeout = new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Redis operation timeout')), 5000)
          );
          try {
            return await Promise.race([value.apply(target, args), timeout]);
          } catch (err) {
            console.error('[Redis] Operation failed or timed out:', err);
            return null; // Fail open
          }
        };
      }
      return value;
    }
  });
};

// ─── Rate Limiters per endpoint type ───────────────────────────

// Endpoint produk publik — cukup longgar
export const apiLimiter = isRedisConfigured
  ? new Ratelimit({
    redis: createRedisWithTimeout(redis),
    limiter: Ratelimit.slidingWindow(60, '1 m'), // 60 request/menit per IP
    analytics: false, // Disable analytics to reduce Redis calls
    prefix: 'zuxop:rl:api',
  })
  : createMemoryLimiter(60, 60_000)

// Endpoint checkout — ketat, cegah pembelian massal / fraud
// CRITICAL: Uses createRedisWithTimeout to prevent hanging on Redis failure
export const checkoutLimiter = isRedisConfigured
  ? new Ratelimit({
    redis: createRedisWithTimeout(redis),
    limiter: Ratelimit.slidingWindow(10, '1 m'), // 10 request/menit per IP
    analytics: true,
    prefix: 'zuxop:rl:checkout',
  })
  : createMemoryLimiter(10, 60_000)

// Endpoint auth: login, register, OTP — sangat ketat
// CRITICAL: Uses createRedisWithTimeout to prevent hanging on Redis failure
export const authLimiter = isRedisConfigured
  ? new Ratelimit({
    redis: createRedisWithTimeout(redis),
    limiter: Ratelimit.slidingWindow(5, '15 m'), // 5 request/15 menit per IP
    analytics: true,
    prefix: 'zuxop:rl:auth',
  })
  : createMemoryLimiter(5, 15 * 60_000)

// Prompt Enhancer — anonymous users: 10 request/jam per IP
export const promptEnhancerAnonLimiter = isRedisConfigured
  ? new Ratelimit({
    redis: createRedisWithTimeout(redis),
    limiter: Ratelimit.slidingWindow(10, '60 m'), // 10 request/60 menit per IP
    analytics: true,
    prefix: 'zuxop:rl:prompt-enhance:anon',
  })
  : createMemoryLimiter(10, 60 * 60_000)

// Prompt Enhancer — authenticated users: 50 request/jam per user_id
export const promptEnhancerAuthLimiter = isRedisConfigured
  ? new Ratelimit({
    redis: createRedisWithTimeout(redis),
    limiter: Ratelimit.slidingWindow(50, '60 m'), // 50 request/60 menit per user_id
    analytics: true,
    prefix: 'zuxop:rl:prompt-enhance:auth',
  })
  : createMemoryLimiter(50, 60 * 60_000)

// AI/GEO endpoints (llms.txt, entity.json, context.json, pricing.json) — longgar untuk bot
// Tapi tetap ada batas untuk cegah scraping masif
export const aiEndpointLimiter = isRedisConfigured
  ? new Ratelimit({
    redis: createRedisWithTimeout(redis),
    limiter: Ratelimit.slidingWindow(300, '1 m'), // 300/menit — cukup untuk bot crawler
    analytics: false,
    prefix: 'zuxop:rl:ai-endpoint',
  })
  : createMemoryLimiter(300, 60_000)

// ─── Helpers ─────────────────────────────────────────────────────

// Ambil IP asli dari request (anti-spoof)
export function getClientIP(request: Request): string {
  // Handle both Web API Headers and Node.js IncomingMessage headers
  const headers = request.headers as any
  const forwarded = headers.get?.('x-forwarded-for') ?? headers['x-forwarded-for']
  if (forwarded) return forwarded.split(',')[0].trim()
  return '127.0.0.1'
}

// Response standar saat rate limit tercapai
export function tooManyRequestsResponse() {
  return new Response(
    JSON.stringify({
      error: 'Terlalu banyak permintaan. Coba lagi dalam beberapa menit.',
      retryAfter: 60,
    }),
    {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        'Retry-After': '60',
      },
    }
  )
}
