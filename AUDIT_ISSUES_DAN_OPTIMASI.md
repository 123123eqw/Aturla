# 🔍 AUDIT ISSUES & OPTIMASI — ZUXOP.COM

> **Tanggal Audit**: 2026-06-23  
> **Cakupan**: Security, Performance, SEO, Code Quality, Error Handling  
> **Prioritas**: 🔴 Critical → 🟠 High → 🟡 Medium → 🟢 Low → ⚪ Info

---

## 📊 RINGKASAN EKSEKUTIF

| Kategori | Critical | High | Medium | Low | Info | Total |
|----------|----------|------|--------|-----|------|-------|
| **Security** | 2 | 4 | 3 | 2 | 1 | **12** |
| **Performance** | 0 | 3 | 4 | 3 | 2 | **12** |
| **SEO** | 0 | 2 | 3 | 3 | 2 | **10** |
| **Code Quality** | 0 | 3 | 5 | 4 | 2 | **14** |
| **Error Handling** | 1 | 2 | 3 | 2 | 1 | **9** |
| **TOTAL** | **3** | **14** | **18** | **14** | **8** | **57** |

---

## 🔴 CRITICAL — Segera Diperbaiki (3 Issues)

### C-1: `checkoutLimiter` Tidak Menggunakan Redis Timeout Wrapper
**File**: [`api/_lib/rate-limit.ts:72-79`](api/_lib/rate-limit.ts:72)

```typescript
// ❌ checkoutLimiter langsung pakai redis, tanpa createRedisWithTimeout
export const checkoutLimiter = isRedisConfigured
  ? new Ratelimit({
      redis,  // <-- Raw Redis, bisa hang forever jika Redis timeout
      limiter: Ratelimit.slidingWindow(10, '1 m'),
      analytics: true,
      prefix: 'zuxop:rl:checkout',
    })
  : createMemoryLimiter(10, 60_000)
```

**Masalah**: Jika Upstash Redis mengalami latency tinggi atau timeout, endpoint checkout (yang KRITIKAL untuk revenue) akan hang tanpa response. `apiLimiter` sudah benar menggunakan `createRedisWithTimeout(redis)`, tapi `checkoutLimiter`, `authLimiter`, dan `promptEnhancerAnonLimiter` tidak.

**Fix**: Ganti `redis` → `createRedisWithTimeout(redis)` untuk `checkoutLimiter`, `authLimiter`, dan `promptEnhancerAuthLimiter`.

**Dampak**: Revenue loss jika Redis down saat user checkout.

---

### C-2: `ProtectedRoute.requireAuth` — Props Defined But Never Used
**File**: [`src/components/ProtectedRoute.tsx:6-15`](src/components/ProtectedRoute.tsx:6)

```typescript
interface ProtectedRouteProps {
  children: ReactNode;
  fallback?: ReactNode;
  requireAuth?: boolean;  // ← Defined but NEVER checked in component body
  requiredRole?: 'admin' | 'superadmin' | 'user';
  requiredPermission?: string;
  requiredPermissions?: string[];
  requireAll?: boolean;
}
```

**Masalah**: `requireAuth` ada di interface tapi tidak pernah digunakan dalam logika render `ProtectedRoute`. Tidak ada kondisi `if (requireAuth && !user)` di komponen. Artinya semua route yang seharusnya protected bisa diakses tanpa login jika seseorang lupa set `requiredRole`.

**Fix**: Tambahkan cek `requireAuth` di dalam komponen:
```typescript
if (requireAuth && !user) {
  return fallback ?? <Navigate to="/login" replace />;
}
```

**Dampak**: **Security gap** — halaman yang seharusnya hanya untuk user terautentikasi bisa bocor ke publik.

---

### C-3: `signOut` — Aggressive Cache Clearing Removes PWA Critical Assets
**File**: [`src/features/auth/auth.provider.tsx:217-277`](src/features/auth/auth.provider.tsx:217)

```typescript
// ❌ Membersihkan SEMUA cache saat logout — termasuk PWA service worker cache
localStorage.clear();  // Menghapus persist store (cart, settings, orders)
sessionStorage.clear();

// Also clear cache storage
if ('caches' in window) {
  try {
    const cacheKeys = await caches.keys();
    await Promise.all(cacheKeys.map(key => caches.delete(key)));
    // ← Ini menghapus SEMUA PWA cache! Harusnya hanya clear dynamic content
  } catch (_) {}
}
```

**Masalah**: `caches.delete()` menghapus **semua** cache termasuk PWA precache (`sw-precache-v2`). Setelah logout, PWA harus re-download semua asset. Ini menyebabkan pengalaman buruk dan bandwidth terbuang.

**Fix**: Hanya hapus cache dengan prefix spesifik:
```typescript
const cacheKeys = await caches.keys();
const toDelete = cacheKeys.filter(k => k.startsWith('zuxop-') || k.includes('api-'));
await Promise.all(toDelete.map(key => caches.delete(key)));
```

**Dampak**: PWA offline capability rusak setelah logout; user harus re-download MBs of assets.

---

## 🟠 HIGH — Perbaikan Dalam 1-3 Hari (14 Issues)

### Security (4)

#### S-1: CSP `script-src 'unsafe-inline'` + `'unsafe-eval'` — Full XSS Surface
**File**: [`public/_headers:7`](public/_headers:7)

```
Content-Security-Policy: script-src 'self' 'unsafe-inline' 'unsafe-eval' ...
```

**Masalah**: `'unsafe-inline'` dan `'unsafe-eval'` membatalkan seluruh proteksi CSP terhadap XSS. Attacker bisa inject inline script langsung. `'unsafe-eval'` diperlukan oleh beberapa library (Supabase realtime, React dev), tapi `'unsafe-inline'` seharusnya bisa dihindari.

**Fix**: Gunakan nonce-based CSP untuk inline script yang legitimate, atau pindahkan semua inline script ke external `.js` files. Minimal: hapus `'unsafe-eval'` jika memungkinkan (evaluate Supabase realtime dependency).

---

#### S-2: Token Bearer JWT Diverifikasi Client-Side Saja untuk Cache Invalidation
**File**: [`api/admin/invalidate-cache.ts:36-50`](api/admin/invalidate-cache.ts:36)

```typescript
// ✅ BENAR: Verifikasi server-side dengan service role key
const sb = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)
const { data: userResp, error: userErr } = await sb.auth.getUser(jwt)
```

**Status**: **SUDAH BENAR**. Cache invalidation sudah aman — tidak lagi bergantung pada shared secret `VITE_ADMIN_SECRET` seperti audit sebelumnya. Hanya untuk dokumentasi bahwa ini sudah difix.

---

#### S-3: Health Endpoint Mengekspos Redis Keys (Information Disclosure)
**File**: [`api/health.ts:37-48`](api/health.ts:37)

```typescript
const keys = await redis.keys('zuxop:*')
return new Response(JSON.stringify({
  keys: keys.slice(0, 20), // ← Mengekspos 20 key Redis pertama
  ...
}))
```

**Masalah**: Endpoint `/api/health` publik! Tidak ada authentication. Siapa pun bisa melihat 20 cache key Redis, yang bisa mengungkapkan struktur data internal, slug produk, kategori yang di-cache, dll.

**Fix**: 
1. Tambahkan simple secret query param (`?token=...`) atau
2. Hapus `keys` dari response publik, simpan hanya di log internal

---

#### S-4: `create-payment` Edge Function Membiarkan Unauthenticated Requests
**File**: [`supabase/functions/create-payment/index.ts:47-54`](supabase/functions/create-payment/index.ts:47)

```typescript
const authHeader = req.headers.get('Authorization')
if (authHeader) {
  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) {
    console.log('[create-payment] Unauthenticated request')  // ← Hanya log!
  }
}
// ← Tidak ada `return` jika unauthorized — tetap lanjut membuat payment!
```

**Masalah**: Jika token invalid atau tidak ada Authorization header, function tetap melanjutkan membuat payment. Ini membuka celah abuse — siapa pun bisa membuat order payment tanpa autentikasi.

**Fix**: Balikkan logika — hanya izinkan jika user terautentikasi:
```typescript
if (!authHeader) return new Response(JSON.stringify({error:'Unauthorized'}),{status:401})
const token = authHeader.replace('Bearer ', '')
const { data: { user }, error: authError } = await supabase.auth.getUser(token)
if (authError || !user) return new Response(JSON.stringify({error:'Unauthorized'}),{status:401})
```

---

### Performance (3)

#### P-1: `fetchProductDetail` di `supabase-optimized.ts` Masih SELECT *
**File**: [`src/lib/supabase-optimized.ts:71-81`](src/lib/supabase-optimized.ts:71)

```typescript
export async function fetchProductDetail(slug: string) {
  const { data, error } = await supabase
    .from('products')
    .select('*')  // ← SELECT * di file bernama "optimized"!
    .eq('slug', slug)
    .single();
  // ...
}
```

**Masalah**: File ini secara eksplisit bernama `supabase-optimized.ts` dan dibuat untuk query yang dioptimalkan. Tapi `fetchProductDetail` menggunakan `SELECT *` yang mengambil semua kolom termasuk data yang mungkin tidak ditampilkan. Bandingkan dengan fungsi lain yang sudah benar seperti `fetchProductsByCategory` yang menggunakan select spesifik.

**Fix**: Gunakan select dengan kolom yang dibutuhkan `ProductDetail` type:
```typescript
.select('id, name, slug, category, price, original_price, description, features, image, logo, duration, badge, seo_title, seo_description, seo_keywords')
```

**Dampak**: Query size lebih besar, response time lebih lambat, bandwidth terbuang.

---

#### P-2: 124 Console Log Statements di Production Pages
**File**: 124 instances ditemukan di 40+ file

Beberapa contoh paling parah:
- [`src/pages/FlashSalePage.tsx:299-403`](src/pages/FlashSalePage.tsx:299) — 8+ console.log di production
- [`src/pages/admin/AdminOrders.tsx:396-834`](src/pages/admin/AdminOrders.tsx:396) — 5+ console.log
- [`src/pages/admin/AdminUsers.tsx:79-130`](src/pages/admin/AdminUsers.tsx:79) — console.log real user data
- [`src/pages/NotFound.tsx:21`](src/pages/NotFound.tsx:21) — console.error di production

**Masalah**: 
1. **Performance**: `console.log` blocking I/O di production, terutama dengan banyak data
2. **Security**: Beberapa console.log mengekspos data user, struktur response, query result
3. **Professionalism**: Production app seharusnya bersih dari debug logs

**Fix**: 
1. Buat wrapper logger dengan environment check (seperti di `src/lib/logger.ts` — pastikan dipakai konsisten)
2. Ganti `console.log` → conditional logger yang hanya aktif di development
3. `console.error` untuk error nyata tetap bisa dipertahankan untuk debugging

---

#### P-3: `useWallet` Polling Setiap 60 Detik — Tanpa Realtime
**File**: [`src/hooks/useWallet.ts:246-250`](src/hooks/useWallet.ts:246)

```typescript
const interval = setInterval(() => {
  fetchWallet()  // Poll setiap 60 detik
}, 60000);
```

**Masalah**: Wallet balance di-poll setiap 60 detik, bukan menggunakan Supabase Realtime. Ini menyebabkan:
1. Balance tidak real-time (delay up to 60 detik setelah transaksi)
2. Request Supabase yang tidak perlu jika user idle
3. Supabase sudah dikonfigurasi untuk realtime (`eventsPerSecond: 2` di `src/lib/supabase.ts:38`)

**Fix**: Subscribe ke Supabase Realtime channel untuk table `wallets` dan `wallet_transactions`:
```typescript
const channel = supabase
  .channel('wallet-changes')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'wallets', filter: `user_id=eq.${userId}` }, fetchWallet)
  .subscribe()
```

---

### SEO (2)

#### SEO-1: OG Image Hanya Format `.jpg`, Tidak Ada `.webp` Fallback
**File**: [`api/seo-prerender.ts`](api/seo-prerender.ts) — fungsi `head()` dan semua render functions

```html
<meta property="og:image" content="https://zuxop.com/og-image.jpg">
<!-- Tidak ada og:image:type, og:image:width, og:image:height -->
<!-- Tidak ada <link rel="preload" as="image"> untuk OG image -->
```

**Masalah**:
1. Tidak ada `.webp` fallback — browser lama / bot tertentu tidak support webp
2. Tidak ada `og:image:width` / `og:image:height` — social media harus menebak dimensi
3. Tidak ada `og:image:alt` — accessibility gap
4. File `public/og-image.webp` SUDAH ADA tapi tidak direferensikan di mana pun!

**Fix**: Tambahkan multiple og:image tags:
```html
<meta property="og:image" content="https://zuxop.com/og-image.webp">
<meta property="og:image:type" content="image/webp">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Zuxop — Marketplace Digital Terpercaya">
```

---

#### SEO-2: SeoPrerender Tidak Validasi Panjang Title/Description
**File**: [`api/seo-prerender.ts:913-950`](api/seo-prerender.ts:913)

```typescript
function getSEO(path:string):{title:string;desc:string;...} {
  // Tidak ada validasi panjang title (seharusnya 50-60 karakter)
  // Tidak ada validasi panjang desc (seharusnya 150-160 karakter)
  // Tidak ada truncation jika terlalu panjang
}
```

**Masalah**: Title dan description yang terlalu panjang akan dipotong oleh search engine di hasil pencarian (SERP), mengurangi efektivitas SEO. Juga tidak ada validasi `keywords` string.

**Fix**: Tambahkan truncation:
```typescript
title = title.length > 60 ? title.slice(0, 57) + '...' : title;
desc = desc.length > 160 ? desc.slice(0, 155) + '...' : desc;
```

---

### Code Quality (3)

#### CQ-1: 147 `any` Type Usages — ESLint Rule Sengaja Dimatikan
**File**: [`eslint.config.js:20-26`](eslint.config.js:20)

```javascript
rules: {
  '@typescript-eslint/no-unused-vars': 'off',
  '@typescript-eslint/no-explicit-any': 'off',  // ← Sengaja dimatikan!
  'no-empty-object-type': 'off',
}
```

**Masalah**: 147 penggunaan `any` type di production code berarti TypeScript tidak memberikan type-safety di hampir setiap file. Ini sangat berisiko untuk runtime errors yang tidak terdeteksi saat compile.

**Fix**: 
1. Enable rule sebagai `'warn'` dulu, tidak langsung `'error'`
2. Tambahkan `// eslint-disable-next-line @typescript-eslint/no-explicit-any` di tempat yang benar-benar butuh
3. Migrasi bertahap: API responses, Supabase queries, event handlers

---

#### CQ-2: `useStore.ts` dan `cart.store.ts` — Duplikasi Cart Logic
**File**: [`src/store/useStore.ts:75-106`](src/store/useStore.ts:75) DAN [`src/features/cart/cart.store.ts:17-104`](src/features/cart/cart.store.ts:17)

**Masalah**: Ada **dua** cart store terpisah dengan logika yang hampir identik:
- `useStore` (Zustand, key: `zuxop-store`) — cart, orders, settings
- `useCartStore` (Zustand, key: `zuxop-cart`) — cart only

Keduanya di-persist ke localStorage dengan key berbeda. Ini menyebabkan:
1. Data cart bisa tidak sinkron antara dua store
2. Double localStorage usage
3. Confusion — komponen mana yang pakai store yang mana?

**Fix**: Konsolidasi menjadi satu cart store. `useCartStore` seharusnya menjadi single source of truth, dan `useStore` seharusnya delegate ke `useCartStore` atau dihapus cart-nya.

---

#### CQ-3: `monitoring.tsx` — Error Boundary dan Monitoring Service Dalam Satu File
**File**: [`src/lib/monitoring.tsx:1-177`](src/lib/monitoring.tsx:1)

**Masalah**: Satu file berisi:
- `MonitoringService` class (logic)
- `ErrorBoundary` React component (UI)
- Global error handlers (side effects)

Ini melanggar Single Responsibility Principle. File `.tsx` 177 baris dengan campuran logic dan UI.

**Fix**: Split menjadi:
- `src/lib/monitoring-service.ts` — MonitoringService class
- `src/components/ErrorBoundary.tsx` — (sudah ada file terpisah! Tapi isinya berbeda)

---

### Error Handling (2)

#### E-1: Empty Catch Blocks — Error Disenyap Total
**File**: Beberapa file:

```typescript
// src/lib/antiFraud.ts (generateDeviceFingerprint - canvas error ditelan)
try {
  const canvas = document.createElement('canvas');
  // ...
} catch (_) {
  return 'unknown';  // ← Error ditelan tanpa log
}

// api/ai-content.ts:103
} catch { return 'Error fetching products.'; }  // ← Tanpa log
```

**Masalah**: Empty catch / catch tanpa logging berarti bug sulit di-debug. Tidak ada jejak apa yang salah.

**Fix**: Minimal `console.error('[ModuleName] Error:', err)` lalu fallback. Atau kirim ke Sentry/monitoring.

---

#### E-2: `nokos-cron-sync-active` — `@ts-nocheck` di Production Function
**File**: [`supabase/functions/nokos-cron-sync-active/index.ts:1`](supabase/functions/nokos-cron-sync-active/index.ts:1)

```typescript
// @ts-nocheck  // ← Seluruh type checking dimatikan
```

**Masalah**: Ini adalah CRON JOB untuk sinkronisasi pembayaran dan refund Nokos. Jika ada typo di nama field atau function, tidak akan ketahuan sampai runtime — dan itu berarti **uang user tidak direfund**.

**Fix**: Hapus `@ts-nocheck`, perbaiki type errors satu per satu, atau minimal batasi dengan `@ts-expect-error` di line spesifik.

---

## 🟡 MEDIUM — Perbaikan Dalam 1-2 Minggu (18 Issues)

### Security (3)

#### S-5: Anti-Fraud Canvas Fingerprinting Sangat Dasar
**File**: [`src/lib/antiFraud.ts:37-63`](src/lib/antiFraud.ts:37)

```typescript
export function generateDeviceFingerprint(): string {
  // Hanya hash sederhana dari canvas + userAgent + screen + timezone
  const components = [userAgent, canvas.toDataURL(), screen.width, screen.height, ...]
  const fingerprint = components.join('|||')
  return btoa(fingerprint).slice(0, 32)  // ← Hanya btoa, bukan cryptographic hash
}
```

**Masalah**: Fingerprint sangat mudah di-spoof karena tidak ada cryptographic hashing. Attacker bisa regenerate fingerprint yang sama.

**Fix**: Gunakan Crypto API `SubtleCrypto.digest('SHA-256')` atau library fingerprinting yang lebih robust.

---

#### S-6: Rate Limiter di `seo-prerender.ts` — Tidak Ada Rate Limiting
**File**: [`api/seo-prerender.ts:955-1046`](api/seo-prerender.ts:955)

**Masalah**: Endpoint `/api/seo-prerender` tidak menggunakan rate limiter apa pun. Function ini melakukan query Supabase untuk setiap request. Bot jahat bisa membanjiri endpoint ini dan menghabiskan Supabase quota.

**Fix**: Tambahkan `aiEndpointLimiter` atau `apiLimiter` ke handler.

---

#### S-7: `IPaymu` Callback URL Hardcoded — Bisa Diganti ke Sandbox
**File**: [`supabase/functions/create-payment/index.ts:14`](supabase/functions/create-payment/index.ts:14)

```typescript
const IPAYMU_BASE_URL = Deno.env.get('IPAYMU_BASE_URL') || 'https://sandbox.ipaymu.com'
```

**Masalah**: Default fallback adalah SANDBOX. Jika environment variable tidak di-set di production, semua pembayaran akan masuk ke sandbox. Ini seharusnya fallback ke PRODUCTION, atau tidak punya default sama sekali.

**Fix**: 
```typescript
const IPAYMU_BASE_URL = Deno.env.get('IPAYMU_BASE_URL');
if (!IPAYMU_BASE_URL) throw new Error('IPAYMU_BASE_URL is required');
```

---

### Performance (4)

#### P-4: No Image Optimization Pipeline
**File**: [`src/lib/imageOptimizer.ts`](src/lib/imageOptimizer.ts) — ADA filenya

**Status**: File `imageOptimizer.ts` dan `OptimizedImage.tsx` component ada, tapi tidak jelas seberapa luas digunakan. Produk images di-load dari Supabase Storage tanpa CDN atau transformasi.

**Fix**: Gunakan Supabase Storage image transformation API, atau setup image CDN (Cloudinary, imgix, atau Vercel Image Optimization).

---

#### P-5: `AdminOrders.tsx` — 1947 Baris File Monolithic
**File**: [`src/pages/admin/AdminOrders.tsx:1-1947`](src/pages/admin/AdminOrders.tsx:1)

**Masalah**: File hampir 2000 baris. Ini menyebabkan:
1. Bundle size besar karena single chunk
2. Slow HMR (Hot Module Replacement) di development
3. Sulit di-maintain dan di-debug

**Fix**: Split menjadi komponen-komponen yang di-lazy-load:
- `OrderList.tsx`, `OrderDetail.tsx`, `OrderActions.tsx`, `OrderFilter.tsx`

---

#### P-6: QueryClient `gcTime` 10 Menit — Bisa Lebih Agresif
**File**: [`src/App.tsx:86`](src/App.tsx:86) (queryClient config)

```typescript
gcTime: 10 * 60 * 1000, // 10 menit
```

**Status**: OK untuk saat ini, tapi `staleTime` 2 menit + `gcTime` 10 menit berarti data bisa disimpan di memory hingga 10 menit. Untuk aplikasi marketplace dengan harga yang sering berubah, ini bisa menyebabkan user melihat harga lama.

**Rekomendasi**: Turunkan `gcTime` ke 5 menit untuk halaman produk/pricing.

---

#### P-7: `FeeCalculatorPro` — 40+ Komponen Tanpa Lazy Loading
**File**: [`src/features/fee-calculator-pro/components/`](src/features/fee-calculator-pro/components/)

**Masalah**: 40+ komponen fee-calculator-pro semuanya di-load dalam satu chunk. Ini fitur yang tidak semua user akses, tapi beratnya signifikan.

**Fix**: Lazy-load komponen fee-calculator-pro yang jarang diakses (BulkCalculator, CrossMarketplaceComparison, CSV processor).

---

### SEO (3)

#### SEO-3: No `vercel.json` — Headers/CSP Hanya dari `public/_headers`
**File**: Tidak ada `vercel.json` di root

**Masalah**: `public/_headers` adalah mekanisme Vercel untuk static file headers, tapi tidak mencakup semua routing edge cases. Beberapa header keamanan mungkin tidak teraplikasi ke API routes atau dynamic pages.

**Rekomendasi**: Buat `vercel.json` di root dengan headers global untuk memastikan semua response mendapatkan security headers.

---

#### SEO-4: `hreflang` Hanya di `index.html`, Tidak di Dynamic Pages
**File**: [`index.html:99-118`](index.html:99)

**Masalah**: Tag `hreflang` hanya ada di `index.html` (static), tidak di-render oleh `SEOHead` component untuk dynamic pages (product, article, nokos country pages). Google membutuhkan hreflang di SETIAP halaman untuk multiregional targeting yang benar.

**Fix**: Tambahkan hreflang generation ke `SEOHead.tsx` untuk semua halaman.

---

#### SEO-5: Gambar Produk Tidak Ada `alt` Text yang Meaningful
**File**: Multiple product components

**Masalah**: Banyak komponen produk yang mungkin menggunakan `alt={product.name}` alih-alih descriptive alt text. Alt text yang baik penting untuk Google Image Search.

**Rekomendasi**: Generate alt text dinamis: `"${product.name} — ${product.category} murah terpercaya"`

---

### Code Quality (5)

#### CQ-4: `AdminOrders.tsx` — Campuran Business Logic & UI
**File**: [`src/pages/admin/AdminOrders.tsx`](src/pages/admin/AdminOrders.tsx)

**Masalah**: File berisi semuanya — Supabase queries, state management, UI rendering, toast notifications, file upload, CSV processing — semuanya dalam satu file.

**Fix**: Terapkan separation of concerns: hooks untuk data fetching, services untuk business logic, components untuk UI.

---

#### CQ-5: Nokos Pages — Code Duplication antar `NokosCountryPage` dan `NokosNegaraPage`
**File**: [`src/features/nokos/pages/NokosNegaraPage.tsx`](src/features/nokos/pages/NokosNegaraPage.tsx) dan [`src/features/nokos/pages/NokosCountryPage.tsx`](src/features/nokos/pages/NokosCountryPage.tsx)

**Masalah**: Dua halaman dengan fungsi yang hampir sama (menampilkan daftar negara untuk Nokos). Logika query Supabase, rendering, dan error handling di-duplikasi.

**Fix**: Ekstrak shared logic ke custom hook `useNokosCountries`.

---

#### CQ-6: Missing Input Validation di API Routes
**File**: [`api/pricing.ts`](api/pricing.ts), [`api/ai-content.ts`](api/ai-content.ts)

**Masalah**: Parameter query string tidak divalidasi. Contoh: `?slug=${userInput}` langsung dipakai di Supabase query tanpa sanitasi.

**Fix**: Validasi dan sanitasi semua input, terutama yang masuk ke Supabase query.

---

#### CQ-7: `@ts-nocheck` Digunakan di 2+ Edge Functions
**File**: `supabase/functions/nokos-cron-sync-active/index.ts`, `supabase/functions/create-payment/index.ts`

**Masalah**: Menonaktifkan type checking di Deno edge functions. Lihat E-2.

---

#### CQ-8: Inconsistent Error Response Format
**File**: Multiple API files

**Masalah**:
- Ada yang return `{ error: '...' }`
- Ada yang return `{ success: false, error: '...' }`
- Ada yang return `{ message: '...' }`
- Ada yang return plain text

Tidak ada standar format error response.

**Fix**: Buat utility function `apiError(message, status)` dan `apiSuccess(data)` yang digunakan konsisten.

---

### Error Handling (3)

#### E-3: `AuthProvider` — Silent Fail on Profile Fetch
**File**: [`src/features/auth/auth.provider.tsx:97-99`](src/features/auth/auth.provider.tsx:97)

```typescript
} else {
  console.warn('Profile fetch error:', error);
  // Error handled silently - user needs to complete profile
}
```

**Masalah**: Profile fetch error hanya di-warn. User bisa login tanpa profile, yang menyebabkan null reference errors di komponen yang mengharapkan profile ada.

**Fix**: Bedakan antara "profile not found" (user baru — redirect ke onboarding) vs "network error" (retry dengan exponential backoff).

---

#### E-4: `FlashSalePage` — Triple Fallback Pattern Over-Engineered
**File**: [`src/pages/FlashSalePage.tsx:295-404`](src/pages/FlashSalePage.tsx:295)

**Masalah**: Flash sale data fetching memiliki 3 lapis fallback (cache → view → RPC) dengan logging berlebihan. Pattern ini terlalu kompleks dan sulit di-debug. Jika Supabase down, lebih baik tampilkan empty state dengan pesan yang jelas daripada 3 fallback.

---

#### E-5: Missing Global Error Boundary di Beberapa Route
**File**: [`src/App.tsx:317-534`](src/App.tsx:317)

**Masalah**: Ada `ErrorBoundary` di level app dan di dalam `LocaleWrapper`, tapi beberapa nested route tidak punya error boundary sendiri. Jika satu halaman crash, bisa membawa seluruh app.

**Fix**: Tambahkan route-level error boundaries untuk area kritikal (admin, checkout, nokos).

---

## 🟢 LOW — Nice-to-Have (14 Issues)

### Security (2)

- **S-8**: `getClientIP()` hanya membaca `x-forwarded-for` tanpa validasi format IP
- **S-9**: Tidak ada CSRF protection untuk API endpoints selain payment

### Performance (3)

- **P-8**: `index.html` punya banyak inline JSON-LD scripts (~80 baris) — pertimbangkan external file
- **P-9**: Font loading di `index.html:43-48` menggunakan `media="print"` swap — sudah bagus, tapi bisa ditambah `as="font"` preload
- **P-10**: Tidak ada bundle size monitoring / budget di CI/CD

### SEO (3)

- **SEO-6**: `public/robots.txt` sangat minimal — bisa ditambah sitemap directives untuk sub-sitemaps
- **SEO-7**: Tidak ada `video-sitemap.xml` meskipun ada konten video/streaming
- **SEO-8**: JSON-LD di `index.html` bagus, tapi beberapa schema redundan

### Code Quality (4)

- **CQ-9**: Banyak komentar bahasa Indonesia campur Inggris di codebase — perlu standarisasi
- **CQ-10**: `AdminKanban.tsx` — fitur Kanban board untuk admin... overkill?
- **CQ-11**: Test coverage minimal — hanya ada `usePromptEnhancer.test.ts` dan `payment-flow.test.ts`
- **CQ-12**: Tidak ada pre-commit hooks (lint-staged, husky)

### Error Handling (2)

- **E-6**: `toast.error` messages tidak konsisten — kadang pakai i18n `t()`, kadang hardcoded
- **E-7**: `ErrorBoundary.tsx` (src/components) vs `ErrorBoundary` di `monitoring.tsx` — duplikasi

---

## ⚪ INFO — Observasi & Rekomendasi Jangka Panjang (8 Issues)

1. **I-1**: **Database Connection Pooling** — Tidak ada Supabase connection pooler (PgBouncer) yang terlihat. Di production dengan banyak concurrent users, ini bisa jadi bottleneck.
2. **I-2**: **CDN Strategy** — Supabase Storage digunakan langsung tanpa CDN. Pertimbangkan CloudFront atau Vercel Edge Config untuk static assets.
3. **I-3**: **A/B Testing Infrastructure** — Tidak ada. Untuk marketplace, A/B testing conversion funnel sangat penting.
4. **I-4**: **Feature Flags** — Tidak ada feature flag system. Semua deploy langsung ke production. Pertimbangkan Vercel Edge Config atau LaunchDarkly.
5. **I-5**: **Webhook Retry/Dead Letter Queue** — Payment webhooks (iPaymu, Midtrans) tidak punya retry mechanism yang terlihat.
6. **I-6**: **Database Indexing Review** — Schema punya index, tapi perlu di-review apakah compound indexes untuk query pattern yang sering digunakan sudah optimal.
7. **I-7**: **API Versioning** — Tidak ada API versioning strategy (`/api/v1/...`, `/api/v2/...`).
8. **I-8**: **Documentation** — Banyak file `.md` di root, tapi tidak terstruktur. Pertimbangkan folder `docs/` terpusat.

---

## 📋 ACTION PLAN — Urutan Prioritas

### Minggu 1 (Critical + High Security)

| # | Action | File | Est. Time |
|---|--------|------|-----------|
| 1 | Fix `checkoutLimiter` Redis timeout | `api/_lib/rate-limit.ts` | 15 min |
| 2 | Add `requireAuth` check in `ProtectedRoute` | `src/components/ProtectedRoute.tsx` | 30 min |
| 3 | Fix `signOut` cache clearing | `src/features/auth/auth.provider.tsx` | 20 min |
| 4 | Fix `create-payment` auth bypass | `supabase/functions/create-payment/index.ts` | 30 min |
| 5 | Health endpoint auth/secrets | `api/health.ts` | 10 min |
| 6 | Add rate limiting to `seo-prerender` | `api/seo-prerender.ts` | 15 min |

### Minggu 2 (Performance + SEO High)

| # | Action | File |
|---|--------|------|
| 7 | Fix `fetchProductDetail` SELECT * | `src/lib/supabase-optimized.ts` |
| 8 | Replace console.log with conditional logger | 40+ files |
| 9 | Add Supabase Realtime for wallet | `src/hooks/useWallet.ts` |
| 10 | Add OG image dimensions + webp | `api/seo-prerender.ts` |
| 11 | Add title/description truncation | `api/seo-prerender.ts` |
| 12 | Add hreflang to SEOHead | `src/components/SEOHead.tsx` |

### Minggu 3-4 (Code Quality + Medium Issues)

| # | Action |
|---|--------|
| 13 | Consolidate cart stores (useStore vs useCartStore) |
| 14 | Split `AdminOrders.tsx` (1947 lines) |
| 15 | Enable `no-explicit-any` as warn, fix incrementally |
| 16 | Remove `@ts-nocheck` from edge functions |
| 17 | Add input validation to API routes |
| 18 | Standardize error response format |

### Jangka Panjang (Bulan 2-3)

| # | Action |
|---|--------|
| 19 | Setup image optimization pipeline (CDN/transformation) |
| 20 | Database connection pooling review |
| 21 | A/B testing infrastructure |
| 22 | Feature flags system |
| 23 | API versioning strategy |
| 24 | Increase test coverage to 60%+ |

---

> **Kesimpulan**: Kode Zuxop secara keseluruhan TERSTRUKTUR BAIK dengan arsitektur modern. Issues yang ditemukan mayoritas adalah **technical debt** yang wajar untuk project sebesar ini. Yang paling mendesak adalah 3 critical issues (C-1, C-2, C-3) yang harus difix dalam minggu ini karena berdampak langsung pada security dan revenue. High priority issues berikutnya fokus pada hardening rate limiting, performance queries, dan SEO completeness.
