# 🔎 SEO Audit — zuxop.com

**Date:** 2026‑05‑18
**Stack:** Vite SPA + react-helmet-async + custom `vite.config.ts` HTML rewrite plugins
**Existing assets:** `public/sitemap.xml` ✅, `public/robots.txt` ✅, build-time per-product OG generation ✅, build-time static-page meta generation ✅, Organization + WebSite JSON-LD in `index.html` ✅.

The SEO baseline is already strong. This audit focuses on the gaps.

---

## §1  Page-by-page meta status

Source: enumerated from `src/pages/` files + `src/shared/components/SEO.tsx` + `vite.config.ts` rewrite map.

### Public marketing routes — full meta ✅

| Page | Title | Description | Canonical | OG | Twitter | JSON-LD | Status |
|---|:--:|:--:|:--:|:--:|:--:|:--:|---|
| `/` (Index) | ✅ | ✅ | ✅ | ✅ | ✅ | Org + WebSite + (per-product injected at build) | Strong |
| `/products` | ✅ | ✅ | ✅ | ✅ | ✅ | ItemList + Breadcrumb | Strong |
| `/product/:slug` | ✅ (per-product) | ✅ | ✅ | ✅ | ✅ | Product + Breadcrumb + FAQ | Strong (inject + helmet) |
| `/category/:slug` | ⚠️ derived | ⚠️ derived | ❌ no override | ❌ | ❌ | ❌ | **Gap** |
| `/categories` | ✅ | ✅ | ✅ | ✅ | ✅ | — | Decent |
| `/articles`, `/article/:slug` | ✅ | ✅ | ✅ | ✅ | ✅ | Article + ItemList + Breadcrumb | Strong |
| `/sale` (FlashSale) | ✅ | ✅ | ❌ no canonical override | ❌ | ❌ | ❌ | **Gap** |
| `/new-arrivals` | ✅ | ✅ | ✅ | ✅ | ✅ | ItemList + Breadcrumb | Strong |
| `/bundle-deals` | ✅ | ✅ | ✅ | ✅ | ✅ | Product + ItemList | Strong |
| `/bundle-deals/:slug` | ✅ | ✅ | ✅ | ✅ | ✅ | Product + Breadcrumb + FAQ | Strong |
| `/best-sellers` | ✅ | ✅ | ⚠️ uses MOCK data | ⚠️ | ⚠️ | aggregateRating with FAKE numbers | **Risk: Google manual action** |
| `/cara-order`, `/coin-cashback`, `/faq`, `/jasa` | ✅ | ✅ | ✅ | ✅ | ✅ | partial | OK |
| `/terms`, `/privacy`, `/refund` | ✅ | ✅ | ❌ no canonical override (uses default) | ❌ | ❌ | ❌ | **Gap** |
| `/compare` | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | **Missing entirely** |
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback` | ✅ noindex | ✅ | — | — | — | — | Correct (should be `noindex`) |

### PPOB routes — handled at build time ✅

`vite.config.ts:130‑182` (`staticPagesSEO` map) generates static `dist/<route>/index.html` with full title/description/canonical/OG/Twitter for: `pulsa`, `paket-data`, `listrik`, `pdam`, `bpjs`, `voucher`, `ppob`, plus games, info, terms, privacy, refund, faq, jasa, register, login, dashboard tabs, cart. Crawlers get a fully meta-tagged HTML for these on first request. **OK.**

### Nokos routes — locale-prefixed catch-all

`/nokos`, `/nokos/:countrySlug`, `/nokos/:countrySlug/:serviceSlug`. Vercel `rewrites` send these through `/api/seo-prerender` (`vercel.json:80‑96`). For crawlers this generates per-service meta server-side. ✅ already in place.

### Dashboard routes — `noindex` desired

| Page | Meta status | Issue |
|---|---|---|
| `/dashboard` (overview) | `<Helmet>` title only, no `noindex` | should add `<meta name="robots" content="noindex">` at the layout |
| All `/dashboard/*` children | inconsistent | `DashboardProfile` and a few others set `noindex`; `DashboardWallet`, `DashboardOrders`, `DashboardAccounts`, `DashboardWithdraw`, `DashboardAffiliate` set title/desc but not robots |

**Fix:** add `noIndex` once at the layout:

```tsx
// src/pages/dashboard/DashboardLayout.tsx — add at top of return
import { Helmet } from 'react-helmet-async';
…
<Helmet>
  <meta name="robots" content="noindex, nofollow" />
</Helmet>
```

### Admin routes — `noindex` mandatory

All 28 admin pages currently inherit the homepage `<title>` and `<meta description>` from `index.html`. None set `<meta robots>`. Although `robots.txt` blocks `/admin/`, that only stops well-behaved crawlers. Add a layout-level `noindex`:

```tsx
// src/pages/admin/AdminLayout.tsx — add at top of return
<Helmet>
  <title>Admin — Zuxop</title>
  <meta name="robots" content="noindex, nofollow" />
</Helmet>
```

### Pages missing meta (must fix)

1. **`/compare`** ([`src/pages/ComparePage.tsx`](src/pages/ComparePage.tsx)) — no Helmet, no SEO. Inherits homepage meta.

   ```tsx
   // src/pages/ComparePage.tsx — top of return
   <Helmet>
     <title>Bandingkan Produk Digital | Zuxop</title>
     <meta name="description" content="Bandingkan harga dan fitur produk digital di Zuxop. Pilih yang paling sesuai kebutuhan Anda." />
     <link rel="canonical" href="https://zuxop.com/compare" />
     <meta name="robots" content="noindex, follow" />
   </Helmet>
   ```

2. **`/terms`, `/privacy`, `/refund`** — currently set title + description via `<Helmet>` but lack canonical + OG. Replace each component's meta block with the shared `<SEO>` wrapper:

   ```tsx
   // src/pages/TermsPage.tsx (and Privacy / Refund)
   import SEO, { getSeoConfigs } from '@/shared/components/SEO';
   import { useLocale } from '@/context/LocaleContext';
   …
   const { locale } = useLocale();
   <SEO {...getSeoConfigs(locale).terms} canonicalPath="/terms" />
   ```

3. **`/category/:slug`** — `CategoryPage.tsx` uses `<SEO>` but with derived title only. Add a `<JSON-LD>` ItemList + Breadcrumb:

   ```tsx
   // src/pages/CategoryPage.tsx — pass jsonLd to <SEO>
   const jsonLd = [
     {
       '@context': 'https://schema.org',
       '@type': 'BreadcrumbList',
       itemListElement: [
         { '@type': 'ListItem', position: 1, name: 'Beranda', item: `https://zuxop.com/${locale}` },
         { '@type': 'ListItem', position: 2, name: 'Kategori', item: `https://zuxop.com/${locale}/categories` },
         { '@type': 'ListItem', position: 3, name: category?.name ?? slug, item: `https://zuxop.com/${locale}/category/${slug}` },
       ],
     },
     {
       '@context': 'https://schema.org',
       '@type': 'ItemList',
       itemListElement: products.slice(0, 10).map((p, i) => ({
         '@type': 'ListItem', position: i + 1, name: p.name,
         url: `https://zuxop.com/${locale}/product/${p.slug}`,
       })),
     },
   ];
   ```

---

## §2  Sitemap & robots

### `public/sitemap.xml` and the build-time generator

`vite.config.ts:566‑680` (`generateSitemap()`) emits 612 URLs (153 pages × 4 locales: id/en/ms/x-default) with proper hreflang alternates. ✅ Strong.

**Two concerns:**

1. **Static product list.** The sitemap includes `/product/<slug>` for every entry in `src/data/products.ts` (compile-time array). It does **not** read from the live `products` Supabase table. New products created via `/admin/products` only appear in the sitemap on the next deploy.

   **Fix — runtime sitemap via API route:** the codebase already has `api/sitemap.ts`. The vercel.json rewrite at line 49 already maps `/sitemap.xml → /api/sitemap`. **Verify that endpoint reads from Supabase.** If not, replace its body with:

   ```ts
   // api/sitemap.ts (replacement)
   import { getServerSupabase } from './_lib/supabase';
   import { redis, isRedisConfigured } from './_lib/redis';

   export const config = { runtime: 'nodejs' };

   const SITE = 'https://zuxop.com';
   const LOCALES = ['id', 'en', 'ms'];
   const STATIC_PATHS = [
     { path: '/', priority: 1.0, changefreq: 'daily' },
     { path: '/products', priority: 0.9, changefreq: 'daily' },
     { path: '/categories', priority: 0.8, changefreq: 'weekly' },
     { path: '/articles', priority: 0.7, changefreq: 'weekly' },
     { path: '/faq', priority: 0.5, changefreq: 'monthly' },
     { path: '/terms', priority: 0.4, changefreq: 'monthly' },
     { path: '/privacy', priority: 0.4, changefreq: 'monthly' },
     { path: '/refund', priority: 0.4, changefreq: 'monthly' },
     { path: '/sale', priority: 0.9, changefreq: 'daily' },
     { path: '/new-arrivals', priority: 0.8, changefreq: 'daily' },
     { path: '/bundle-deals', priority: 0.8, changefreq: 'weekly' },
     // ... add the rest from vite.config.ts:580-655
   ];

   export default async function handler(req: Request) {
     const cacheKey = 'sitemap:xml:v2';
     if (isRedisConfigured) {
       const cached = await redis.get(cacheKey);
       if (cached) return new Response(cached, { headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'public, max-age=86400, s-maxage=86400' } });
     }

     const sb = getServerSupabase();
     const today = new Date().toISOString().split('T')[0];

     // Live products
     const { data: products } = await sb.from('products').select('slug, updated_at').eq('is_active', true);
     const { data: cats } = await sb.from('categories').select('slug, updated_at').eq('is_active', true);
     const { data: bundles } = await sb.from('bundle_deals').select('slug, updated_at').eq('is_active', true);

     const urls: { path: string; lastmod: string; priority: number; changefreq: string }[] = [];

     for (const s of STATIC_PATHS) urls.push({ ...s, lastmod: today, path: s.path });
     for (const p of products || []) urls.push({ path: `/product/${p.slug}`, lastmod: (p.updated_at ?? today).split('T')[0], priority: 0.9, changefreq: 'daily' });
     for (const c of cats || []) urls.push({ path: `/category/${c.slug}`, lastmod: (c.updated_at ?? today).split('T')[0], priority: 0.8, changefreq: 'weekly' });
     for (const b of bundles || []) urls.push({ path: `/bundle-deals/${b.slug}`, lastmod: (b.updated_at ?? today).split('T')[0], priority: 0.7, changefreq: 'weekly' });

     // Build XML with hreflang alternates per locale + x-default
     const head = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">';
     const body = urls.map(u => {
       const variants = [
         ...LOCALES.map(l => ({ locale: l, path: `/${l}${u.path === '/' ? '' : u.path}` })),
         { locale: 'x-default', path: u.path },
       ];
       return variants.map(v => `
         <url>
           <loc>${SITE}${v.path}</loc>
           ${variants.map(a => `<xhtml:link rel="alternate" hreflang="${a.locale}" href="${SITE}${a.path}"/>`).join('')}
           <lastmod>${u.lastmod}</lastmod>
           <changefreq>${u.changefreq}</changefreq>
           <priority>${u.priority}</priority>
         </url>`).join('');
     }).join('');
     const xml = `${head}${body}\n</urlset>`;

     if (isRedisConfigured) await redis.set(cacheKey, xml, { ex: 86400 });
     return new Response(xml, { headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'public, max-age=86400, s-maxage=86400' } });
   }
   ```

2. **`bundle-deals/:slug`** is missing from the static sitemap routes list in `vite.config.ts:578‑655`. Add it (or rely on the runtime endpoint above).

### `public/robots.txt`

Already sane. One precision tweak: the current file disallows `/invoice/` (correct — these are PII) and `/cart` (correct), but **misses `/checkout`** (no route exists yet but in case). Add:

```
Disallow: /checkout
Disallow: /mock-payment
```

`mock-payment` is currently reachable — block it from indexing.

---

## §3  JSON-LD inventory

| Schema type | Where | Status |
|---|---|---|
| Organization | [`index.html:107‑125`](index.html#L107) | ✅ |
| WebSite + SearchAction | [`index.html:128‑142`](index.html#L128) | ✅ |
| Product | per-product injection at `vite.config.ts:99‑113` + per-product Helmet in `ProductPage.tsx` | ✅ |
| BreadcrumbList | `ProductPage.tsx`, `BundleDetailPage.tsx`, `NewArrivalsPage.tsx`, `BundleDealsPage.tsx`, `ArticlesPage.tsx` | ✅ partial |
| FAQPage | `FAQPage.tsx`, `BundleDetailPage.tsx` | ✅ |
| ItemList | `ProductsPage.tsx`, `NewArrivalsPage.tsx`, `BundleDealsPage.tsx`, `ArticlesPage.tsx` | ✅ |
| Article | `ArticlePage.tsx` | ✅ |
| **AggregateRating** | `BestSellersPage.tsx` (FAKE numbers) | 🚨 **risk** |

### Missing schemas to add

1. **Breadcrumb on `/category/:slug`** — see fix above in §1.
2. **Breadcrumb on `/articles/:slug`** — verify; add if missing.
3. **LocalBusiness or OnlineBusiness on `/`** in addition to Organization — communicates the Indonesian operating context (`@type: "OnlineBusiness", areaServed: { @type:"Country", name:"Indonesia" }`). Optional.

### Critical: remove fake `aggregateRating`

[`src/pages/BestSellersPage.tsx`](src/pages/BestSellersPage.tsx) emits JSON-LD claiming `aggregateRating` for products that don't have real reviews ([`BestSellersPage.tsx:78‑92`](src/pages/BestSellersPage.tsx#L78), data from `MOCK_BESTSELLERS`). Google considers this a "Fake reviews" violation per [Google rich-results structured data guidelines](https://developers.google.com/search/docs/appearance/structured-data/sd-policies). Either:

- **Replace** `MOCK_BESTSELLERS` with a real query against `order_items` aggregated by `product_id`, OR
- **Drop** the JSON-LD from this page until real review data is available.

```tsx
// BestSellersPage.tsx — minimal patch: drop aggregateRating, keep the page
// Remove the `aggregateRating` block from the JSON-LD object in the <Helmet>.
```

---

## §4  React SPA SEO problem

The site is a Vite SPA. Plain crawlers get the JS shell; Googlebot does render JS but Bingbot, social-media bots, and many local Indonesian aggregators do not. The codebase already mitigates this with two layers:

1. **Build-time meta rewrite plugins** (`vite.config.ts:18‑113` for products, `:130‑305` for static routes). 30 product pages and 33 static pages get correctly meta-tagged HTML in `dist/`.
2. **Vercel rewrite to `/api/seo-prerender`** ([`vercel.json:80‑96`](vercel.json#L80)) for `/product/:slug`, `/nokos/...`, `/games/...`, `/ppob/...`. The endpoint must inject correct meta tags at request time.

### Recommended next step: prerender via Vike (already installed)

`vike@0.4.259` and `vike-react@0.6.21` are in `package.json` but **not configured**. Wiring Vike for `/product/:slug` and `/category/:slug` only would give true SSR with no rewrite. The migration is incremental:

```ts
// pages/+config.ts
export default {
  prerender: true,
  passToClient: ['pageProps', 'product', 'category'],
};

// pages/product/@slug/+Page.tsx → re-exports the existing ProductPage
// pages/product/@slug/+data.ts → fetches the product server-side
```

This is a 1–2 day spike. **Lower-effort alternative:** keep the existing rewrites and confirm `api/seo-prerender.ts` returns correct meta for every dynamic route. Run `curl -A "Googlebot" https://zuxop.com/id/product/<slug>` and inspect the response — should contain `<title>` with product name and `<meta property="og:image">` with product logo.

---

## §5  URL structure

| Route pattern | SEO-friendly? | Notes |
|---|---|---|
| `/:locale/product/:slug` | ✅ | clean, descriptive |
| `/:locale/category/:slug` | ✅ | clean |
| `/:locale/article/:slug` | ✅ | clean |
| `/?search=foo` | ⚠️ | search param disallowed in robots.txt — good |
| `/products?sort=...&filter=...` | ⚠️ | likewise disallowed |
| `/invoice/:code` | ✅ + `noindex` | correct |
| `/access/:token` | ✅ + `noindex` | correct |
| Locale-prefixed routes | ✅ | hreflang properly emitted |
| `/2026/02/review-capcut-pro.html` (legacy Blogspot) | ✅ | redirected via `vercel.json:9‑22` |

Canonicals: `<SEO>` component at [`src/shared/components/SEO.tsx:81`](src/shared/components/SEO.tsx#L81) builds `${BASE_URL}/${lang}${canonicalPath}` for every page that calls it. Pages using only `<Helmet>` (Terms, Privacy, Refund, FlashSale) miss the canonical → see §1 fixes.

---

## §6  Core Web Vitals impact on SEO

Cross-reference with `AUDIT_PERFORMANCE.md`:

- **LCP** is currently bottlenecked by the 552 KB unnamed vendor chunk (`P‑C1`). Fixing P‑C1 + P‑H2 (banner fetchpriority) projects LCP from 3.0–4.0 s → 1.8–2.5 s. That moves the homepage out of "needs improvement" into "good" per Google's [Core Web Vitals thresholds](https://web.dev/articles/vitals).
- **CLS** is currently 0.10–0.15 from the banner skeleton/image height mismatch (`P‑H3`). Fix → <0.05.
- **INP** is dominated by the homepage initial JS evaluation (~300–500 ms TBT). The chunk-split fix + lazy CartSidebar/NotificationBell will halve this.

These three together influence the [Page Experience signal](https://developers.google.com/search/docs/appearance/page-experience). Worth investing the ~2 hours estimated in `AUDIT_PERFORMANCE.md` Quick Wins.

---

## §7  Action checklist

| # | Action | Effort | Impact |
|---|---|---|---|
| 1 | Drop fake `aggregateRating` JSON-LD from `BestSellersPage.tsx` | 5 min | **Critical** — Google policy compliance |
| 2 | Add `noindex` `<Helmet>` to `DashboardLayout` and `AdminLayout` | 10 min | Prevents accidental indexing of user data |
| 3 | Add full meta to `ComparePage.tsx` | 5 min | Closes one of the only pages without meta |
| 4 | Replace `Helmet` with shared `<SEO>` on Terms/Privacy/Refund | 15 min | Consistent canonical + OG |
| 5 | Add Breadcrumb + ItemList JSON-LD to `CategoryPage.tsx` | 20 min | Enables Google rich-result chips |
| 6 | Verify / replace `api/sitemap.ts` to read live products (§2.1) | 30 min | Sitemap reflects new products without redeploy |
| 7 | Add `Disallow: /checkout`, `Disallow: /mock-payment` to robots.txt | 1 min | Hygiene |
| 8 | (Optional) Wire Vike for `/product/:slug` SSR | 1–2 days | True SSR for the highest-volume route |

Total mandatory work: **~1 hour** for items 1–7. Items 1, 2, 6 are highest priority.
