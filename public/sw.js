const CACHE_VERSION = 'v11';
const STATIC_CACHE = `zuxop-static-${CACHE_VERSION}`;
const DYNAMIC_CACHE = `zuxop-dynamic-${CACHE_VERSION}`;
const API_CACHE = `zuxop-api-${CACHE_VERSION}`;
const IMAGE_CACHE = `zuxop-images-${CACHE_VERSION}`;

// Cache size limits
const CACHE_LIMITS = {
  [DYNAMIC_CACHE]: 100,
  [API_CACHE]: 50,
  [IMAGE_CACHE]: 100
};

// Static assets to precache (minimal — only offline fallback)
const STATIC_ASSETS = [
  '/offline',
  '/manifest.json'
];

// API patterns for stale-while-revalidate
const API_PATTERNS = [
  /supabase\.co/,
  /\/api\//
];

// URLs to bypass (don't cache)
const BYPASS_PATTERNS = [
  /vercel\.live/,
  /_next-live/,
  /feedback\.js/,
  /unsplash\.com/,
  /fonts\.googleapis\.com/,
  /fonts\.gstatic\.com/,
  /googleusercontent\.com/,
  /img\.icons8\.com/,
  /cdn-icons-png\.flaticon\.com/
];

// Vite hashed assets (immutable — safe to cache-first)
// These have content hashes in filenames, e.g. /assets/index-abc123.js
const HASHED_ASSET_PATTERN = /\/assets\/[^/]+\.[a-f0-9]{8,}\.(js|css|woff2?)$/;

// Image patterns
const IMAGE_PATTERNS = [
  /\.(?:png|jpg|jpeg|gif|svg|webp|ico|avif)$/,
  /\/images\//,
  /\/icons\//
];

// ============================================
// INSTALL — Precache minimal assets, skip waiting immediately
// ============================================
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then(cache => cache.addAll(STATIC_ASSETS))
  );
});

// ============================================
// ACTIVATE — Clean ALL old caches, claim clients immediately
// ============================================
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames
          .filter(name => name.startsWith('zuxop-') &&
                         name !== STATIC_CACHE &&
                         name !== DYNAMIC_CACHE &&
                         name !== API_CACHE &&
                         name !== IMAGE_CACHE)
          .map(name => caches.delete(name))
      );
    }).then(() => {
      // Clear dynamic cache on activation to prevent serving stale HTML/assets
      // after a new deployment. Stale HTML cached by the previous SW can
      // reference old hashed asset filenames that no longer exist → blank page.
      return caches.delete(DYNAMIC_CACHE);
    }).then(() => {
      // Immediately take control of all clients
      return self.clients.claim();
    }).then(() => {
      // Notify all clients that a new version is active
      return self.clients.matchAll().then(clients => {
        clients.forEach(client => {
          client.postMessage({ type: 'SW_UPDATED', version: CACHE_VERSION });
        });
      });
    })
  );
});

// ============================================
// MESSAGE — Handle skip waiting and cache clear
// ============================================
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data?.type === 'CLEAR_CACHES') {
    event.waitUntil(
      caches.keys().then(names => Promise.all(names.map(n => caches.delete(n))))
    );
  }
});

// ============================================
// FETCH — Routing strategies
// ============================================
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET
  if (request.method !== 'GET') return;

  // Skip non-http(s)
  if (!url.protocol.startsWith('http')) return;

  // BYPASS certain URLs entirely (no caching)
  if (BYPASS_PATTERNS.some(pattern => pattern.test(url.href))) return;

  // === HASHED ASSETS (Vite build output) — Cache First (immutable) ===
  if (HASHED_ASSET_PATTERN.test(url.pathname)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  // === API requests — Network Only (fresh data always) ===
  if (API_PATTERNS.some(pattern => pattern.test(url.href))) {
    event.respondWith(networkOnly(request));
    return;
  }

  // === Images — Cache First with fallback ===
  if (IMAGE_PATTERNS.some(pattern => pattern.test(url.pathname) || pattern.test(url.href))) {
    event.respondWith(cacheFirst(request, IMAGE_CACHE));
    return;
  }

  // === HTML pages — Network First (always get fresh HTML) ===
  if (request.headers.get('accept')?.includes('text/html') || request.mode === 'navigate') {
    event.respondWith(networkFirstHTML(request));
    return;
  }

  // === Non-hashed JS/CSS (rare) — Network First ===
  if (/\.(js|css)$/.test(url.pathname)) {
    event.respondWith(networkFirst(request, DYNAMIC_CACHE));
    return;
  }

  // === Default — Network First ===
  event.respondWith(networkFirst(request, DYNAMIC_CACHE));
});

// ============================================
// STRATEGIES
// ============================================

// Cache First — only for immutable hashed assets and images
async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok && response.status !== 206) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    // For images, return transparent pixel
    if (IMAGE_PATTERNS.some(p => p.test(request.url))) {
      return new Response(
        Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), c => c.charCodeAt(0)),
        { status: 200, headers: { 'Content-Type': 'image/png' } }
      );
    }
    return new Response('Offline', { status: 503 });
  }
}

// Network First — try network, fallback to cache
async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    if (response.ok && response.status !== 206) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    return cached || new Response('Offline', { status: 503 });
  }
}

// Network First for HTML — NEVER serve cached HTML, NEVER cache HTML.
// Cached HTML can reference old hashed asset filenames that no longer exist
// on the server, which produces a blank white page after a deploy.
// Going network-first for every navigation guarantees the latest HTML is
// always served, and we still gracefully fall back to /offline if the
// user is genuinely offline.
async function networkFirstHTML(request) {
  try {
    const response = await fetch(request, { cache: 'no-store' });
    return response;
  } catch (error) {
    const offlinePage = await caches.match('/offline');
    return offlinePage || new Response('Offline', {
      status: 503,
      headers: { 'Content-Type': 'text/html' }
    });
  }
}

// Network Only — no caching at all (for API calls)
async function networkOnly(request) {
  try {
    return await fetch(request);
  } catch (error) {
    return new Response(JSON.stringify({ error: 'offline' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
