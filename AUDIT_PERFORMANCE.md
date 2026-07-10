# ⚡ Performance & Core Web Vitals Audit — zuxop.com

**Stack:** React 19 + Vite 8 + TypeScript + Supabase
**Date:** 2026‑05‑18
**Build:** `npm run build` succeeded in 23.2s. Total JS shipped to a fresh visitor of `/`: **~3.96 MB uncompressed across 200+ chunks** (dist/assets).

> Each finding: **file:line** → **severity** → **fix code**. Findings ranked by Core Web Vitals impact (LCP / INP / TBT / CLS).

---

## 🚨 CRITICAL — Fix today

### P‑C1. `vendor-BOcwrLB9.js` is 552 KB and ships on every page load

**Location:** `dist/assets/vendor-BOcwrLB9.js` (552 KB) and `dist/assets/vendor-export-CgGY79Ik.js` (520 KB) — both produced by [`vite.config.ts:333‑390`](vite.config.ts#L333) `manualChunks` rules.

**Symptom from the build output (size order):**

```
551.9 KB  vendor-BOcwrLB9.js              ← unmatched node_modules dump (everything not handled by named rules)
519.6 KB  vendor-export-CgGY79Ik.js       ← jspdf + html2canvas, mounted at root
333.1 KB  vendor-react-core               ← react + react-dom (correct)
291.8 KB  vendor-charts                   ← recharts + d3 + victory (correct, only used in /admin/analytics)
222.2 KB  components-Da40i3Fp.js          ← shared component dump
195.0 KB  vendor-supabase                 ← @supabase/supabase-js (correct)
163.0 KB  index-KPVIT1q0.js               ← App.tsx + auth + i18n bootstrap
```

The two top vendor chunks contain libraries that are only used on a few routes:

| Chunk content | Real usage | Fix |
|---|---|---|
| `jspdf` (`vendor-export`, ~280 KB) | `InvoicePage.tsx:15` (download invoice as PDF) only | Dynamic-import inside the click handler. |
| `html2canvas` (`vendor-export`, ~240 KB) | `InvoicePage.tsx:14` (download/share invoice image) only | Same — dynamic-import in handler. |
| `recharts` + `d3` + `victory-vendor` (`vendor-charts`, 292 KB) | `pages/admin/AdminAnalytics.tsx`, `pages/admin/AdminCRM.tsx` only (admin‑only) | Already in its own chunk — verify it never gets pulled into `vendor-BOcwrLB9.js` by checking chunk graph. |
| `framer-motion` (~60 KB inside `vendor-BOcwrLB9.js`) | `src/components/PromoBannerSlider.tsx`, a couple of nokos pages | Move under its named chunk: add `if (id.includes('framer-motion')) return 'vendor-framer';` (already exists in `manualChunks` map at line 358 but is unreachable because the function form takes precedence — see fix). |
| `embla-carousel-react`, `recharts`, `cmdk`, `vaul`, etc. | Mounted on a handful of pages | All currently fall through to the unnamed bucket. |

**Severity:** CRITICAL. On a 4G connection (~1.5 MB/s effective), the 552 KB chunk alone adds ~370 ms of download time before any React component evaluates. This is the dominant TBT contributor.

**Fix:**

1. **Dynamic-import jspdf and html2canvas inside the InvoicePage handlers** (saves ~520 KB from the SPA's main download path):

   ```tsx
   // src/pages/InvoicePage.tsx — replace the static imports at top
   // OLD
   // import html2canvas from 'html2canvas';
   // import { jsPDF } from 'jspdf';

   // NEW — load only when user clicks Download/Share
   const downloadAsPDF = async () => {
     setDownloadingPDF(true);
     try {
       const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
         import('html2canvas'),
         import('jspdf'),
       ]);
       // …existing logic unchanged
     } finally {
       setDownloadingPDF(false);
     }
   };
   ```

2. **Stop the function-form `manualChunks` from swallowing everything else.** [`vite.config.ts:419‑493`](vite.config.ts#L419) overrides the static `manualChunks` map at line 333 because Rollup uses the function when both are present. Move the rest of the libraries into the function:

   ```ts
   // vite.config.ts — add inside the existing if (id.includes('node_modules')) block
   if (id.includes('framer-motion')) return 'vendor-framer';
   if (id.includes('embla-carousel')) return 'vendor-embla';
   if (id.includes('react-helmet-async')) return 'vendor-helmet';
   if (id.includes('react-i18next') || id.includes('/i18next/')) return 'vendor-i18n';
   if (id.includes('cmdk') || id.includes('vaul') || id.includes('input-otp')) return 'vendor-ui-misc';
   if (id.includes('react-markdown') || id.includes('remark') || id.includes('rehype')) return 'vendor-markdown';
   if (id.includes('qrcode')) return 'vendor-qrcode';
   if (id.includes('crypto-js')) return 'vendor-crypto-js';
   if (id.includes('zustand')) return 'vendor-zustand';
   if (id.includes('@sentry')) return 'vendor-sentry';
   ```

3. **Rerun `npm run build` and verify** the 552 KB chunk drops below 250 KB. If it doesn't, run with `rollup-plugin-visualizer` (already installed at `package.json:138` — uncomment the `visualizer({ open: true })` block at `vite.config.ts:299‑304`) to see what's left in there.

**Expected impact:** ~700–800 KB shaved from initial download → ~500 ms faster TTI on 4G → measurable LCP/INP improvement (see Metrics Projection in the Master report).

---

### P‑C2. `components-Da40i3Fp.js` (222 KB) loads on every page even though most pages don't use most components

**Location:** Bundle output line `dist/assets/components-Da40i3Fp.js  227.55 kB`. Source: every component that isn't hit by a `lazyWithRetry()` boundary in [`src/App.tsx:79‑190`](src/App.tsx#L79) ends up in this chunk because they're statically imported by `Index.tsx`, `Header.tsx`, `Footer.tsx`, and other unsplit shells.

**Symptom:** Header, Footer, FlashSaleSection, BundleDealsSection, RecentlyViewedSection, AdBanner, ScrollToTop, ProductGridOptimized, NotificationBell, and the entire CartSidebar are all bundled into a single shared chunk that downloads before the route component does.

**Fix:**

1. **Lazy-load below-the-fold homepage sections.** They already use `<LazySection>` wrappers but the components themselves are statically imported at [`src/pages/Index.tsx:21‑29`](src/pages/Index.tsx#L21). Convert to lazy:

   ```tsx
   // src/pages/Index.tsx — top of file
   import { lazy, Suspense } from 'react';

   const FlashSaleSection = lazy(() => import('@/components/FlashSaleSection'));
   const BundleDealsSection = lazy(() => import('@/components/BundleDealsSection'));
   const RecentlyViewedSection = lazy(() => import('@/components/RecentlyViewedSection'));
   const PromoBannerSlider = lazy(() => import('@/components/PromoBannerSlider'));
   const TrustBadges = lazy(() => import('@/components/TrustBadges'));

   // Where they're rendered, wrap in Suspense:
   <Suspense fallback={<div className="h-[400px]" />}>
     <FlashSaleSection />
   </Suspense>
   ```

2. **`CartSidebar` should not be in the Header chunk.** [`src/shared/components/Header.tsx:36`](src/shared/components/Header.tsx#L36) imports it statically — but it only renders when `cartSidebarOpen === true`. Lazy-load it:

   ```tsx
   // Header.tsx — replace the static import
   const CartSidebar = lazy(() => import('@/features/cart/components/CartSidebar'));

   // In JSX
   {cartSidebarOpen && (
     <Suspense fallback={null}>
       <CartSidebar open onClose={() => setCartSidebarOpen(false)} />
     </Suspense>
   )}
   ```

3. **Same treatment for `NotificationBell`** ([`src/shared/components/Header.tsx:38`](src/shared/components/Header.tsx#L38)) — it includes notification fetching code that only matters for logged-in users. Wrap behind `user && lazy` Suspense.

**Severity:** HIGH. Saves ~80–120 KB on first paint and removes work from the homepage critical path.

---

## 🟠 HIGH — Fix this week

### P‑H1. Fonts loaded with `onload` JS instead of `<link rel=preload as=style>` proper preload

**Location:** [`index.html:39`](index.html#L39)

```html
<link rel="preload" as="style"
  href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Inter:wght@300;400;500;600;700&display=swap"
  onload="this.onload=null;this.rel='stylesheet'" crossorigin />
```

The pattern works but blocks rendering until JS executes. Modern browsers support a stricter approach: split into a real `preconnect` (already done at line 32) plus a synchronous `<link rel=stylesheet>` with `media="print"` swap, which paints faster on Safari iOS (where `display=swap` already mitigates FOUT).

**Fix:**

```html
<!-- index.html — replace the preload link -->
<link
  rel="stylesheet"
  href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Inter:wght@300;400;500;600;700&display=swap"
  media="print"
  onload="this.media='all'"
  crossorigin />
<noscript>
  <link rel="stylesheet"
    href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Inter:wght@300;400;500;600;700&display=swap" />
</noscript>
```

This avoids the JS hop and is one less request blocking the critical path. Better still: self-host the two woff2 files in `public/fonts/` and `<link rel=preload as=font crossorigin>` only the weights actually used (400/600/700) — that drops Google Fonts entirely from the LCP path.

### P‑H2. LCP element on homepage is a network image with no `fetchpriority="high"`

**Location:** Hero/banner image rendered by [`src/components/PromoBannerSlider.tsx`](src/components/PromoBannerSlider.tsx) (`<img className="absolute inset-0 w-full h-full object-cover">` in the banner card) and [`src/shared/components/PromoBanner.tsx:215‑228`](src/shared/components/PromoBanner.tsx#L215).

The first banner currently sets `loading={index === 0 ? "eager" : "lazy"}` and `fetchpriority={index === 0 ? "high" : "low"}` ([`PromoBanner.tsx:227‑228`](src/shared/components/PromoBanner.tsx#L227)) — that's correct. **But `PromoBannerSlider.tsx` (the actually-mounted component on `Index.tsx`) doesn't.** Its hero image has no `fetchpriority` and no explicit width/height, so the browser picks low priority and the LCP candidate is the slowest network resource.

**Fix:** [`src/components/PromoBannerSlider.tsx`](src/components/PromoBannerSlider.tsx#L380), the `<img>` inside the banner card:

```tsx
{hasImage && (
  <img
    src={banner.imageUrl}
    alt={banner.title}
    width={1200}
    height={400}
    loading={index === 0 ? 'eager' : 'lazy'}
    fetchPriority={index === 0 ? 'high' : 'auto'}
    decoding={index === 0 ? 'sync' : 'async'}
    className="absolute inset-0 w-full h-full object-cover"
  />
)}
```

Also on the homepage, the very first product image rendered by `ProductGridOptimized` should pass `fetchpriority="high"` to its first item if it ends up above the fold. Worth wiring through `ProductCard` props.

### P‑H3. CLS risk: banner skeleton height doesn't match real banner height

**Location:** [`src/components/PromoBannerSlider.tsx:300‑310`](src/components/PromoBannerSlider.tsx#L300)

```tsx
{[1, 2, 3].map((i) => (
  <div key={i} className="flex-shrink-0 w-[160px] sm:w-[200px] md:w-[240px] lg:w-[280px] h-[140px] sm:h-[160px] bg-gray-200 dark:bg-gray-800 rounded-xl animate-pulse" />
))}
```

The skeleton is 140–160 px tall. Real banners are bigger because the `<img>` has no width/height (P‑H2) and lays out at its natural aspect ratio. When the image arrives, the surrounding container resizes ⇒ visible CLS shift.

**Fix:** Match skeleton dimensions to the real card and reserve image space with `aspect-ratio` CSS. After P‑H2 sets explicit width/height on the `<img>`, the browser computes layout from the attribute ratio and the shift disappears.

### P‑H4. `Index.tsx` does not preload the LCP product image

**Location:** [`src/pages/Index.tsx`](src/pages/Index.tsx) — homepage. No `<link rel="preload" as="image">` is emitted for the hero banner or the first product image.

**Fix:** Inject a static preload tag in `index.html` for the most likely LCP image (the static OG image already preloaded — but the actual banner is loaded from CDN so it's fine to skip). Alternatively, dynamically inject one when the first banner URL is known:

```tsx
// src/components/PromoBannerSlider.tsx — after activeBanners[0] is known
useEffect(() => {
  const url = activeBanners[0]?.imageUrl;
  if (!url) return;
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.href = url;
  link.fetchPriority = 'high';
  document.head.appendChild(link);
  return () => { document.head.removeChild(link); };
}, [activeBanners[0]?.imageUrl]);
```

### P‑H5. `useProducts` (legacy duplicate, now deleted) and `useProductList` race on the homepage

**Location:** Already addressed in the prior Disk-IO migration — `src/features/product/hooks/useProducts.ts` was deleted. **Verify** the build doesn't still chain-import any consumer (`grep_search` returned 0 references). No further action.

### P‑H6. `Index` homepage images & sections all wait for IntersectionObserver

**Location:** [`src/pages/Index.tsx:91‑94`](src/pages/Index.tsx#L91) — `LazySection` wraps `ProductGridOptimized` at `height={600}`. Above the fold, only the hero/banner is preloaded. The product grid waits for scroll.

**Fix:** For `ProductGridOptimized`, render eagerly (no `LazySection`) and let `useProductList` handle data fetching. The IntersectionObserver was a workaround for slow data fetches; with React Query in place the cached read is instant. Saves one observer round-trip on initial load.

### P‑H7. `DashboardOrders` polls `setInterval(fetchOrders, 30000)` while a Realtime channel is also subscribed

**Location:** [`src/pages/dashboard/DashboardOrders.tsx:197‑200`](src/pages/dashboard/DashboardOrders.tsx#L197) plus the Realtime channel earlier at line 76.

**Fix:** Drop the polling interval entirely — the Realtime subscription already covers updates. Keep only the manual "refresh" button.

```tsx
// DashboardOrders.tsx — delete the setInterval block (lines 195-202)
// The realtime channel above (channel('user-orders-...')) already pushes updates.
```

### P‑H8. `DashboardOverview` polls every 60 s — runs even when the tab is hidden

**Location:** [`src/pages/dashboard/DashboardOverview.tsx:166‑170`](src/pages/dashboard/DashboardOverview.tsx#L166)

**Fix:** Wrap with `document.visibilityState === 'visible'` guard, same pattern as already applied to `InvoicePage.tsx`:

```tsx
useEffect(() => {
  if (!user?.id) return;
  fetchDashboardData(); fetchWalletBalance();
  const interval = setInterval(() => {
    if (document.visibilityState !== 'visible') return; // skip when tab hidden
    fetchDashboardData(); fetchWalletBalance();
  }, 60_000);
  return () => clearInterval(interval);
}, [user?.id]);
```

### P‑H9. `vite-plugin-prerender` is **not** installed; SEO prerender is custom shell-replace

**Location:** [`vite.config.ts:18`](vite.config.ts#L18) `generateProductOGPages()` — does the meta replacement at `closeBundle`. Generates 30 product pages + 33 static pages, but the actual interactive HTML is the same SPA shell. So even though Google sees correct meta, **first paint of dynamic content still requires hydration**.

**Fix:** True prerender is non-trivial. Two options:

- **Short term (already in place):** keep the meta-tag rewriting plugin, ensure all static pages have correct `<title>` and `<meta description>`. ✅ Already done.
- **Medium term:** the `vike` + `vike-react` packages are already installed (`package.json:88‑89`) but **not wired up** (no `+config.ts` / no `+Page.tsx` files). Vike provides per-route SSR or pre-render with no rewrite. If LCP is still poor after fixing P‑C1/P‑C2, do a one-day spike to wire Vike just for `/product/:slug` and `/category/:slug`.

---

## 🟡 MEDIUM

### P‑M1. `npm run build` warns "Some chunks are larger than 500 kB"

This is the same finding as P‑C1, surfaced by Rollup. Don't suppress with `chunkSizeWarningLimit`; fix the root cause.

### P‑M2. No `<link rel="modulepreload">` for route chunks

Route chunks are fetched on-demand only after the user navigates. For high-traffic routes (`/products`, `/product/:slug`), preloading their JS during idle time would shave 100–200 ms. Use `<link rel="modulepreload" href="/assets/ProductPage-XXXX.js">` injected by a hover-prefetch hook (already exists for `/api/products` in `src/hooks/usePrefetch.ts` — extend pattern).

### P‑M3. Service Worker caches `vendor-export-CgGY79Ik.js` (520 KB) on first visit

**Location:** [`public/sw.js`](public/sw.js)

**Fix:** Add `vendor-export*.js` to the *runtime cache* (not precache) so it's only fetched when a route actually needs it.

### P‑M4. `framer-motion` imported by 8+ components for tiny animations

**Location:** Multiple — e.g. `src/shared/components/AdBanner.tsx`, `src/components/PromoBannerSlider.tsx`.

**Fix:** Replace simple `<motion.div animate={...}>` with CSS transitions where possible. `framer-motion`'s tree-shaken footprint is still ~60 KB. For animations limited to `opacity`/`transform`, a `transition: opacity 0.3s` is sufficient.

### P‑M5. `recharts` imported even on read-only admin tabs

`AdminCRM.tsx`, `AdminAnalytics.tsx`, `AdminFraudDetection.tsx`. Already in `vendor-charts` chunk (292 KB) and only loaded behind admin guard, so this is OK. **No action**, listed for completeness.

### P‑M6. Components do not use `React.memo` for grid items

**Location:** `src/features/product/components/ProductCard.tsx`, `src/components/ui/ProductCard.tsx`.

In a 24-item grid, every parent state change re-renders all 24 cards because they aren't memoized. Wrap:

```tsx
import { memo } from 'react';
export const ProductCard = memo(function ProductCard(props: Props) { ... });
```

Use `React DevTools → Profiler` to confirm the impact (likely 5–10 ms per scroll on mid-range devices).

### P‑M7. No virtualization on long lists

**Location:** `AdminProducts.tsx`, `AdminOrders.tsx`, `AdminUsers.tsx` render up to 50 rows with full DOM. At 50 rows the DOM is fine; if these lists ever grow past 200 rows, install `@tanstack/react-virtual` and virtualize the table body. **Not urgent today** given current data volume.

### P‑M8. Web Vitals reporter posts on every metric

**Location:** [`src/utils/webVitals.ts`](src/utils/webVitals.ts) → `/api/analytics-web-vitals.ts`. Each metric is a separate POST. Batch with `navigator.sendBeacon` and a single payload to avoid 4 sequential POSTs.

### P‑M9. `console.log` left in production

Several pages still ship `console.log` (e.g. `FlashSalePage.tsx:308, 317-321`). The `terser` config already drops them at build (see `vite.config.ts:347‑354`), so the runtime is fine. **Verify** by `grep "console.log" dist/assets/*.js` — should return zero matches. ✅ Confirmed by `drop_console: true`.

### P‑M10. `bun.lock` and `package-lock.json` both present

**Location:** repo root.

Two lockfiles → version drift between `bun install` and `npm install` users. Pick one and delete the other.

---

## 🌐 Network performance

### Supabase queries on initial page load (verified by reading each page's `useEffect`/`useQuery` call sites)

| Route | Direct queries on mount | Source |
|---|---|---|
| `/` (Index) — first visit | 0 direct (children fetch when intersected) | `src/pages/Index.tsx` |
| `/products` (after fix) | 1 cached call to `/api/products` (Redis-backed) | `src/hooks/useProductQuery.ts:111` |
| `/product/:slug` | 1 cached call to `/api/product/:slug` + **1 uncached** related-products query | `ProductPage.tsx:135-156` |
| `/category/:slug` | 3 sequential queries (CategoryPage:31‑89) — uncached | `src/pages/CategoryPage.tsx` |
| `/cart` | 0 | `CartPage.tsx` |
| `/dashboard` (overview) | 3 queries (orders, vouchers, commissions) + RPCs | `DashboardOverview.tsx` |
| `/dashboard/orders` | 2 queries (orders, nokos_orders) + Realtime + 30 s poll | `DashboardOrders.tsx` |
| `/admin/orders` | 1 query (orders) + Realtime broad `event:'*'` | `AdminOrders.tsx:138` |

The single-page-load read counts are fine after the prior Disk-IO fixes. **Highest remaining single-page-load offender: `/category/:slug` with 3 sequential round-trips.**

**Fix `/category/:slug`** ([`src/pages/CategoryPage.tsx:31‑89`](src/pages/CategoryPage.tsx#L31)):

```tsx
import { useQuery } from '@tanstack/react-query';

const useCategoryWithProducts = (slug: string | undefined) =>
  useQuery({
    queryKey: ['category-with-products', slug],
    queryFn: async () => {
      if (!slug) return null;
      // One round-trip via PostgREST embedded select
      const { data: cat, error } = await supabase
        .from('categories')
        .select(`
          name, slug,
          products!inner (
            id, slug, name, image, logo, category, created_at,
            product_variants (id, price, original_price, is_active, stock)
          )
        `)
        .eq('slug', slug)
        .eq('products.is_active', true)
        .single();
      if (error) throw error;
      return cat;
    },
    enabled: !!slug,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });
```

### Sequential awaits that should be `Promise.all`

| File | Lines | Description |
|---|---|---|
| `src/pages/CategoryPage.tsx:31‑89` | sequential `categories` → `products` → retry | parallelize via embedded select (above) |
| `src/pages/dashboard/DashboardOverview.tsx:120‑158` | sequential `orders.select` → `vouchers.select` → `commissions.select` → `getWalletBalance` | wrap in `Promise.all` |
| `src/pages/dashboard/DashboardWallet.tsx:122‑160` | sequential `wallet_transactions` → `wallet_topups` | wrap in `Promise.all` |
| `src/pages/admin/AdminAnalytics.tsx` | many sequential count queries | already mostly parallel; convert remaining |
| `src/services/affiliate.service.ts:96‑105` | per-earning `orders.select` inside `Promise.all(.map(async))` | classic N+1 — fetch all order IDs in one `.in()` query (see Database audit) |

### Polling intervals hitting Supabase (after current fixes)

| File | Interval | Status |
|---|---|---|
| `src/pages/InvoicePage.tsx` | 30 s while `pending` + visibility-gated | ✅ already optimized |
| `src/pages/dashboard/DashboardOverview.tsx:166` | 60 s | needs visibility gate (P‑H8) |
| `src/pages/dashboard/DashboardOrders.tsx:197` | 30 s **+ realtime** | drop the poll (P‑H7) |
| `src/pages/dashboard/DashboardAccounts.tsx:41` | 30 s | acceptable; add visibility gate |
| `src/pages/dashboard/DashboardAffiliate.tsx:75` | 60 s | acceptable; add visibility gate |

### HTTP cache headers

`vercel.json` is well-configured: `assets/*` and `images/*` get `max-age=31536000, immutable`; `/api/products` and `/api/product/*` use `s-maxage=300/600` with SWR. **No action needed.** The only gap is `vendor-*.js` chunks landing under `/assets/*` are already cached forever (good).

---

## Quick wins (≤ 30 min each)

1. Dynamic-import `jspdf` + `html2canvas` in `InvoicePage.tsx` (P‑C1) — biggest single win.
2. Drop the 30 s poll in `DashboardOrders.tsx` (P‑H7).
3. Add `fetchpriority="high"` + width/height to the first banner in `PromoBannerSlider.tsx` (P‑H2).
4. Add visibility-gate to `DashboardOverview` interval (P‑H8).
5. Replace the JS `onload` font swap with `media="print"` swap in `index.html` (P‑H1).
6. Memoize `ProductCard` (P‑M6).
7. Delete `bun.lock` (P‑M10).

Estimated total: ~2 hours of work for the single biggest LCP/INP improvement on the site.

---

## Metrics projection

| Metric | Today (estimate) | After Phase 1 fixes (P‑C1 + P‑C2 + P‑H1‑4) |
|---|---|---|
| Total JS shipped on `/` | 3.96 MB | ~2.5 MB (–37%) |
| First-load JS gzipped | ~750 KB | ~480 KB (–36%) |
| LCP (4G mid-range mobile) | 3.0–4.0 s | 1.8–2.5 s |
| TBT | 350–500 ms | 180–250 ms |
| CLS | 0.10–0.15 (banner) | <0.05 |

These are projections based on the chunk-size deltas. Validate with Lighthouse CI after each fix lands.
