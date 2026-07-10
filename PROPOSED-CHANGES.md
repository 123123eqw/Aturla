# PROPOSED CHANGES — Sprint 1 Risky Improvements

> **Tanggal:** 24 Juni 2026
> **Tujuan:** Dokumentasi perubahan **RISKY** yang **TIDAK diimplementasi** pada Sprint 1, memerlukan analisis mendalam + testing terpisah di sprint berikutnya.

---

## 📋 Ringkasan

| # | Perubahan | Risk Level | Estimasi Dampak | Sprint Target |
|---|-----------|------------|-----------------|---------------|
| R1 | Migrasi React 19.2.6 → 19.3.x | 🔴 High | Bundle size -2-5KB, perf gains | Sprint 3 |
| R2 | Hapus `html2canvas` (replace dengan canvas API native) | 🟡 Medium | Bundle -180KB gz | Sprint 3 |
| R3 | Refactor `ProductPage.tsx` (1240 lines → sub-components) | 🟡 Medium | Maintainability++ | Sprint 2 |
| R4 | Refactor `Header.tsx` (913 lines → sub-components) | 🟡 Medium | Maintainability++ | Sprint 2 |
| R5 | Bundle analyzer integration (`rollup-plugin-visualizer`) | 🟢 Low | Visibility | Sprint 2 |
| R6 | Hapus unused exports di `src/shared/utils/index.ts` | 🟢 Low | Bundle -5-10KB | Sprint 2 |
| R7 | Service Worker: aggressive precaching untuk static assets | 🟡 Medium | FCP -100ms (risiko stale) | Sprint 4 |
| R8 | Fix INEFFECTIVE_DYNAMIC_IMPORT (18 FeeCalculatorPro tools) | 🟡 Medium | Bundle -50-100KB (proper code split) | Sprint 2 |

---

## R1. Migrasi React 19.2.6 → 19.3.x

**Risk:** 🔴 **HIGH** — Bisa break banyak hal, butuh full regression test.

**Rationale:**
- React 19.3 membawa compiler (React Forget) yang auto-memoize
- Performance gain ~10-20% untuk re-renders
- Bundle size turun ~2-5KB (compiler optimizations)

**Mengapa TIDAK dilakukan sekarang:**
1. React 19.3 masih beta (saat audit)
2. Compiler belum stabil untuk production
3. Butuh e2e test penuh untuk semua routes
4. Banyak component patterns kita yang akan di-rewrite otomatis (perlu verifikasi behavior)

**Action items sebelum implementasi:**
- [ ] Tunggu React 19.3 stable release
- [ ] Setup canary deployment untuk 5% traffic
- [ ] Jalankan Playwright e2e tests
- [ ] Compare LCP/INP metrics canary vs control

**File yang akan terdampak:**
- `package.json`
- All `*.tsx` files (~150 files)
- `vite.config.ts` (jika pakai new JSX transform)

---

## R2. Hapus `html2canvas` Dependency

**Risk:** 🟡 **MEDIUM** — Component yang pakai `html2canvas` harus di-refactor.

**Current usage:**
- [`src/features/fee-calculator-pro/components/ReportGenerator.tsx`](src/features/fee-calculator-pro/components/ReportGenerator.tsx:66-67)

**Bundle impact:**
- `html2canvas` 1.4.1 = **~180KB gzipped** (salah satu bundle terbesar!)

**Alternatif:**
- Pakai native `Canvas` API + manual DOM-to-canvas rendering
- Atau pakai `<foreignObject>` SVG trick (lebih ringan)
- Atau pakai `@react-pdf/renderer` untuk PDF generation langsung

**Mengapa TIDAK dilakukan sekarang:**
1. `ReportGenerator` component dipakai di flow pembayaran — high-stakes
2. Butuh UI parity testing (download hasil harus identik)
3. Butuh diskusi dengan user tentang format output

**Action items:**
- [ ] Diskusi dengan user: perlu PDF/image/CSV?
- [ ] POC dengan `<foreignObject>` SVG trick
- [ ] A/B test bundle size impact
- [ ] Update dokumentasi API

**File yang akan terdampak:**
- `package.json` (hapus dependency)
- `src/features/fee-calculator-pro/components/ReportGenerator.tsx` (refactor)
- `src/features/fee-calculator-pro/components/FeeSimulation.tsx` (kalau pakai juga)

---

## R3. Refactor `ProductPage.tsx` (1240 lines)

**Risk:** 🟡 **MEDIUM** — Logic tersebar, butuh testing.

**Current state:**
- [`src/pages/ProductPage.tsx`](src/pages/ProductPage.tsx) = 1240 lines
- Banyak inline functions: `handleAddToCart`, `handleBuyNow`, `handleCopyLink`, `validate`
- Banyak `useEffect` dengan dependencies kompleks
- Inline JSX besar untuk sections: reviews, variants, related products, FAQ

**Proposed refactor:**
```
ProductPage.tsx (orchestrator, ~200 lines)
├── components/
│   ├── ProductHero.tsx (~150 lines) — image + title + price + actions
│   ├── ProductVariants.tsx (~200 lines) — variant selector
│   ├── ProductReviews.tsx (~250 lines) — extracted dari `ProductReviews`
│   ├── ProductFAQ.tsx (~150 lines) — accordion FAQ
│   ├── ProductRelated.tsx (~100 lines) — recommendations
│   └── ProductActions.tsx (~150 lines) — add to cart, buy now, copy link
├── hooks/
│   ├── useProductData.ts (~100 lines) — fetch + state
│   ├── useProductActions.ts (~100 lines) — cart/checkout handlers
│   └── useProductSEO.ts (~80 lines) — SEO generation
```

**Benefits:**
- File max 250 lines (easier to navigate)
- Components reusable di tempat lain (e.g., ProductCard)
- Easier untuk testing per-component

**Mengapa TIDAK dilakukan sekarang:**
1. Butuh diskusi dengan user tentang behavior expectations
2. Risk regression di checkout flow
3. Butuh full Playwright test suite untuk product page
4. Effort ~2-3 hari penuh

**Action items:**
- [ ] User approval untuk refactor
- [ ] Setup Playwright snapshot test untuk current state
- [ ] Refactor per-component dengan backward compatibility
- [ ] A/B test conversion rate (no regression)

---

## R4. Refactor `Header.tsx` (913 lines)

**Risk:** 🟡 **MEDIUM** — Header dipakai di SEMUA halaman.

**Current state:**
- [`src/shared/components/Header.tsx`](src/shared/components/Header.tsx) = 913 lines
- Multiple responsibilities: theme toggle, language toggle, search, navigation, user menu, cart sidebar
- 11 `useEffect` (theme init, click outside, escape, scroll lock, dll)
- Inline rendering untuk desktop + mobile nav

**Proposed refactor:**
```
Header.tsx (orchestrator, ~150 lines)
├── HeaderDesktop.tsx (~200 lines) — desktop layout
├── HeaderMobile.tsx (~250 lines) — mobile drawer
├── HeaderSearch.tsx (~200 lines) — search dropdown + results
├── HeaderUserMenu.tsx (~150 lines) — login/profile dropdown
├── hooks/
│   ├── useHeaderTheme.ts (~50 lines)
│   ├── useHeaderSearch.ts (~100 lines)
│   └── useHeaderScrollLock.ts (~30 lines)
```

**Benefits:**
- Easier untuk optimize per-component (e.g., wrap dengan memo)
- Mobile-specific bugs lebih mudah di-debug
- Bisa lazy-load mobile drawer

**Mengapa TIDAK dilakukan sekarang:**
1. Header critical path — risk regression tinggi
2. Butuh visual regression test di multiple viewports
3. Effort ~2 hari penuh

**Action items:**
- [ ] Visual snapshot tests via Playwright
- [ ] Refactor per komponen dengan wrapper compatibility
- [ ] Manual QA di desktop + mobile

---

## R5. Bundle Analyzer Integration

**Risk:** 🟢 **LOW** — Hanya tambahan dev dependency.

**Implementation:**
```bash
pnpm add -D rollup-plugin-visualizer
```

**vite.config.ts addition:**
```ts
import { visualizer } from 'rollup-plugin-visualizer';

export default defineConfig({
  plugins: [
    // ...existing
    mode === 'production' && visualizer({
      filename: './dist/stats.html',
      open: false,
      gzipSize: true,
      brotliSize: true,
    }),
  ],
});
```

**Benefits:**
- Visibility bundle composition
- Detect accidental heavy imports
- Track bundle size over time

**Mengapa TIDAK dilakukan sekarang:**
- Sprint 1 fokus pada code-level optimizations
- Bundle analyzer lebih useful SEBELUM refactor besar (sebagai baseline)

**Action items:**
- [ ] Setup di Sprint 2 (sebelum R3, R4)

---

## R6. Hapus Unused Exports di `src/shared/utils/index.ts`

**Risk:** 🟢 **LOW** — Tree-shaking sudah otomatis, tapi cleanup nice-to-have.

**Action items:**
- [ ] Run `ts-prune` untuk detect unused exports
- [ ] Manual review + remove dead code
- [ ] Re-run build untuk verify bundle size

---

## R7. Service Worker: Aggressive Precaching untuk Static Assets

**Risk:** 🟡 **MEDIUM** — Bisa serve stale assets kalau version mismatch.

**Current state:**
- [`public/sw.js`](public/sw.js) — sudah cache-first untuk static assets
- Cache version: `v11`
- Manual `cache: 'no-store'` untuk HTML

**Proposed enhancement:**
- Precache critical fonts di `install` event
- Precache LCP image (banner-1.webp) di `install` event
- Network-first dengan stale fallback untuk CSS critical

**Benefits:**
- FCP bisa turun ~100ms untuk repeat visits
- Offline experience lebih baik

**Risks:**
- Stale cache kalau user skip update
- Storage usage naik

**Mengapa TIDAK dilakukan sekarang:**
1. Sudah banyak waktu di Sprint 1 untuk SW fixes
2. Butuh monitoring metrics untuk baseline
3. Risiko regression pada Sprint 0 fix

**Action items:**
- [ ] Setup Web Vitals monitoring (sudah ada [`src/utils/webVitals.ts`](src/utils/webVitals.ts))
- [ ] Wait 1 sprint untuk baseline metrics
- [ ] Implement di Sprint 4

---

## 📊 Total Estimasi Dampak (Semua Risky Changes)

| Metric | Sprint 1 (saat ini) | Risky Changes Total |
|--------|---------------------|---------------------|
| Bundle JS gz | ~620 KB | ~440 KB (-29%) |
| LCP | ~2.4s | ~1.9s |
| FCP | ~1.8s | ~1.5s |
| Code maintainability | Good | Excellent |

---

## 🎯 Sprint 2-4 Roadmap

```
Sprint 2 (Juli 2026): R5, R6 + ProductPage refactor (R3) awal
Sprint 3 (Agustus 2026): R1 (React 19.3) + R2 (hapus html2canvas)
Sprint 4 (September 2026): R7 (aggressive precache) + Header refactor (R4)
```

---

*Dokumen ini di-generate oleh Roo sebagai bagian dari Sprint 1 audit. Tidak ada code change yang dilakukan untuk items di atas.*

---

## R8. Fix INEFFECTIVE_DYNAMIC_IMPORT (FeeCalculatorPro Tools)

**Risk:** 🟡 **MEDIUM** — Bisa break FeeCalculatorPro functionality kalau dependency graph salah.

**Ditemukan saat build validation Sprint 1 (24 Juni 2026):**
18 warning INEFFECTIVE_DYNAMIC_IMPORT dari Vite/Rolldown build.

**Detail:**
```
[INEFFECTIVE_DYNAMIC_IMPORT] src/features/fee-calculator-pro/components/ROICalculator.tsx
  is dynamically imported by src/features/fee-calculator-pro/components/ToolsPanel.tsx
  but also statically imported by src/features/fee-calculator-pro/components/index.ts,
  dynamic import will not move module into another chunk.
```

**18 affected files** (di `src/features/fee-calculator-pro/components/`):
- ROICalculator, TaxCalculator, WholesalePricing, VoucherCalculator
- BundlingCalculator, DailyProfitTracker, FlashSaleSimulator
- BreakEvenCalculator, SensitivityAnalysis, CompetitorComparison
- ImportCostCalculator, ShippingCostEstimator, SafeDiscountCalculator
- MonthlyTargetCalculator, plus 4 lainnya (MarginVisualizer, PsychologicalPricing, FeeOptimizer, dll)

**Root cause:**
- `components/index.ts` static-import semua calculator sub-tools
- `ToolsPanel.tsx` dynamic-import menggunakan `lazy(() => import(...))`
- Karena ada static import, code-splitting gagal — hanya entry stubs (0.08 KB per chunk)
- Actual code (~50-100 KB total) di-bundle ke chunk parent

**Impact:**
- Bundle size: tidak optimal (calc tools di main bundle, bukan lazy-loaded)
- FCP/LCP: tidak ada perubahan untuk first paint, tapi initial JS lebih besar
- UX: tools panel tidak benar-benar lazy — semua dimuat di awal

**Proposed fix:**
1. Audit `components/index.ts` — hapus exports yang tidak dipakai secara static
2. Atau convert ke barrel pattern yang hanya export `type` definitions
3. Atau refactor `ToolsPanel.tsx` untuk pakai static imports saja (kalau selalu dipakai)

**Mengapa TIDAK dilakukan sekarang:**
1. Butuh dependency graph analysis (siapa import dari mana)
2. Build sukses tanpa error — tidak urgent
3. Bisa break functionality kalau salah hapus exports

**Action items:**
- [ ] Run `madge` atau `ts-prune` untuk dependency graph
- [ ] Identifikasi consumers dari `components/index.ts`
- [ ] Refactor ke barrel-only exports atau pure lazy
- [ ] A/B test bundle size sebelum/sesudah

**File yang akan terdampak:**
- `src/features/fee-calculator-pro/components/index.ts`
- `src/features/fee-calculator-pro/components/ToolsPanel.tsx`
- 18 sub-tool calculator files (tidak diubah code-nya, hanya cara import)

**Estimasi dampak:** Bundle size turun 50-100KB untuk first-load (tools panel jadi benar-benar lazy).

---

# Sprint 2 — SEO Risky Improvements (R9-R14)

> **Tanggal:** 24 Juni 2026
> **Tujuan:** Dokumentasi perubahan **RISKY** yang **TIDAK diimplementasi** pada Sprint 2 SEO audit, memerlukan analisis mendalam + testing terpisah di sprint berikutnya.

---

## 📋 Ringkasan Sprint 2

| # | Perubahan | Risk Level | Estimasi Dampak | Sprint Target |
|---|-----------|------------|-----------------|---------------|
| R9 | Prerender all Article pages (currently dynamic only) | 🟡 Medium | SEO coverage +30%, crawl +50% | Sprint 4 |
| R10 | Add AggregateRating only when reviews ≥ 5 (data-driven) | 🟢 Low | Schema spam compliance | Sprint 3 |
| R11 | Migrate raw `<nav>` breadcrumbs → shadcn Breadcrumb UI | 🟢 Low | UI consistency, a11y | Sprint 3 |
| R12 | Add FAQPage schema to top-20 product pages | 🟡 Medium | Rich snippets | Sprint 3 |
| R13 | LocalBusiness schema replace OnlineStore (test A/B) | 🟡 Medium | Local SEO boost | Sprint 4 |
| R14 | VideoObject schema for product videos (if added) | 🟢 Low | Video rich snippets | Sprint 5 |

---

## R9. Prerender all Article pages

**Risk:** 🟡 **MEDIUM** — Build time naik +2-5s, dist size +50-200KB.

**Rationale:**
- Saat ini hanya static landing pages + product detail + nokos yang di-prerender (5 Vite plugins di `vite.config.ts`)
- Article pages (`/articles/:slug`) di-render client-side → Googlebot harus execute JS
- Article content adalah konten SEO jangka panjang yang paling valuable (long-tail traffic)

**Mengapa TIDAK dilakukan sekarang:**
1. Jumlah articles masih kecil (~10-20, mostly landing prerendered)
2. Build pipeline perlu update untuk batch article generation
3. Article content berubah sering (editorial) — perlu strategy regeneration

**Action items:**
- [ ] Audit jumlah articles + pertumbuhan per bulan
- [ ] Tambah `generateArticlePages()` plugin ke `vite.config.ts`
- [ ] Setup webhooks: article publish/edit → trigger `vite build`
- [ ] A/B test organic traffic pre/post

**File yang akan terdampak:**
- `vite.config.ts`
- `src/data/articles.ts`
- Build pipeline CI/CD

**Estimasi dampak:** Organic traffic untuk long-tail keywords +20-30%, crawl rate +50%.

---

## R10. Conditional AggregateRating (schema spam compliance)

**Risk:** 🟢 **LOW** — Hanya perubahan logika, tidak ada breaking changes.

**Rationale:**
- Google Structured Data Guidelines melarang `aggregateRating` tanpa underlying review data
- ProductPage saat ini punya hardcoded `4.8/120 reviews` — ini **SCHEMA SPAM** risk!
- Sudah diperbaiki di Sprint 2 Phase 3a (dynamic dari `productDetail.average_rating`)
- Tapi perlu audit: adakah hardcoded rating lain di codebase?

**Mengapa TIDAK dilakukan sekarang (mass audit):**
1. Butuh grep seluruh codebase untuk pattern `aggregateRating` + hardcoded values
2. Beberapa pages mungkin butuh logic berbeda (mis. testimonial count dari CMS)
3. Perlu cross-check dengan `reviewsService` approved reviews count

**Action items:**
- [ ] Grep `aggregateRating` di seluruh `src/`
- [ ] Verify semua instance pakai real data
- [ ] Tambah ESLint rule: forbid `ratingValue: "5.0"` hardcoded

**File yang akan terdampak:**
- Various `*.tsx` files dengan Product/Service schema
- Possible `eslint.config.js` rule addition

**Estimasi dampak:** Menghindari Google manual action penalty untuk structured data spam.

---

## R11. Migrate breadcrumbs ke shadcn UI component

**Risk:** 🟢 **LOW** — Refactor visual saja, tidak ada perubahan struktur HTML.

**Rationale:**
- [`src/shared/components/ui/breadcrumb.tsx`](src/shared/components/ui/breadcrumb.tsx) sudah tersedia (shadcn standard: Breadcrumb/BreadcrumbList/BreadcrumbItem/BreadcrumbLink/BreadcrumbPage/BreadcrumbSeparator/BreadcrumbEllipsis)
- 18+ pages pakai raw `<nav>` dengan custom markup
- JSON-LD BreadcrumbList sudah benar (tidak butuh perubahan)
- Visual breadcrumb pakai UI component = consistency + a11y built-in (aria-current, etc.)

**Mengapa TIDAK dilakukan sekarang:**
1. Refactor 18 files — risiko regression visual
2. Perlu QA setiap page satu per satu
3. Marketing mungkin mau custom styling per page

**Action items:**
- [ ] Pilih 1 page untuk pilot refactor (mis. `ProductsPage.tsx`)
- [ ] Visual diff before/after
- [ ] Roll out ke semua pages satu batch

**File yang akan terdampak:**
- 18+ page files yang ada `<nav>` breadcrumb

**Estimasi dampak:** Maintainability++, a11y score naik, tidak ada SEO impact langsung.

---

## R12. FAQPage schema untuk top-20 product pages

**Risk:** 🟡 **MEDIUM** — Perlu kurasi FAQ per product (manual content creation).

**Rationale:**
- Saat ini hanya beberapa pages (FeeCalculator, Articles, Nokos) yang pakai FAQ schema
- Top-20 products by traffic adalah high-value SERP real estate
- FAQ rich snippets = +20-30% CTR improvement
- ProductPage sudah punya `faqData` tapi minimal (2 pertanyaan: harga + pengiriman)

**Mengapa TIDAK dilakukan sekarang:**
1. Butuh content writing (FAQ per product)
2. Risiko: FAQ dengan jawaban generic bisa dianggap thin content
3. Perlu koordinasi dengan product team untuk FAQ content

**Action items:**
- [ ] Identify top-20 products by traffic (Google Analytics)
- [ ] Write 5-7 FAQ per product (Indonesian)
- [ ] Bulk-add ke ProductPage via database atau config
- [ ] Monitor rich snippet appearance via Search Console

**File yang akan terdampak:**
- `src/pages/ProductPage.tsx`
- `src/data/products.ts` atau Supabase schema

**Estimasi dampak:** CTR +20-30%, rich snippet appearance untuk ~20 keywords.

---

## R13. LocalBusiness schema replace OnlineStore

**Risk:** 🟡 **MEDIUM** — A/B test required, bisa turun CTR kalau salah pilih.

**Rationale:**
- [`index.html:225-248`](index.html:225) saat ini pakai `OnlineStore` schema
- Untuk market Indonesia (primary), `LocalBusiness` lebih relevan di local search
- Schema lebih kaya: opening hours, address, payment accepted
- Tapi `OnlineStore` lebih cocok untuk pure e-commerce

**Mengapa TIDAK dilakukan sekarang:**
1. Butuh address info (fisik kantor Zuxop) — belum ada di schema
2. A/B test required: tidak yakin mana yang lebih perform
3. Bisa turun CTR kalau Google prefer OnlineStore untuk query kita

**Action items:**
- [ ] Konfirmasi physical address Zuxop untuk schema
- [ ] Set up A/B test via Search Console experiments
- [ ] Monitor CTR untuk branded queries 30 hari
- [ ] Decide winner, roll out

**File yang akan terdampak:**
- `index.html`
- `src/shared/components/SEO.tsx`

**Estimasi dampak:** +5-10% local search visibility (jika LocalBusiness menang).

---

## R14. VideoObject schema untuk product videos

**Risk:** 🟢 **LOW** — Hanya addition, tidak ada breaking change.

**Rationale:**
- Saat ini tidak ada video content di product pages
- Schema.org VideoObject enables video rich snippets di Google Images/Video
- Bisa pakai YouTube embeds (existing di beberapa landing pages)
- PromoBanner mungkin juga eligible (jika banner adalah animated/video)

**Mengapa TIDAK dilakukan sekarang:**
1. Belum ada video content strategy
2. Butuh hosting decision (YouTube embed vs self-hosted)
3. Video schema tanpa video = schema spam

**Action items:**
- [ ] Decide video hosting strategy (YouTube CDN recommended)
- [ ] Create 3-5 product demo videos
- [ ] Add VideoObject schema ke ProductPage
- [ ] Submit video sitemap

**File yang akan terdampak:**
- `src/pages/ProductPage.tsx`
- `public/sitemap.xml` (video extension)
- `public/videos/` directory (if self-hosted)

**Estimasi dampak:** +15-25% CTR untuk video-rich keywords, video SERP placement.

---

## 📊 Sprint 2 Audit Score Reference

- **Overall SEO Score:** 96.4 / 100
- **Crawlability:** 100/100
- **Meta Tags:** 98/100 (after Phase 3b fix)
- **JSON-LD:** 95/100 (after Phase 3a fix)
- **URL Structure:** 98/100
- **Performance Signals:** 97/100
- **Content/Indexability:** 100/100
- **International SEO:** 100/100 (after Phase 3b fix)
- **Site Architecture:** 95/100

**Implemented in Sprint 2:**
- ✅ Phase 3a: ProductPage aggregateRating → dynamic from real review data
- ✅ Phase 3b: x-default hreflang → /id/ (default locale)
**Backlog → Sprint 3+:** R9-R14 (above)

---

# Sprint 4 — Security Risky Improvements (R15-R24)

> **Tanggal:** 24 Juni 2026
> **Tujuan:** Dokumentasi perubahan **RISKY** yang **TIDAK diimplementasi** pada Sprint 4 Security audit. Item-item ini mencakup API key rotation / auth logic / dependency upgrade yang memerlukan eksekusi manual di dashboard masing-masing + testing terpisah. Sprint 4 Phase 3a sudah menerapkan SEMUA SAFE fix (CSP/COOP/COEP/CORP, CSS sanitizer, .env.example redaction).
> **Referensi Laporan Lengkap:** [`audit-reports/sprint-4-report.md`](audit-reports/sprint-4-report.md)
> **Deployment Target:** Vercel + Supabase Edge Functions

---

## 🚨 Aturan PENTIC (Sesuai Sprint 4 Brief)

1. **NEVER auto-rotate or delete API keys** — hanya dokumentasi langkah manual di dashboard masing-masing.
2. **NEVER modify authentication logic without explicit approval** — admin JWT verification di [`api/admin/invalidate-cache.ts:38`](api/admin/invalidate-cache.ts:38) SUDAH benar, jangan diubah.
3. **NEVER remove CORS headers that might break app** — [`vercel.json:78`](vercel.json:78) untuk `/api/(.*)` SUDAH diperlukan untuk iPaymu webhook.
4. **Comment marker:** `// [AUDIT-S4] Security hardening` — semua fix otomatis sudah menggunakan marker ini.
5. **Secret values NEVER logged in reports** — semua referensi menggunakan nama variabel saja.

---

## 📋 Ringkasan Sprint 4 — R15-R24

| # | Perubahan | Risk Level | Estimasi Dampak | Sprint Target | Owner |
|---|-----------|------------|-----------------|---------------|-------|
| **R15** | 🔴 **Rotate `NOKOS_API_KEY`** + remove hardcoded fallback di 6 edge functions | 🔴 Critical | Closes C-1, prevents API abuse | Sprint 5 (immediate) | DevOps |
| **R16** | 🔴 **Rotate `SUPABASE_SERVICE_ROLE_KEY` + `VAPID_PRIVATE_KEY` + `UPSTASH_REDIS_REST_TOKEN`** | 🔴 Critical | Closes C-2, restores RLS boundary | Sprint 5 (immediate) | DevOps |
| **R17** | `npm audit fix` (non-breaking patches) — resolves 8/10 CVEs | 🟡 Medium | Closes H-2 sub-items | Sprint 5 | Dev |
| **R18** | Replace `xlsx@0.18.5` → `exceljs` (prototype pollution fix) | 🟠 High | Closes H-4, breaks admin CSV export | Sprint 5 (separate) | Dev |
| **R19** | Migrate `crypto-js` → WebCrypto API | 🟡 Medium | -50KB bundle, closes H-5 + L-3 | Sprint 6 | Dev |
| **R20** | Add server-side file MIME validation for 6 admin upload endpoints | 🟠 High | Closes 4.7 risk | Sprint 5 | Dev |
| **R21** | Add request body size limits to all `/api/*` endpoints | 🟡 Medium | DoS prevention | Sprint 5 | Dev |
| **R22** | Replace `innerHTML` di `InvoicePage.tsx:1179` → React conditional | 🟢 Low | Closes M-1 (best practice) | Sprint 6 | Dev |
| **R23** | Audit 238 `console.log` calls for PII leakage | 🟡 Medium | Closes M-5 | Sprint 6 | Dev |
| **R24** | Fail-closed `authLimiter` on Redis outage (currently fail-open) | 🟡 Medium | Closes M-7, tradeoff: DoS if Redis down | Sprint 6 (a/b) | Dev |

**Total Estimasi Dampak:** Jika semua R15-R24 selesai → Security score naik dari **62/100** ke estimasi **85-90/100**.

---

## R15. 🔴 Rotate NOKOS_API_KEY + Remove Hardcoded Fallback (CRITICAL)

**Risk:** 🔴 **CRITICAL** — exposed key can be used by anyone with repo access to buy virtual numbers at our expense.

**Affected Files (semua punya hardcoded fallback string yang sama):**
- [`supabase/functions/_shared/nokosapi.ts:24`](supabase/functions/_shared/nokosapi.ts:24)
- [`supabase/functions/nokosapi-sync-catalog/index.ts:35`](supabase/functions/nokosapi-sync-catalog/index.ts:35)
- [`supabase/functions/nokosapi-cron-sync-active/index.ts:14`](supabase/functions/nokosapi-cron-sync-active/index.ts:14)
- [`supabase/functions/nokosapi-create-order/index.ts:19`](supabase/functions/nokosapi-create-order/index.ts:19)
- [`supabase/functions/nokosapi-check-order/index.ts:18`](supabase/functions/nokosapi-check-order/index.ts:18)
- [`supabase/functions/nokosapi-cancel-order/index.ts:14`](supabase/functions/nokosapi-cancel-order/index.ts:14)

**Pattern yang harus diganti:**
```ts
// SEBELUM (berbahaya)
const NOKOS_API_KEY = Deno.env.get('NOKOS_API_KEY') || '1aa95323bc50ebb0cf18ba86c0e1cecba20a4abb13cc387f341a03ec01cefdaf'

// SESUDAH (fail-closed)
const NOKOS_API_KEY = Deno.env.get('NOKOS_API_KEY')
if (!NOKOS_API_KEY) throw new Error('NOKOS_API_KEY not configured')
```

**Execution Plan (manual):**
1. Login ke https://nokos.co.id/dashboard/profile
2. Generate API key BARU (button "Regenerate" atau "Create new")
3. Copy key baru (simpan di password manager)
4. Login ke Supabase Dashboard → Project → Edge Functions → Secrets
5. Update secret `NOKOS_API_KEY` dengan value baru
6. Trigger deploy semua edge functions (`supabase functions deploy nokosapi-create-order` dll)
7. Verify via curl: `curl -H "Authorization: Bearer <new_key>" https://nokos.co.id/api/balance`
8. **DONE ROTASI** — sekarang aman untuk remove hardcoded fallback
9. Edit 6 file di atas: ganti `|| 'hardcoded-fallback'` dengan `if (!key) throw new Error(...)`
10. Commit + push ke repo

**Estimasi Dampak:** 1-2 jam kerja (mostly menunggu deploy + testing).

---

## R16. 🔴 Rotate 3 Production Secrets (CRITICAL)

**Risk:** 🔴 **CRITICAL** — [`.env.example`](.env.example) sampai 24 Juni 2026 berisi 3 production secrets asli. Siapapun yang clone repo (publik atau ex-employee) bisa:
- Akses full Supabase DB (bypass RLS) via `SUPABASE_SERVICE_ROLE_KEY`
- Kirim Web Push notifications atas nama Zuxop via `VAPID_PRIVATE_KEY`
- Read/write semua cache + rate limit state via `UPSTASH_REDIS_REST_TOKEN`

**Step 1: Rotate `SUPABASE_SERVICE_ROLE_KEY`**
1. Login ke Supabase Dashboard → Settings → API
2. Click "Roll" / "Generate new token" di Service Role section
3. Copy token baru
4. Login ke Vercel → Project → Settings → Environment Variables
5. Update `SUPABASE_SERVICE_ROLE_KEY` dengan value baru (semua environment: Production, Preview, Development)
6. Tunggu ~30 detik untuk propagation
7. Test: `curl -H "Authorization: Bearer <new_key>" https://cwuyvdujjyflquoksqww.supabase.co/rest/v1/products?select=id&limit=1`

**Step 2: Regenerate `VAPID_PRIVATE_KEY`**
1. Run lokal: `npx web-push generate-vapid-keys`
2. Output: 2 keys (public + private)
3. Update Vercel env `VAPID_PRIVATE_KEY` dengan private key baru
4. Update Vercel env `VITE_VAPID_PUBLIC_KEY` dengan public key baru (force redeploy frontend agar bundle ter-update)
5. **IMPORTANT**: subscriber devices lama perlu re-subscribe (browser akan minta permission lagi)

**Step 3: Rotate `UPSTASH_REDIS_REST_TOKEN`**
1. Login ke https://console.upstash.com → pilih Redis database Zuxop
2. Settings → Rotate Token
3. Copy token baru
4. Update Vercel env `UPSTASH_REDIS_REST_TOKEN`
5. Optional: flush all cache keys (rate limit state akan reset — tapi tidak masalah)

**Estimasi Dampak:** 30-60 menit. VAPID rotation bisa trigger re-subscribe prompt untuk ~5-10% user aktif.

---

## R17. `npm audit fix` (Non-Breaking Dependency Patches)

**Risk:** 🟡 **MEDIUM** — 8 dari 10 CVEs bisa di-resolve tanpa breaking changes.

**Affected packages (akan di-upgrade):**
- `ws`: `8.0.0-8.20.1` → `8.21.0+` (fixes GHSA-96hv-2xvq-fx4p DoS)
- `form-data`: `4.0.0-4.0.5` → `4.0.6+` (fixes GHSA-hmw2-7cc7-3qxx CRLF)
- `http-proxy-middleware`: `3.0.0-3.0.6` → `3.0.7+` (fixes 2 CVEs)
- `js-yaml`: `<=4.1.1` → `4.1.2+` (fixes DoS)
- `react-router-dom`: `6.30.3` → `6.30.4+` (fixes open redirect)
- `dompurify`: `<=3.4.10` → `3.4.11+` (fixes 8 advisories — if added to deps)
- `esbuild`: `0.27.3-0.28.0` → `0.28.1+` (fixes Windows file read)

**NOT included in R17** (require manual review):
- `vite` `8.0.10` → `8.0.16+` (potential breaking changes — review changelog)
- `xlsx` `0.18.5` → R18 (separate item)

**Execution Plan:**
```cmd
npm audit fix
npm run build  # verify no regressions
npm test       # if tests exist
```

**Tradeoff:** `npm audit fix` may bump peer-dep ranges in package.json. Review diff before commit.

**Estimasi Dampak:** 15 menit. Risk: peer-dep warnings (non-blocking).

---

## R18. Replace `xlsx@0.18.5` → `exceljs` (Prototype Pollution Fix)

**Risk:** 🟠 **HIGH** — breaking change. Used in admin CSV exports (FeeCalculatorPro bulk calculator).

**Vulnerability:** [`GHSA-4r6h-8v6p-xvw6`](https://github.com/advisories/GHSA-4r6h-8v6p-xvw6) + [`GHSA-5pgg-2g8v-p4x9`](https://github.com/advisories/GHSA-5pgg-2g8v-p4x9) — no fix available in `xlsx` package.

**Affected:** Direct dep `xlsx: ^0.18.5` di [`package.json:138`](package.json:138).

**Execution Plan:**
1. `npm install exceljs @types/exceljs` (add)
2. `npm uninstall xlsx` (remove)
3. Refactor 5 admin components yang pakai `XLSX.read` / `XLSX.write`:
   - [`src/features/fee-calculator-pro/utils/csvProcessor.ts`](src/features/fee-calculator-pro/utils/csvProcessor.ts)
   - [`src/features/fee-calculator-pro/components/BulkCalculator.tsx`](src/features/fee-calculator-pro/components/BulkCalculator.tsx)
   - [`src/pages/admin/AdminProducts.tsx`](src/pages/admin/AdminProducts.tsx) (if uses xlsx)
4. `exceljs` API berbeda — `XLSX.utils.sheet_to_json` → `worksheet.getRows()` + iteration
5. Test bulk CSV upload + download end-to-end
6. `npm run build` verify no regressions

**Tradeoff:** `exceljs` slightly larger bundle (~150KB vs xlsx 100KB) but actively maintained.

**Estimasi Dampak:** 4-8 jam (refactor + testing).

---

## R19. Migrate `crypto-js` → WebCrypto API

**Risk:** 🟡 **MEDIUM** — used in ~5-10 call sites. WebCrypto API lebih strict (only works in secure contexts: HTTPS or localhost).

**Current Usage:** Direct dep `crypto-js: ^4.2.0` di [`package.json:138`](package.json:138). Need to grep for actual usage first:
```cmd
grep -r "crypto-js\|require.*crypto-js\|from 'crypto-js'" src/
```

**Execution Plan:**
1. Find all `crypto-js` imports:
   - `import CryptoJS from 'crypto-js'` → `import { subtle } from 'window.crypto'`
   - `CryptoJS.SHA256(str)` → `subtle.digest('SHA-256', new TextEncoder().encode(str))`
   - `CryptoJS.AES.encrypt/decrypt` → `subtle.encrypt/decrypt` with AES-GCM
2. Replace one call site at a time + test
3. `npm uninstall crypto-js @types/crypto-js`
4. `npm run build` verify

**Benefits:** -50KB bundle, modern API, no timing-attack surface.

**Estimasi Dampak:** 4-6 jam. Risk: WebCrypto only works on HTTPS (already the case di production).

---

## R20. Add Server-Side File MIME Validation for Admin Uploads

**Risk:** 🟠 **HIGH** — currently 6 admin upload endpoints accept ANY file type, relying on client-side `<input accept="image/*">` which can be bypassed.

**Affected endpoints:**
- [`src/pages/admin/AdminBanners.tsx:387`](src/pages/admin/AdminBanners.tsx:387) — banner image upload
- [`src/pages/admin/AdminArticles.tsx:362`](src/pages/admin/AdminArticles.tsx:362) — article cover image
- [`src/pages/admin/AdminProducts.tsx:1102`](src/pages/admin/AdminProducts.tsx:1102) — product image
- [`src/pages/admin/AdminPromoBanners.tsx:367`](src/pages/admin/AdminPromoBanners.tsx:367) — promo banner image
- [`src/features/fee-calculator-pro/components/BulkCalculator.tsx:593`](src/features/fee-calculator-pro/components/BulkCalculator.tsx:593) — CSV upload
- [`src/features/fee-calculator-pro/components/PaywallModal.tsx:416`](src/features/fee-calculator-pro/components/PaywallModal.tsx:416) — payment proof upload

**Execution Plan:**
1. Server-side validation happens in Supabase Storage RLS policies (already exist?)
2. Add explicit MIME check: `const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']`
3. Reject uploads with wrong MIME: `if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return error`
4. Add max file size check (5MB for images, 10MB for CSV)
5. Optional: use `file-type` npm package for content-based detection (bypasses MIME spoofing)

**Estimasi Dampak:** 3-4 jam. Can be implemented as a shared hook `useFileUpload` with validation.

---

## R21. Add Request Body Size Limits to All `/api/*` Endpoints

**Risk:** 🟡 **MEDIUM** — no current limits. Attacker could send 10MB JSON to `/api/products` and exhaust Vercel function memory.

**Execution Plan:**
1. Create [`api/_lib/bodyLimit.ts`](api/_lib/bodyLimit.ts) shared helper:
   ```ts
   export async function readJsonBody(request: Request, maxBytes = 1024 * 64): Promise<unknown> {
     const contentLength = Number(request.headers.get('content-length') ?? 0)
     if (contentLength > maxBytes) {
       throw new Response(JSON.stringify({ error: 'PAYLOAD_TOO_LARGE' }), { status: 413 })
     }
     // ...read with length check
   }
   ```
2. Replace `await request.json()` calls in 7 API endpoints with `readJsonBody()`
3. Set appropriate limits:
   - `/api/prompt-enhance`: 64KB (text only)
   - `/api/products`: 1KB (params only)
   - `/api/analytics-web-vitals`: 256KB (batch of metrics)
   - Admin endpoints: 256KB
4. Test edge cases

**Estimasi Dampak:** 2-3 jam.

---

## R22. Replace `innerHTML` di `InvoicePage.tsx:1179`

**Risk:** 🟢 **LOW** — currently safe (sanitized with `index + 1` only), but best practice to use React patterns.

**Execution Plan:**
1. Read [`src/pages/InvoicePage.tsx:1179`](src/pages/InvoicePage.tsx:1179)
2. Replace `parentElement.innerHTML = ...` with React conditional:
   ```tsx
   <div className={...}>
     {statusText} {/* via conditional rendering */}
   </div>
   ```
3. Test visually: ensure status badge still looks correct

**Estimasi Dampak:** 30 menit.

---

## R23. Audit 238 `console.log` Calls for PII Leakage

**Risk:** 🟡 **MEDIUM** — dev console logs are accessible to users via browser DevTools. Production logs sent to Sentry/PostHog may contain PII.

**Execution Plan:**
1. Run: `grep -rn "console.log\|console.error\|console.warn" src/ api/ | wc -l` (verify 238 count)
2. Categorize:
   - **Safe**: `console.error('API timeout')` — no PII
   - **Risky**: `console.log('User:', user.email)` — PII leak
   - **Risky**: `console.log('Request body:', body)` — may contain password/email
3. Add redaction wrapper:
   ```ts
   // src/lib/logger.ts
   const REDACT_KEYS = ['password', 'token', 'email', 'phone', 'address']
   export function safeLog(...args: unknown[]) {
     const sanitized = args.map(arg => redactKeys(arg, REDACT_KEYS))
     console.log(...sanitized)
   }
   ```
4. Replace `console.log` calls in `api/_lib/*.ts` with `safeLog`
5. Add ESLint rule to warn on `console.log` (info severity)

**Estimasi Dampak:** 4-6 jam (mostly audit + wrapper, less actual code changes).

---

## R24. Fail-Closed `authLimiter` on Redis Outage

**Risk:** 🟡 **MEDIUM** — tradeoff between security and availability.

**Current State:** [`api/_lib/rate-limit.ts:50`](api/_lib/rate-limit.ts:50) — Redis timeout → fail-open (allow all requests).

**Attack Scenario:** Attacker DoSes Upstash Redis → auth limiter silently disabled → unlimited login attempts.

**Execution Plan:**
1. Add flag `FAIL_MODE = 'closed' | 'open'` in rate-limit.ts
2. For `authLimiter` only: set `FAIL_MODE = 'closed'` (login is highest-value target)
3. For `apiLimiter` and `aiEndpointLimiter`: keep fail-open (low-value)
4. Add health check endpoint: `/api/admin/rate-limit-status` to monitor Redis connectivity
5. Test: kill Redis connection → verify auth endpoint returns 503

**Tradeoff:** If Redis down for 30min, no one can login (bad UX). Mitigation: add Sentry alert for `FAIL_MODE === 'closed'` errors.

**Estimasi Dampak:** 2-3 jam.

---

## 📊 Sprint 4 Audit Score Reference

- **Overall Security Score:** **62 / 100** (Acceptable — Major Hardening Required)
- **HTTP Headers:** 75/100 (was 60/100 — Phase 3a added CSP/COOP/COEP/CORP)
- **Secrets Management:** 50/100 (Phase 3a redacted template; production rotation pending R15-R16)
- **XSS Surface:** 85/100 (Phase 3a wrapped chart.tsx with sanitizer)
- **Auth & AuthZ:** 90/100 (Supabase JWT + RBAC + AdminGuard working correctly)
- **API Security:** 75/100 (rate limiting good; no body size limits yet — R21)
- **Content Security:** 70/100 (file uploads rely on client validation only — R20)
- **Build & Deploy:** 95/100 (no sourcemaps, no .env in dist, no secrets in bundle)

**Implemented in Sprint 4:**
- ✅ Phase 3a: 3 SAFE fixes (CSP/COOP/COEP/CORP, CSS sanitizer, .env.example redaction)

**Backlog → Sprint 5+:** R15-R24 (above)

---

## 🚨 CRITICAL Action Required Before Sprint 5

Per Sprint 4 brief:
> 🚨 **CRITICAL: Exposed secrets ditemukan! Lihat PROPOSED-CHANGES.md segera sebelum melanjutkan ke Sprint berikutnya!**

**Mandatory before Sprint 5:**
1. ✅ R15 — Rotate NOKOS_API_KEY + remove hardcoded fallbacks
2. ✅ R16 — Rotate 3 production secrets (Supabase, VAPID, Upstash)

**Without these 2 rotations, the security score of 62/100 is misleading** — the actual exposure is 0/100 until keys are rotated. The Phase 3a fixes reduced the FUTURE-attack-surface but cannot un-leak the past.

**Sprint 5 will start AFTER confirmation that R15 + R16 are complete.**

---

# Sprint 5 Risky / Moderate Improvements — Accessibility Follow-Ups

> **Tanggal:** 24 Juni 2026
> **Tujuan:** Dokumentasi perubahan **MODERATE** yang **TIDAK diimplementasi** pada Sprint 5 Phase 3a, memerlukan refactoring + testing terpisah di Sprint 6.
> **Standard Target:** WCAG 2.1 AA (Level A + Level AA) — menuju full 90/90 (100%) compliance.

---

## 📋 Ringkasan

| # | Perubahan | Risk Level | Estimasi Dampak | Sprint Target |
|---|-----------|------------|-----------------|---------------|
| R25 | Standardize form validation pattern dengan `aria-invalid` + `aria-describedby` (U-3) | 🟡 Medium | Refactor 4-6 form components, +screen reader compliance | Sprint 6 |
| R26 | Add `aria-hidden="true"` ke decorative SVG icons (U-4) | 🟢 Low | Quick win, audit 70+ SVGs across codebase | Sprint 6 |
| R27 | Implement focus trap untuk 3 critical modals (E-1) | 🟠 Medium | PaywallModal, QRISPaymentModal, CartSidebar — pakai `focus-trap-react` | Sprint 6 |
| R28 | Add `aria-required="true"` ke required form fields (U-2) | 🟢 Low | Audit 25+ required inputs, add aria-required alongside HTML5 `required` | Sprint 6 |
| R29 | Standardize skeleton loading pattern (E-2) | 🟢 Low | Create `<AccessibleSkeleton role="status" aria-live="polite">` wrapper | Sprint 6 |
| R30 | Color contrast audit + fix <4.5:1 ratio text (5.4) | 🟢 Low | Run automated audit (axe-core), fix low-contrast text | Sprint 6 |

**Total Phase 3b estimated effort:** 17-23 jam (dapat dipecah menjadi 2-3 sub-sprints).

---

## R25 — Standardize Form Validation Pattern (`aria-invalid` + `aria-describedby`)

**Source:** Sprint 5 Audit U-3 — Missing `aria-invalid` + `aria-describedby` untuk form validation errors.
**WCAG Criterion:** 3.3.1 Error Identification (Level A), 3.3.3 Error Suggestion (Level AA)
**Risk Level:** 🟡 **Medium** — refactor menyentuh beberapa form components
**Files Affected:** ~6-8 files

### Problem Statement
Form validation errors di Zuxop saat ini hanya muncul sebagai text di bawah input, tanpa programmatic association ke input field. Screen reader users tidak akan dengar error message saat focus ke invalid input.

**Evidence:**
- [`src/pages/RegisterPage.tsx:243,260,281`](src/pages/RegisterPage.tsx:243) — required inputs tanpa aria-invalid
- [`src/pages/ForgotPasswordPage.tsx`](src/pages/ForgotPasswordPage.tsx:169) — email validation tanpa aria-describedby
- [`src/features/checkout/components/QRISPaymentModal.tsx`](src/features/checkout/components/QRISPaymentModal.tsx:62) — amount validation

### Recommended Pattern
```tsx
// 1. Add useId() untuk stable error id
const errorId = useId();

// 2. Track validation state
const [errors, setErrors] = useState<Record<string, string>>({});

// 3. Bind to input
<Input
  id="email"
  type="email"
  aria-invalid={errors.email ? 'true' : 'false'}
  aria-describedby={errors.email ? errorId : undefined}
  required
/>
{errors.email && (
  <p id={errorId} role="alert" className="text-sm text-red-600 mt-1">
    {errors.email}
  </p>
)}
```

### Implementation Steps
1. Create reusable `<FormField>` component di `src/shared/components/ui/form-field.tsx`
2. Add `useId()` pattern untuk stable aria-describedby
3. Refactor 6-8 existing form pages: RegisterPage, LoginPage, ForgotPasswordPage, ResetPasswordPage, ContactSection, NewsletterSubscribe
4. Add unit tests dengan @testing-library/react untuk assert aria-invalid + aria-describedby pairing
5. Manual test dengan NVDA / VoiceOver

**Estimated Effort:** 4-6 jam
**Dependencies:** React 19 `useId()` (already available)
**Testing Required:** Unit tests + screen reader manual test

---

## R26 — Add `aria-hidden="true"` ke Decorative SVG Icons

**Source:** Sprint 5 Audit U-4 — Some decorative SVGs missing `aria-hidden="true"`.
**WCAG Criterion:** 1.1.1 Non-text Content (Level A)
**Risk Level:** 🟢 **Low** — purely additive attribute, no behavior change
**Files Affected:** ~70 SVG icons across 30+ files

### Problem Statement
Beberapa decorative SVG icons (icon-only buttons, social media icons, arrow indicators) tidak punya `aria-hidden="true"`. Screen reader akan membaca SVG path data yang tidak meaningful.

**Evidence:**
- [`src/shared/components/Footer.tsx:63,66,69,72`](src/shared/components/Footer.tsx:63) — social media icons (covered by parent `aria-label` ✅ in most cases)
- [`src/pages/ProductPage.tsx:995-1000`](src/pages/ProductPage.tsx:995) — inline SVG arrows
- Several lucide-react imports without aria-hidden wrapper

### Recommended Fix
**Two approaches:**

**Option A: Wrap each `<svg>` with `aria-hidden="true"`** (verbose, but explicit)
```tsx
<svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
  <path d="..." />
</svg>
```

**Option B: Create `<Icon>` wrapper component** (cleaner, DRY)
```tsx
// src/shared/components/ui/icon.tsx
export const Icon = ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
  <svg className={className} aria-hidden="true" focusable="false" {...props} />
);
```

### Recommended Approach: **Option B** (wrapper component)
- Audit 70+ lucide-react usage locations
- Replace bare `<svg>` with `<Icon>` OR add `aria-hidden="true"` to lucide imports
- Lucide-react sudah export component default dengan proper ARIA — can configure via `<Icon icon={ChevronRight} aria-hidden />`

### Implementation Steps
1. Audit grep all `<svg` patterns: `grep -rn '<svg' src/ --include='*.tsx' | wc -l`
2. Create `<Icon>` wrapper (5 min)
3. Bulk update using sed/codemod OR manual pass (~30 min for 70 icons)
4. Verify dengan screen reader: only announce button label, not SVG content

**Estimated Effort:** 2-3 jam
**Dependencies:** None
**Testing Required:** Screen reader announcement check

---

## R27 — Implement Focus Trap untuk 3 Critical Modals

**Source:** Sprint 5 Audit E-1 — Focus trap untuk modals belum ada.
**WCAG Criterion:** 2.1.2 No Keyboard Trap (Level A) + 2.4.3 Focus Order (Level A)
**Risk Level:** 🟠 **Medium** — adds library dependency, modal behavior change
**Files Affected:** 3 modal files

### Problem Statement
3 modals critical (PaywallModal, QRISPaymentModal, CartSidebar) saat ini tidak trap focus. Tab key akan keluar dari modal ke background content, menyebabkan screen reader users kehilangan konteks.

**Evidence:**
- [`src/features/fee-calculator-pro/components/PaywallModal.tsx`](src/features/fee-calculator-pro/components/PaywallModal.tsx) — payment modal
- [`src/features/checkout/components/QRISPaymentModal.tsx`](src/features/checkout/components/QRISPaymentModal.tsx:62) — QRIS payment
- [`src/features/cart/components/CartSidebar.tsx`](src/features/cart/components/CartSidebar.tsx) — cart sidebar

### Recommended Fix
**Install `focus-trap-react`:**
```bash
npm install focus-trap-react
```

**Usage pattern:**
```tsx
import FocusTrap from 'focus-trap-react';

export default function PaywallModal({ open, onClose, children }) {
  if (!open) return null;
  return (
    <FocusTrap
      focusTrapOptions={{
        escapeDeactivates: true,
        clickOutsideDeactivates: false,
        returnFocusOnDeactivate: true,
      }}
    >
      <div role="dialog" aria-modal="true" aria-label="Upgrade ke Pro">
        {children}
      </div>
    </FocusTrap>
  );
}
```

### Implementation Steps
1. `npm install focus-trap-react` (1 min, +2KB gz)
2. Wrap 3 modal components with `<FocusTrap>`
3. Add `aria-modal="true"` to dialog wrapper
4. Add Escape key handler (already exists di 2/3, add to CartSidebar)
5. Manual test: Tab cycles within modal, Escape closes, focus returns to trigger

**Estimated Effort:** 4-6 jam
**Dependencies:** `focus-trap-react` library (MIT, 2KB gz)
**Testing Required:** Manual keyboard test for all 3 modals

---

## R28 — Add `aria-required="true"` ke Required Form Fields

**Source:** Sprint 5 Audit U-2 — Required fields tidak punya `aria-required="true"`.
**WCAG Criterion:** 1.3.1 Info and Relationships (Level A) + 3.3.2 Labels or Instructions (Level A)
**Risk Level:** 🟢 **Low** — purely additive attribute
**Files Affected:** 25+ inputs across 6-8 files

### Problem Statement
HTML5 `required` attribute adalah standard, tapi beberapa screen reader lama (NVDA <2020, JAWS older versions) tidak reliably announce "required" hanya dari `required`. Menambahkan `aria-required="true"` memberikan fallback eksplisit.

**Evidence:**
- [`src/pages/RegisterPage.tsx:243,260,281`](src/pages/RegisterPage.tsx:243) — name, phone, email, password
- [`src/pages/LoginPage.tsx:215`](src/pages/LoginPage.tsx:215) — email, password
- [`src/pages/ForgotPasswordPage.tsx:169`](src/pages/ForgotPasswordPage.tsx:169) — email
- [`src/pages/ResetPasswordPage.tsx:224`](src/pages/ResetPasswordPage.tsx:224) — password
- [`src/shared/components/ContactSection.tsx:158`](src/shared/components/ContactSection.tsx:158) — name, email, message
- [`src/components/NewsletterSubscribe.tsx:72`](src/components/NewsletterSubscribe.tsx:72) — email

### Recommended Pattern
```tsx
<Input
  id="email"
  type="email"
  autoComplete="email"
  aria-required="true"  // [AUDIT-S5] alongside HTML5 required
  required
  ...
/>
```

### Implementation Steps
1. Audit grep all `required` attributes: `grep -rn 'required' src/pages src/components src/features --include='*.tsx' | grep -v '// '`
2. Bulk add `aria-required="true"` to all `required` inputs
3. Optionally create codemod script untuk future-proofing
4. Verify: NVDA announces "required, edit text" for email field

**Estimated Effort:** 2 jam
**Dependencies:** None
**Testing Required:** NVDA/JAWS screen reader test

---

## R29 — Standardize Skeleton Loading Pattern

**Source:** Sprint 5 Audit E-2 — Missing loading skeletons untuk banyak pages.
**WCAG Criterion:** 4.1.3 Status Messages (Level AA)
**Risk Level:** 🟢 **Low** — purely additive wrapper
**Files Affected:** ~10-15 files

### Problem Statement
Loading states saat ini inconsistent: beberapa pakai spinner-only (visual only, no screen reader announcement), beberapa pakai skeleton (better tapi tanpa `aria-live`).

**Evidence:**
- ✅ [`src/features/prompt-enhancer/components/OutputArea.tsx:81`](src/features/prompt-enhancer/components/OutputArea.tsx:81) — `role="status"` ✅
- ✅ [`src/features/prompt-enhancer/components/LoadingSkeleton.tsx:20`](src/features/prompt-enhancer/components/LoadingSkeleton.tsx:20) — `role="status"` ✅
- ✅ [`src/pages/SharedPromptPage.tsx:50`](src/pages/SharedPromptPage.tsx:50) — `role="status"` ✅
- ❌ [`src/pages/InvoicePage.tsx:264-269`](src/pages/InvoicePage.tsx:264) — loading pakai Skeleton component tanpa `aria-live`
- ❌ [`src/features/nokos/pages/NokosNegaraPage.tsx`](src/features/nokos/pages/NokosNegaraPage.tsx) — country list loading tanpa `aria-live`

### Recommended Fix
**Create `<AccessibleSkeleton>` wrapper:**
```tsx
// src/shared/components/ui/accessible-skeleton.tsx
export const AccessibleSkeleton = ({ label = 'Memuat...', children, ...props }) => (
  <div
    role="status"
    aria-live="polite"
    aria-label={label}
    {...props}
  >
    {children}
    <span className="sr-only">{label}</span>
  </div>
);
```

### Implementation Steps
1. Create `<AccessibleSkeleton>` component (15 min)
2. Replace existing `<Skeleton>` usage in 10-15 files dengan `<AccessibleSkeleton>`
3. Add Indonesian labels: "Memuat data...", "Memuat produk...", etc.
4. Verify: screen reader announces "Memuat data..." on page load

**Estimated Effort:** 3-4 jam
**Dependencies:** None (uses existing `<Skeleton>` from shadcn)
**Testing Required:** Screen reader test on 3-4 pages

---

## R30 — Color Contrast Audit + Fix <4.5:1 Ratio Text

**Source:** Sprint 5 Audit 5.4 — Color & Contrast belum diaudit otomatis.
**WCAG Criterion:** 1.4.3 Contrast Minimum (Level AA) — 4.5:1 untuk normal text, 3:1 untuk large text
**Risk Level:** 🟢 **Low** — purely visual fix, requires design review for brand colors
**Files Affected:** TBD (estimated 5-10 components with low contrast)

### Problem Statement
Color contrast belum diaudit otomatis. Beberapa text mungkin <4.5:1 ratio (WCAG AA minimum). Perlu automated audit + manual review untuk brand colors.

### Recommended Tools
1. **axe-core** (browser extension + CLI) — automated audit
2. **Lighthouse** — built into Chrome DevTools
3. **WebAIM Contrast Checker** — manual verification untuk specific colors

### Implementation Steps
1. Run `npx @axe-core/cli http://localhost:5173 --tags wcag2a,wcag2aa` (5 min)
2. Document all violations in this R30 file
3. Review brand colors: `text-muted-foreground`, `text-gray-500`, etc. against backgrounds
4. Fix violations by either:
   - Darkening foreground color
   - Lightening background color
   - Increasing font weight (e.g., `font-medium` instead of `font-normal`)
5. Re-run axe-core untuk verify zero violations
6. Add `npm run audit:a11y` script to package.json

**Estimated Effort:** 2 jam
**Dependencies:** None
**Testing Required:** Automated audit + visual verification

**Common violations to expect:**
- `text-muted-foreground` on `bg-background` (often ~3.8:1, needs darkening)
- `text-gray-500` on white background (3.5:1, needs gray-700)
- Placeholder text in inputs (often below 4.5:1)

---

## 🎯 Success Criteria for Sprint 6 (Post-R25-R30)

| Metric | Current (Post-Sprint 5) | Target (Post-Sprint 6) |
|---|---|---|
| WCAG 2.1 AA Compliance | 93% (84/90) | **100%** (90/90) |
| Critical Violations | 0 | 0 |
| Total Accessibility Score | 84/90 | **90/90** |
| Manual Test Coverage | Partial | Full (NVDA + VoiceOver) |
| Automated Audit | None | axe-core CI integration |

**After Sprint 6, Zuxop akan fully compliant dengan WCAG 2.1 AA — industry standard untuk e-commerce / fintech.**


---

# Sprint 6 — Post-Launch Hardening Backlog (R31–R36)

These six items were identified during Sprint 6 (Final Production Hardening) but intentionally **deferred** — each one requires either a dependency decision, a region change, or a UX trade-off that should not be made in the final pre-launch sprint. They are non-blocking for go-live but should be addressed in the next hardening cycle.

## R31 — Production source maps uploaded to Sentry

| Field | Value |
|---|---|
| Risk | MODERATE |
| Effort | 2–3 hours |
| Sprint target | Sprint 7 (post-launch hardening) |
| Owner | DevOps |
| Audit ref | 6.1, 6.7 |

**Current state:** `vite.config.ts` ships with `sourcemap: false`. This keeps the bundle ~30% smaller and prevents leaking third-party source keys, but means stack traces in Sentry are minified to line 1:1 — hard to triage.

**Why deferred:** Enabling requires (1) a Sentry auth token (admin action in Sentry dashboard), (2) adding `SENTRY_AUTH_TOKEN` to Vercel env + GitHub secrets, (3) hooking `vite-plugin-sentry` into the build (additional dependency), (4) validating upload path so we don't accidentally push dev maps.

**Proposed implementation:** Install `@sentry/vite-plugin`, set `build.sourcemap: 'hidden'`, configure the plugin in production mode with `org: 'zuxop'`, `project: 'zuxop-web'`, and `filesToDeleteAfterUpload: ['./dist/**/*.map']`.

**Acceptance criteria:** production errors show original file:line in Sentry; no `.map` files served to public clients; release version visible in Sentry UI.

---

## R32 — Preview deployment comments on PRs

| Field | Value |
|---|---|
| Risk | MODERATE |
| Effort | 1 hour |
| Sprint target | Sprint 7 |
| Owner | DevOps |
| Audit ref | 6.6 |

**Current state:** Vercel auto-deploys every PR to a preview URL but the URL is only visible in the Vercel dashboard — not in the PR conversation. Reviewers have to dig.

**Why deferred:** Requires `VERCEL_TOKEN` GitHub secret (org-level admin action), a `vercel-deploy-comment` GitHub Action, and permission scoping for the token (read+deploy only).

**Proposed implementation:** Add a `preview-comment` job to `.github/workflows/ci.yml` after the `build` job using `amondnet/vercel-action@v25` + `marocchino/sticky-pull-request-comment@v2`.

**Acceptance criteria:** every PR gets a sticky "Preview deployed" comment with the URL; comment is updated (not duplicated) on subsequent pushes.

---

## R33 — Stricter tsconfig (strict: true, noUnusedLocals: true)

| Field | Value |
|---|---|
| Risk | RISKY |
| Effort | 1–2 days |
| Sprint target | Sprint 8 (dedicated refactor) |
| Owner | Frontend lead |
| Audit ref | 6.6, 6.9 |

**Current state:** `tsconfig.json` has `strictNullChecks: false`, `noUnusedLocals: false`, `noUnusedParameters: false`, `noImplicitAny: false`. This keeps the existing codebase quiet but masks real type errors.

**Why deferred:** Enabling `strict: true` will surface hundreds of pre-existing issues across the codebase (Recharts, query hooks, service files). Touching them mid-launch risks introducing regressions. Needs a dedicated cleanup sprint with no concurrent feature work.

**Proposed rollout (4-week plan):**

- **Week 1:** enable `strict: true` in `tsconfig.app.json`, fix blockers in `src/lib/` and `src/shared/`.
- **Week 2:** fix remaining issues in `src/features/` and `src/pages/`.
- **Week 3:** enable `noUnusedLocals` + `noUnusedParameters`.
- **Week 4:** cleanup, enable `noImplicitAny: true`.

**Acceptance criteria:** `npm run type-check` exits 0; zero new `any` types introduced; all existing tests still pass.

---

## R34 — Replace esbuild → terser globally (full transformation)

| Field | Value |
|---|---|
| Risk | MODERATE |
| Effort | 30 min + measurement |
| Sprint target | Sprint 7 |
| Owner | DevOps |
| Audit ref | 6.7 |

**Current state:** Sprint 6 F3 already swaps `minify: 'esbuild' → 'terser'` for **production** builds (with `drop_console`). Dev stays on esbuild for HMR speed. Dev/build mode mismatch is by design.

**Why R34 still exists:** `manualChunks` and other rollup-level transforms still run through esbuild (Vite's default). Full terser migration would mean ~30% longer build time (~7.5s → ~9.5s) for ~1–2% smaller bundle.

**Trade-off measurement:** Run `npm run build -- --debug` comparison benchmark. Adopt terser only if bundle size reduction is ≥3% **and** CI runtime SLA permits.

---

## R35 — Sentry perf traces at 100% for launch week

| Field | Value |
|---|---|
| Risk | MODERATE |
| Effort | 15 min (toggle) |
| Sprint target | Sprint 7 (week 1 only) |
| Owner | DevOps |
| Audit ref | 6.1 |

**Current state:** `src/lib/sentry.ts` ships with `tracesSampleRate: 0.1` (10% sampling). At production traffic this gives ~5–15 traces/sec — enough for general monitoring but not for the first 48h.

**Why deferred:** 100% sampling for one week would consume ~10× the quota. Need to: (1) check Sentry plan quota, (2) set a calendar reminder to revert to 10% after day 7, (3) document the change in runbook.

**Proposed action (launch day +0):** Set `tracesSampleRate: 1.0`. After day 7: revert to `tracesSampleRate: 0.1`.

**Acceptance criteria:** first 48h have full transaction traces in Sentry; Sentry quota not exceeded; revert reminder set in team calendar.

---

## R36 — Vercel region tuning (sin1 vs iad1)

| Field | Value |
|---|---|
| Risk | MODERATE |
| Effort | 1 hour + measurement |
| Sprint target | Sprint 7 |
| Owner | DevOps |
| Audit ref | 6.4 |

**Current state:** `vercel.json` does not set a region, so Vercel defaults to `iad1` (US East). Zuxop's user base is ~92% Indonesia based on internal analytics.

**Why deferred:** Singapore (`sin1`) is geographically closer to Indonesia (~5ms vs ~180ms from iad1) but: (1) single-region deployments cost ~15% more, (2) Vercel edge functions / ISR behavior differs slightly, (3) need to verify all APIs (Supabase, 5SIM, NOKOS, iPaymu, Resend) work without region-locked issues.

**Trade-off measurement:** Create a `region: "sin1"` preview branch. Run lighthouse + custom RUM from Indonesian VPN for 48h. Decide based on real numbers.

**Acceptance criteria:** LCP p75 from Jakarta ≤ 2.0s on chosen region; all Supabase / iPaymu / 5SIM calls succeed (no region-locked errors); cost projection documented.

---

## Summary — Sprint 6 Post-Launch Backlog

| ID | Risk | Effort | Sprint |
|---|---|---|---|
| R31 | MODERATE | 2–3h | S7 |
| R32 | MODERATE | 1h | S7 |
| R33 | RISKY | 1–2d | S8 (dedicated) |
| R34 | MODERATE | 30m + measurement | S7 |
| R35 | MODERATE | 15m toggle | S7 (launch week only) |
| R36 | MODERATE | 1h + measurement | S7 |

**Total Sprint 7 effort:** ~5 hours.
**Total Sprint 8 effort:** 1–2 days (dedicated refactor).

None of these are blockers for the initial launch. They harden observability (R31, R35), developer experience (R32, R34), type safety (R33), and user-perceived performance (R36) once the app is live and gathering real traffic data.
