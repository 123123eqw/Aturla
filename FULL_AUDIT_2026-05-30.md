# 🔒 Full Security & Performance Audit — Zuxop Store
**Tanggal:** 30 Mei 2026  
**Auditor:** Kiro AI  
**Scope:** Frontend, Backend API, Database (RLS), Edge Functions, Infrastructure

---

## 📊 Executive Summary

| Kategori | Status | Skor |
|----------|--------|------|
| Authentication & Authorization | ⚠️ Perlu Perbaikan | 7/10 |
| Database Security (RLS) | ✅ Sudah Diperbaiki | 9/10 |
| API Security | ⚠️ Perlu Perbaikan | 6/10 |
| Edge Functions | ⚠️ Perlu Perbaikan | 6/10 |
| Frontend Performance | ✅ Baik | 8/10 |
| Caching & CDN | ✅ Baik | 8/10 |
| Security Headers | ❌ Kritis | 3/10 |
| Input Validation | ✅ Baik | 8/10 |
| Rate Limiting | ⚠️ Perlu Perbaikan | 7/10 |
| Dependencies | ⚠️ Perlu Review | 7/10 |

**Overall Score: 6.9/10** — Perlu perbaikan di security headers dan API layer.

---

## 🔴 CRITICAL — Harus Segera Diperbaiki

### C-1: Tidak Ada Security Headers (CSP, X-Frame-Options, dll)

**Risiko:** XSS, Clickjacking, MIME sniffing attacks  
**Lokasi:** `vercel.json` — tidak ada security headers  
**Dampak:** Tinggi — attacker bisa inject script atau embed site di iframe

**Fix:** Tambahkan headers di `vercel.json`:
```json
{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
        { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()" },
        { "key": "X-XSS-Protection", "value": "1; mode=block" },
        { "key": "Content-Security-Policy", "value": "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https: blob:; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.ipify.org https://api.openai.com; frame-src https://challenges.cloudflare.com;" }
      ]
    }
  ]
}
```

---

### C-2: CORS Wildcard (`*`) di Semua Edge Functions

**Risiko:** CSRF, unauthorized cross-origin requests  
**Lokasi:** `supabase/functions/_shared/cors.ts`  
**Kode saat ini:**
```ts
'Access-Control-Allow-Origin': '*'
```

**Fix:** Batasi ke domain yang diizinkan:
```ts
const ALLOWED_ORIGINS = ['https://zuxop.com', 'https://www.zuxop.com'];

export function getCorsHeaders(origin: string | null) {
  const allowedOrigin = ALLOWED_ORIGINS.includes(origin || '') ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Max-Age': '86400',
  };
}
```

---

### C-3: iPaymu Webhook Signature Validation = Stub

**Risiko:** Attacker bisa forge webhook → mark order as paid tanpa bayar  
**Lokasi:** `supabase/functions/ipaymu-webhook/index.ts` line 22-26  
**Kode saat ini:**
```ts
function validateSignature(body, apiKey): boolean {
  if (!body.trx_id || !body.status) return false;
  return true; // ← TIDAK ADA VALIDASI SIGNATURE SEBENARNYA
}
```

**Fix:** Implementasi HMAC signature verification sesuai docs iPaymu:
```ts
function validateSignature(body: Record<string, unknown>, apiKey: string): boolean {
  if (!body.trx_id || !body.status) return false;
  
  const receivedSignature = body.signature as string;
  if (!receivedSignature) return false;
  
  // Reconstruct signature from body fields + API key
  const stringToSign = `${body.trx_id}:${body.status}:${apiKey}`;
  const expectedSignature = createHmac('sha256', apiKey)
    .update(stringToSign)
    .digest('hex');
  
  return receivedSignature === expectedSignature;
}
```

---

## 🟠 HIGH — Perbaiki Dalam 1 Minggu

### H-1: Rate Limiter Fails Open (Allow All) Saat Redis Down

**Risiko:** DDoS, brute force, abuse saat Redis tidak tersedia  
**Lokasi:** `api/_lib/rate-limit.ts`  
**Masalah:** Jika Redis tidak configured atau timeout, semua request diizinkan tanpa limit.

**Fix:** Tambahkan in-memory fallback rate limiter:
```ts
// Simple in-memory fallback (per-instance, not distributed)
const memoryStore = new Map<string, { count: number; resetAt: number }>();

const memoryLimiter = {
  limit: async (identifier: string) => {
    const now = Date.now();
    const entry = memoryStore.get(identifier);
    if (!entry || now > entry.resetAt) {
      memoryStore.set(identifier, { count: 1, resetAt: now + 60000 });
      return { success: true, limit: 30, remaining: 29, reset: now + 60000 };
    }
    entry.count++;
    if (entry.count > 30) {
      return { success: false, limit: 30, remaining: 0, reset: entry.resetAt };
    }
    return { success: true, limit: 30, remaining: 30 - entry.count, reset: entry.resetAt };
  }
};
```

---

### H-2: Nokos Order — Wallet Deduction Tanpa Proper Transaction

**Risiko:** Race condition → double-spend atau lost money  
**Lokasi:** `supabase/functions/nokos-create-order/index.ts` line ~155  
**Masalah:** Optimistic lock (`eq('balance', wallet.balance)`) bisa gagal tapi 5SIM order sudah dibuat.

**Sudah ada mitigasi:** Refund jika deduction gagal. Tapi lebih aman pakai RPC:
```ts
// Gunakan secure_wallet_debit RPC instead of direct update
const { data: debitResult } = await supabase.rpc('secure_wallet_debit', {
  p_user_id: user.id,
  p_amount: priceIDR,
  p_description: `Nokos: ${product} (${country})`,
  p_reference_type: 'nokos_order',
  p_reference_id: null,
});
```

---

### H-3: Dua Sistem Auth yang Bertentangan

**Risiko:** Inconsistent access control  
**Lokasi:**
- `src/features/auth/auth.provider.tsx` → cek `profile.role === 'admin'`
- `src/hooks/useAuth.ts` → cek RBAC roles/permissions table

**Masalah:** AdminPage.tsx pakai `profile.role`, tapi ProtectedRoute pakai RBAC `hasRole()`. Jika RBAC table kosong, user admin bisa kehilangan akses.

**Fix:** Unify ke satu sumber kebenaran. Tambahkan fallback di `useAuth.ts`:
```ts
const isAdmin = useMemo(() => {
  // RBAC check first
  if (roles.some(role => role.name === 'admin')) return true;
  // Fallback to profile.role for backward compatibility
  if (user?.user_metadata?.role === 'admin') return true;
  return false;
}, [roles, user]);
```

---

### H-4: `create-payment` Tidak Validasi Amount vs Order

**Risiko:** User bisa submit amount lebih kecil dari order  
**Lokasi:** `supabase/functions/create-payment/index.ts`  
**Masalah:** Meskipun order.final_amount dicek, amount dari request body dipakai untuk iPaymu.

**Fix:** Selalu gunakan `order.final_amount` dari database, bukan dari request:
```ts
// ALWAYS use DB amount, never trust client
const paymentAmount = order.final_amount;
```

---

## 🟡 MEDIUM — Perbaiki Dalam 2 Minggu

### M-1: Anti-Fraud Checks Berjalan di Client-Side

**Lokasi:** `src/lib/antiFraud.ts`  
**Masalah:** Self-referral check, usage limit check, dan IP check semua di frontend. Attacker bisa bypass dengan langsung call Supabase API.

**Mitigasi yang sudah ada:** Server-side `secure_create_commission` RPC juga cek self-referral.  
**Rekomendasi:** Pindahkan semua fraud checks ke server-side RPC atau Edge Function.

---

### M-2: `getClientIP()` Memanggil External API

**Lokasi:** `src/lib/antiFraud.ts` line 17  
**Masalah:** Memanggil `https://api.ipify.org` dari browser — slow, unreliable, dan bisa diblock.

**Fix:** Ambil IP dari server-side (request headers) saat checkout, bukan dari client.

---

### M-3: Auth Provider Membuat Wallet via Direct Insert

**Lokasi:** `src/features/auth/auth.provider.tsx` line ~95  
```ts
await supabase.from('wallets').insert({ user_id: authUser.id, balance: 0 });
```
**Masalah:** Setelah security fix, INSERT ke wallets diblokir oleh RLS. Ini akan gagal silently.

**Fix:** Hapus baris ini — wallet sudah dibuat otomatis oleh `handle_new_user()` trigger.

---

### M-4: Bundle Size — Beberapa Dependencies Besar Tidak Perlu

**Lokasi:** `package.json`  
**Dependencies yang perlu review:**
- `crypto-js` (40KB) → Gunakan native Web Crypto API
- `midtrans-client` → Apakah masih dipakai? Sudah pakai iPaymu
- `http-proxy-middleware` → Seharusnya devDependency
- `xlsx` (500KB+) → Lazy load hanya di admin page
- `jspdf` + `html2canvas` (300KB+) → Lazy load hanya saat export

---

### M-5: Redis Cache TTL Terlalu Pendek

**Lokasi:** `api/_lib/redis.ts`  
**Saat ini:** Products list = 60 detik  
**Masalah:** Dengan traffic tinggi, cache miss rate tinggi → banyak query ke Supabase.

**Rekomendasi:** 
- Products list: 5 menit (invalidate on admin update)
- Product detail: 5 menit
- Featured: 5 menit
- Sudah ada invalidate-cache endpoint, jadi aman pakai TTL lebih lama.

---

## 🟢 LOW — Nice to Have

### L-1: Tidak Ada Request ID / Correlation ID

**Masalah:** Sulit trace request dari frontend → API → Edge Function → Database.  
**Fix:** Generate UUID di frontend, pass sebagai header `X-Request-ID`, log di setiap layer.

---

### L-2: Error Messages Terlalu Detail di Production

**Lokasi:** Beberapa API endpoint return `error.message` langsung.  
**Fix:** Return generic error ke client, log detail di server.

---

### L-3: Tidak Ada Audit Log untuk Admin Actions

**Masalah:** Admin bisa ubah harga, hapus produk, approve withdrawal tanpa trail.  
**Fix:** Tambahkan trigger/RPC yang log setiap admin action ke `audit_logs` table.

---

### L-4: Service Worker Cache Bisa Stale

**Lokasi:** `sw.js` (jika ada)  
**Masalah:** Setelah deploy baru, user bisa dapat versi lama dari SW cache.  
**Mitigasi yang sudah ada:** `lazyWithRetry` dengan force reload. Cukup baik.

---

## ✅ Yang Sudah Baik

| Area | Detail |
|------|--------|
| **RLS Database** | Wallet, coins, profiles sudah diproteksi dengan trigger + USING(false) |
| **Lazy Loading** | Semua halaman non-homepage di-lazy load dengan retry logic |
| **Rate Limiting** | Tiered rate limits (auth ketat, API longgar) |
| **Price Validation** | Server-side RPC `checkout_with_coins` validasi harga vs DB |
| **Checkout Security** | Atomic RPC, stock locking, coin reservation |
| **Web Vitals** | Monitoring CLS, LCP, INP, FCP, TTFB |
| **Image Optimization** | Vercel image optimization dengan AVIF/WebP |
| **Caching Strategy** | Redis + stale-while-revalidate headers |
| **Anti-Fraud** | Self-referral check, IP monitoring, usage limits |
| **Env Separation** | VITE_ prefix hanya untuk public vars, secrets di server-only |
| **Admin Protection** | Double-layer: layout check + route-level RBAC |
| **Payment Flow** | Server-side order creation, webhook verification |

---

## 🎯 Prioritas Perbaikan

| # | Item | Effort | Impact |
|---|------|--------|--------|
| 1 | C-1: Security Headers | 30 menit | Tinggi |
| 2 | C-2: CORS restriction | 1 jam | Tinggi |
| 3 | C-3: iPaymu webhook signature | 2 jam | Kritis |
| 4 | H-1: Rate limiter fallback | 1 jam | Tinggi |
| 5 | H-2: Nokos wallet RPC | 30 menit | Tinggi |
| 6 | M-3: Remove direct wallet insert | 5 menit | Medium |
| 7 | M-4: Bundle optimization | 2 jam | Medium |
| 8 | H-4: Payment amount validation | 30 menit | Tinggi |

---

## 📝 Catatan Tambahan

1. **Backup:** Sebelum apply fix, pastikan ada database backup terbaru.
2. **Testing:** Setelah CORS restriction, test semua Edge Function dari production domain.
3. **Monitoring:** Setelah security headers ditambahkan, monitor CSP violations via `report-uri`.
4. **Penetration Test:** Setelah semua fix diterapkan, lakukan pentest manual untuk validasi.
