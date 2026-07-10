# Performance & SEO Audit — Zuxop Store
**Date:** 2026-06-02  
**Scope:** Homepage, Nokos, User Dashboard, Admin Dashboard

---

## ✅ Performance Fixes Applied

### 1. React Query — Migration dari Manual fetch/setState/useEffect

| File | Before | After | Impact |
|------|--------|-------|--------|
| `DashboardOverview.tsx` | manual `useState + useEffect + setInterval(60s)` | React Query (`staleTime: 60s, refetchInterval: 60s`) | Eliminasi redundant refetch, instant cache on re-navigate |
| `DashboardOrders.tsx` | manual `useState + useEffect` (3 queries) | React Query + realtime invalidation | Queries deduplicated, data persists across back-nav |
| `DashboardWallet.tsx` | manual `useState + useEffect + setInterval(30s)` | React Query (`refetchInterval: 30s, refetchIntervalInBackground: false`) | No wasted IO when tab hidden |
| `AdminDashboard.tsx` | manual `useState + useEffect` | React Query (`staleTime: 60s`) | Data cached between admin page navigations |
| `NokosCountryGrid.tsx` | `useEffect → nokosApi.getCountries()` on every mount | React Query (`staleTime: 10min, gcTime: 30min`) | Country list fetched once per session |
| `useNokosOptions.ts` | 3 custom hooks with manual state, debounce with `useRef` | 3 React Query hooks with proper stale/gc time | All concurrent requests deduplicated automatically |

### 2. QueryClient Configuration

- `staleTime: 30s → 120s` (global default, products)
- `gcTime: 5min → 10min` (data stays across navigations)
- `refetchOnWindowFocus: true → false` (was causing Supabase IO on every tab switch)
- Product cache: `staleTime: 3min, gcTime: 15min` (up from 30s/5min)
- `localStorage CACHE_DURATION: 2min → 3min` (matches STALE_TIME)

### 3. CSS Performance — `animate-pulse` Removal

Continuously-running CSS animations on decorative blobs drain CPU/battery on mobile.

| File | Fix |
|------|-----|
| `NokosHomePage.tsx` | Removed `animate-pulse` from 2 hero background blobs |
| `NokosAppsPage.tsx` | Removed `animate-pulse` from 2 hero background blobs |
| `NokosNegaraPage.tsx` | Removed `animate-pulse` from 2 hero background blobs |

### 4. Bundle Size Reduction

Removed unused dependencies from `package.json`:
- `vike` (^0.4.259) — SSR framework, never configured, ~200KB install
- `vike-react` (^0.6.21) — SSR wrapper, never used
- `@sentry/tracing` (^7.120.4) — version mismatch with `@sentry/react` v10 (tracing bundled in v10)
- `victory-vendor` (^37.3.6) — charting library, zero imports in source

**Estimated bundle reduction:** ~300-400KB uncompressed from vendor chunks.

### 5. Vercel CDN Cache Headers

Added missing cache rules to `vercel.json`:
- `/index.html` → `max-age=0, must-revalidate` (always fresh HTML shell)
- `/api/sitemap` → `s-maxage=3600, stale-while-revalidate=86400` (sitemap CDN cache)

### 6. Database Query Indexes

New migration `20260602_performance_and_seo_indexes.sql`:
- `idx_orders_created_at_status` — speeds up admin dashboard "today's orders" filter
- `idx_orders_user_id_created_at` — speeds up DashboardOrders per-user fetch
- `idx_orders_customer_email_created_at` — speeds up guest order lookup
- `idx_wallet_topups_status_created_at` — today's approved topups
- `idx_wallet_topups_user_id_created_at` — user wallet history
- `idx_wallet_transactions_user_id_created_at` — transaction history
- `idx_nokos_orders_created_at_status` — today's nokos stats
- `idx_nokos_orders_user_id_created_at` — user nokos history
- `idx_support_tickets_status_created_at` — admin ticket list filtering
- `idx_ticket_messages_ticket_id_created_at` — message thread loading
- `idx_profiles_id_name_email` — covering index for CustomerCell in AdminTickets
- `idx_commissions_voucher_code_status` — affiliate earnings lookup
- `idx_product_variants_product_id_active` — product list variant fetch

---

## ✅ SEO Fixes Applied

### 1. `index.html` — Global SEO Improvements

- Added `<link rel="preload">` for OG WebP image
- Added `<link rel="dns-prefetch">` for `flagcdn.com`
- OG Image: added WebP variant with fallback JPG (Facebook/Twitter use WebP if supported)
- Added `og:image:alt` for accessibility and SEO
- Hreflang extended: `id-ID`, `en-US`, `en-GB`, `en-AU`, `en-SG`, `ms-MY`, `ms-SG`
- Added **OnlineStore** JSON-LD schema
- Added **SiteNavigationElement/ItemList** JSON-LD schema

### 2. `robots.txt` — Explicit Allow Rules

Added explicit `Allow:` directives for key indexable pages:
```
Allow: /id/  /en/  /ms/
Allow: /products  /nokos  /games  /ppob
Allow: /articles  /article/  /fee-calculator  /prompt-enhancer
Allow: /affiliate  /sale  /cara-order  /compare  /best-sellers
Allow: /nokos/negara  /nokos/apps
```
Added `Disallow: /*?ref=` and `Disallow: /*?utm_` to block affiliate tracking params.

### 3. `routes-meta.ts` — 10 Missing Routes Added

Previously missing route meta:
- `/articles` — blog listing
- `/sale` — flash sale
- `/affiliate` — affiliate program  
- `/cara-order` — HowTo schema
- `/nokos/negara` — country listing page
- `/nokos/apps` — apps listing page
- `/compare` — product comparison
- `/best-sellers` — bestsellers page
- `/coin-cashback` — ZUX Coin page
- OG_IMAGE updated to `.webp` format

### 4. `tailwind.config.ts`

- `font-display` fixed: was `Montserrat` (not loaded) → now `Poppins` (matches `index.css`)
- Content paths cleaned: removed `./pages/**`, `./components/**`, `./app/**` (non-existent dirs)

---

## 📋 Remaining Items (Manual/Deploy Required)

1. **Run the new SQL migration** in Supabase dashboard:
   ```
   supabase/migrations/20260602_performance_and_seo_indexes.sql
   ```

2. **Uninstall removed packages** after deploy:
   ```bash
   bun remove vike vike-react victory-vendor @sentry/tracing
   ```

3. **Submit to Google Search Console**:
   - Request re-index of `/nokos/negara`, `/nokos/apps`, `/affiliate`, `/cara-order`
   - Check hreflang coverage report after next crawl

4. **Google PageSpeed check** after deploy to verify:
   - LCP improvement from reduced refetchOnWindowFocus Supabase calls
   - Bundle size reduction from removed packages
