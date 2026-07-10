# 📊 ANALISA KOMPLIT KODE ZUXOP — Marketplace Digital All-in-One

> **Generated:** 2026-06-23 | **Version:** 3.0  
> **Tech Stack:** React 19 + Vite 8 + TypeScript 5.9 + Supabase + Tailwind CSS + shadcn/ui + Vercel

---

## 1. 🎯 OVERVIEW PROYEK

**Zuxop** adalah marketplace digital terbesar di Indonesia yang menjual:
- **Apps Premium** (Netflix, Spotify, ChatGPT Plus, Canva Pro, 50+ apps)
- **Nokos / Nomor Virtual** (180+ negara, 100+ platform OTP)
- **Top Up Game** (Mobile Legends, Free Fire, PUBG, 100+ game)
- **PPOB** (Pulsa, Paket Data, Token PLN, PDAM, BPJS)
- **Jasa Digital** (desain, followers, konsultasi IT)
- **Fee Calculator** (Shopee/TikTok/Tokopedia seller tools)
- **Prompt Enhancer AI** (optimasi prompt untuk LLM)

---

## 2. 🏗️ ARSITEKTUR TEKNIS

```
┌────────────────────────────────────────────────────────────────┐
│                        VERCEL EDGE + SERVERLESS                │
├────────────────────────────────────────────────────────────────┤
│  Frontend (React 19 + Vite 8)   │   API Routes (Vercel Funcs)  │
│  ┌──────────────────────────┐   │   ┌──────────────────────┐   │
│  │ App.tsx (Lazy Loading)   │   │   │ /api/products.ts     │   │
│  │ React Router v6 (1 rout) │   │   │ /api/sitemap.ts      │   │
│  │ TanStack Query v5        │   │   │ /api/seo-prerender   │   │
│  │ Zustand v5 (Store)       │   │   │ /api/ai-content.ts   │   │
│  │ shadcn/ui + Radix UI     │   │   │ /api/pricing.ts      │   │
│  │ Tailwind CSS 3.4         │   │   │ /api/og-image.ts     │   │
│  │ Framer Motion            │   │   │ /api/llms-txt.ts     │   │
│  │ react-helmet-async (SEO) │   │   │ /api/context.ts      │   │
│  │ i18next (3 languages)    │   │   │ /api/indexnow.ts     │   │
│  └──────────────────────────┘   │   └──────────────────────┘   │
├────────────────────────────────────────────────────────────────┤
│              SUPABASE (PostgreSQL + Auth + Realtime + Storage)  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ Tables: products, orders, wallets, coins, affiliates,    │   │
│  │         nokos, reviews, warranties, tickets, crm, ...    │   │
│  │ RLS: Row-Level Security (per-table policies)             │   │
│  │ RPC: secure_wallet_credit/debit/payment                  │   │
│  │ Realtime: product variants, orders, notifications         │   │
│  └──────────────────────────────────────────────────────────┘   │
├────────────────────────────────────────────────────────────────┤
│              EXTERNAL SERVICES                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ Upstash Redis (Caching)    │ Midtrans (Payment Gateway)   │   │
│  │ Vercel Analytics           │ Sentry (Error Monitoring)    │   │
│  │ Turnstile (Anti-Bot)       │ NokosAPI (Virtual Numbers)   │   │
│  │ 5SIM API (Virtual Numbers) │ Shopee Affiliate API         │   │
│  └──────────────────────────────────────────────────────────┘   │
└────────────────────────────────────────────────────────────────┘
```

---

## 3. 📁 STRUKTUR DIREKTORI LENGKAP

```
zuxop/
├── index.html                 # Entry point HTML + SEO metadata + JSON-LD schema
├── package.json               # 106 dependencies (production) + devDeps
├── components.json            # shadcn/ui config
├── eslint.config.js           # TypeScript ESLint flat config
├── playwright.config.ts       # E2E test config (Lovable agent)
├── postcss.config.js          # PostCSS + Tailwind
├── supabase-schema.sql        # Core DB schema (customers/products/orders)
│
├── api/                       # ⭐ VERCEL SERVERLESS API FUNCTIONS (27 files)
│   ├── _lib/
│   │   ├── supabase.ts        # Service-role client (bypasses RLS)
│   │   ├── redis.ts           # Upstash Redis cache helper
│   │   └── rate-limit.ts      # Rate limiting via Upstash
│   ├── products.ts            # GET /api/products — cached product listing
│   ├── sitemap.ts             # Dynamic XML sitemap (products/articles/nokos)
│   ├── seo-prerender.ts       # ⭐ ENTERPRISE SEO (1048 lines) — bot detection + HTML
│   ├── og-image.ts            # Dynamic OG image generation
│   ├── pricing.ts             # Structured pricing for AI/LLMs
│   ├── ai-content.ts          # AI search bot content endpoint
│   ├── context.ts             # Machine-readable site context (JSON-LD)
│   ├── llms-txt.ts            # /llms.txt for AI discovery
│   ├── llms-full.ts           # /llms-full.txt comprehensive
│   ├── knowledge.ts           # Knowledge base endpoint
│   ├── faq-schema.ts          # FAQ structured data
│   ├── entity.ts              # Entity JSON-LD
│   ├── meta.ts                # Site metadata
│   ├── health.ts              # Health check endpoint
│   ├── indexnow.ts            # IndexNow ping endpoint
│   ├── invalidate-cache.ts    # Cache invalidation
│   ├── ping-search-engines.ts # Search engine notification
│   ├── analytics-web-vitals.ts# Web vitals collection
│   ├── ppob-providers.ts      # PPOB provider data
│   ├── prompt-enhance.ts      # AI prompt enhancement
│   ├── prompt-share.ts        # Prompt sharing endpoint
│   ├── product/[slug].ts      # Dynamic product API
│   └── admin/
│       ├── invalidate-cache.ts
│       └── trigger-nokos-sync.ts
│
├── src/                       # ⭐ REACT FRONTEND
│   ├── main.tsx               # App entry + mount
│   ├── App.tsx                # ⭐ MAIN ROUTER (548 lines, 100+ routes)
│   ├── index.css              # Global CSS + Tailwind directives
│   ├── App.css                # App-level styles
│   │
│   ├── components/            # ⭐ SHARED COMPONENTS (48 files)
│   │   ├── ProtectedRoute.tsx  # Auth + RBAC route guard
│   │   ├── SEOHead.tsx         # Per-page SEO via react-helmet-async
│   │   ├── ErrorBoundary.tsx   # React error boundary
│   │   ├── PermissionGuard.tsx # RBAC permission check
│   │   ├── OptimizedImage.tsx  # Lazy-loaded optimized images
│   │   ├── FlashSaleSection.tsx
│   │   ├── BundleDealsSection.tsx
│   │   ├── PromoBannerSlider.tsx
│   │   ├── WhatsAppButton.tsx
│   │   ├── CookieConsent.tsx
│   │   ├── TrustBadges.tsx
│   │   ├── StatsBar.tsx
│   │   ├── NewsletterSubscribe.tsx
│   │   ├── ProductRecommendations.tsx
│   │   ├── ReviewForm.tsx
│   │   ├── ProductReviews.tsx
│   │   ├── StarRating.tsx
│   │   ├── RecentlyViewedSection.tsx
│   │   ├── OrderTracking.tsx
│   │   ├── RealtimeIndicator.tsx
│   │   ├── ToastContainer.tsx
│   │   ├── SkipNav.tsx
│   │   ├── LocaleSwitcher.tsx
│   │   ├── MobileBottomNav.tsx
│   │   ├── coin/              # ZUX Coin UI
│   │   ├── payment/           # CryptoPaymentModal
│   │   ├── product/           # ProductCard
│   │   ├── pwa/               # PWA components (offline, install, push)
│   │   ├── reviews/           # Review display components
│   │   ├── search/            # Nokos search results
│   │   ├── skeletons/         # Loading skeletons
│   │   ├── ui/                # shadcn/ui wrappers
│   │   └── warranty/          # Warranty management UI
│   │
│   ├── pages/                 # ⭐ PAGE COMPONENTS (90+ files)
│   │   ├── Index.tsx          # Homepage (eager-loaded)
│   │   ├── ProductsPage.tsx   # Product catalog
│   │   ├── ProductPage.tsx    # Single product detail
│   │   ├── CartPage.tsx       # Shopping cart
│   │   ├── LoginPage.tsx / RegisterPage.tsx
│   │   ├── AuthCallbackPage.tsx
│   │   ├── PPOB*.tsx          # PPOB pages (pulsa, data, listrik, etc)
│   │   ├── GamesPage.tsx / GameDetailPage.tsx
│   │   ├── AffiliateDashboard.tsx
│   │   ├── FlashSalePage.tsx
│   │   ├── BundleDealsPage.tsx
│   │   ├── CoinCashbackPage.tsx
│   │   ├── FeeCalculatorPage.tsx
│   │   ├── PromptEnhancerPage.tsx
│   │   ├── CityPage.tsx       # GEO SEO city landing pages
│   │   ├── admin/             # ⭐ 28 admin panel pages
│   │   └── dashboard/         # ⭐ 12 user dashboard pages
│   │
│   ├── features/              # ⭐ FEATURE MODULES (modular architecture)
│   │   ├── nokos/             # Virtual Number system
│   │   │   ├── pages/         # 7 Nokos pages
│   │   │   ├── components/    # Nokos-specific UI
│   │   │   ├── hooks/         # useNokosOptions, useNokosOrder, useNokosHistory
│   │   │   ├── lib/           # nokos-api.ts (NokosAPI + 5SIM integration)
│   │   │   └── types/         # nokos.types.ts
│   │   ├── shopee-affiliate/  # Shopee affiliate module
│   │   ├── wallet/            # Wallet store (Zustand)
│   │   ├── auth/              # AuthProvider + user context
│   │   ├── cart/              # Cart store (Zustand)
│   │   ├── checkout/          # Checkout + QRIS payment
│   │   ├── crm/               # CRM admin features
│   │   ├── fee-calculator-pro/# Advanced fee calculator (40+ components)
│   │   ├── product/           # Product helpers
│   │   ├── prompt-enhancer/   # AI prompt enhancer
│   │   └── affiliate/         # Affiliate store
│   │
│   ├── hooks/                 # ⭐ CUSTOM HOOKS (27 files)
│   │   ├── useAuth.ts         # Auth + RBAC (roles/permissions)
│   │   ├── useProducts.ts     # TanStack Query product hooks
│   │   ├── useWallet.ts       # Wallet RPC operations
│   │   ├── useCoin.ts         # ZUX Coin operations
│   │   ├── useCheckin.ts      # Daily check-in
│   │   ├── useNotifications.ts
│   │   ├── usePushNotifications.ts
│   │   ├── usePWA.ts          # PWA lifecycle
│   │   ├── useNetworkStatus.ts
│   │   ├── useRealtimeOrders.ts
│   │   ├── useRealtimeProducts.ts
│   │   ├── useProductRealtimeSync.ts
│   │   ├── useOptimizedPolling.ts
│   │   ├── usePrefetch.ts
│   │   ├── useNokosSearch.ts
│   │   ├── useSearchTracking.ts
│   │   ├── useWarranties.ts
│   │   ├── useCommission.ts
│   │   ├── useAffiliate.ts
│   │   ├── useSupabase.ts
│   │   ├── useToastNotification.ts
│   │   ├── useSoundNotification.ts
│   │   ├── useResourceHints.ts
│   │   └── useProductQuery.ts
│   │
│   ├── lib/                   # ⭐ CORE LIBRARY (17 files)
│   │   ├── supabase.ts        # Supabase client + table interfaces
│   │   ├── supabase-optimized.ts # Optimized Supabase queries
│   │   ├── supabase-lock.ts   # Session lock for auth race conditions
│   │   ├── queryClient.ts     # TanStack Query factory
│   │   ├── queryClientOptimized.ts
│   │   ├── database.types.ts  # Supabase-generated TypeScript types
│   │   ├── utils.ts           # Utility helpers (cn(), formatRupiah, etc)
│   │   ├── validations.ts     # Zod validation schemas
│   │   ├── performance.ts     # Performance monitoring
│   │   ├── logger.ts          # Logger utility
│   │   ├── sentry.ts          # Sentry error reporting
│   │   ├── monitoring.tsx     # Monitoring components
│   │   ├── antiFraud.ts       # Anti-fraud detection
│   │   ├── api-auth.ts        # API authentication
│   │   ├── imageOptimizer.ts  # Image optimization
│   │   ├── nokos-query-detector.ts # Nokos search query detection
│   │   └── sound-utils.ts     # Notification sounds
│   │
│   ├── store/                 # Zustand stores
│   │   ├── useStore.ts        # ⭐ Main store (cart, orders, settings)
│   │   └── settings.store.ts  # Settings store
│   │
│   ├── i18n/                  # ⭐ INTERNATIONALIZATION
│   │   ├── index.ts           # i18next config
│   │   └── locales/
│   │       ├── id.json        # Indonesian (1182 lines)
│   │       ├── en.json        # English
│   │       └── ms.json        # Malay
│   │
│   ├── utils/                 # Utility functions
│   │   ├── seoGenerator.ts    # ⭐ Smart SEO generator (386 lines)
│   │   ├── structuredData.ts  # JSON-LD schema generation
│   │   ├── schemas.ts         # Schema.org data
│   │   ├── staticRates.ts     # Static exchange rates
│   │   ├── nokosCountrySEO.ts # Nokos country SEO optimization
│   │   ├── webVitals.ts       # Core Web Vitals
│   │   └── detectLocale.ts    # Browser locale detection
│   │
│   ├── services/              # Service layer
│   ├── context/               # React contexts (Locale, Currency)
│   ├── data/                  # Static data (cities, products)
│   ├── seo/                   # SEO configs
│   ├── shared/                # Shared components (shadcn/ui wrappers)
│   ├── styles/                # Global styles (animations.css, reviews.css)
│   ├── routes/                # Route definitions (admin-routes.tsx)
│   ├── types/                 # TypeScript type definitions
│   └── tests/                 # Tests
│       ├── setup.ts
│       └── integration/
│           └── payment-flow.test.ts
│
├── supabase/                  # Supabase migrations + SQL scripts
│   ├── migrations/            # 30+ migration files
│   │   ├── 002_product_variants.sql
│   │   ├── 003_zuxcoin_ecosystem.sql
│   │   ├── 004_complete_ecosystem_part1.sql  # Affiliate + Security
│   │   ├── 004_complete_ecosystem_part2.sql  # Wallet + Reviews
│   │   ├── 004_complete_ecosystem_part3.sql  # Notifications + CRM
│   │   ├── 20250428...        # Newsletter, reviews, recently viewed
│   │   ├── 20260616...        # Nokos API provider
│   │   ├── 20260618...        # Fix affiliate system, refund per item
│   │   └── FIX_ALL_406_ERRORS.sql  # RLS fix
│   └── *.sql                  # Utility SQL scripts
│
├── scripts/                   # Build & deploy scripts
│   ├── deploy-functions.js    # Deploy Vercel functions
│   ├── deploy-functions.sh
│   ├── prerender.mjs          # Static prerendering
│   ├── verify-seo.mjs         # SEO verification
│   ├── ping-engines.mjs       # Search engine pinging
│   ├── optimize-images.js     # Image optimization
│   ├── generate-icons.cjs     # PWA icon generation
│   └── test-*.ps1             # PowerShell test scripts
│
└── docs/                      # Documentation (20+ .md files)
    ├── API_DOCUMENTATION.md
    ├── ADMIN_PANEL_GUIDE.md
    ├── AUDIT_MASTER_REPORT.md
    ├── DEPLOYMENT_MANUAL_2026-05-02.md
    └── ... (audit reports, setup guides)
```

---

## 4. 📦 DEPENDENSI UTAMA & FUNGSINYA

### Production Dependencies (106 packages)

| Package | Function |
|---------|----------|
| `react@19.2.6`, `react-dom@19.2.6` | UI Framework (latest React 19) |
| `react-router-dom@6.30.3` | Client-side routing |
| `@tanstack/react-query@5.100.1` | Server state management + caching |
| `zustand@5.0.12` | Client state management (persist middleware) |
| `@supabase/supabase-js@2.104.1` | Supabase client (Auth + DB + Realtime) |
| `react-helmet-async@3.0.0` | Per-page SEO meta tags |
| `i18next@25.10.10`, `react-i18next@16.6.6` | Internationalization (ID/EN/MS) |
| `tailwindcss@3.4.19` + `tailwind-merge` | Utility CSS framework |
| `@radix-ui/*` (20+ packages) | Accessible UI primitives |
| `framer-motion@12.38.0` | Animations |
| `lucide-react@0.577.0` | Icon library |
| `recharts@3.8.1` | Charts & analytics |
| `react-hook-form@7.73.1` + `@hookform/resolvers` | Form management + Zod validation |
| `@upstash/redis@1.37.0` + `@upstash/ratelimit@2.0.8` | Serverless Redis caching + rate limiting |
| `@sentry/react@10.52.0` | Error monitoring |
| `@vercel/analytics@2.0.1` | Web analytics |
| `midtrans-client@1.4.3` | Payment gateway |
| `@marsidev/react-turnstile@1.5.0` | Cloudflare Turnstile (anti-bot) |
| `html2canvas@1.4.1` + `jspdf@4.2.1` | Export to PDF/image |
| `qrcode@1.5.4` | QR code generation |
| `crypto-js@4.2.0` | Encryption utilities |
| `web-vitals@5.2.0` | Core Web Vitals monitoring |
| `react-markdown@10.1.0` + `rehype-*` + `remark-gfm` | Markdown rendering |

### Dev Dependencies

| Package | Function |
|---------|----------|
| `vite@8.0.10` | Build tool |
| `typescript@5.9.3` | TypeScript compiler |
| `vitest@4.1.5` | Unit testing |
| `@playwright/test@1.59.1` | E2E testing |
| `@testing-library/react@16.3.2` | React component testing |
| `eslint@9.39.4` | Linting |
| `tailwindcss@3.4.19` + `@tailwindcss/typography` | CSS |
| `sharp@0.34.5` | Image processing |
| `terser@5.46.2` | JS minification |
| `rollup-plugin-visualizer@7.0.1` | Bundle analysis |

---

## 5. 🔐 SISTEM AUTHENTIKASI & RBAC

### Authentication Flow
```
User → Register/Login (Supabase Auth) → JWT Token → Session → useAuth()
                                              ↓
                              onAuthStateChange listener
                                              ↓
                         profiles.role check + user_roles table
                                              ↓
                         RBAC: roles → permissions → route guards
```

### Role-Based Access Control (RBAC)
- **Tables:** `roles`, `permissions`, `role_permissions`, `user_roles`
- **Hook:** [`useAuth()`](src/hooks/useAuth.ts:36) returns `roles[]`, `permissions[]`, `isSuperAdmin`, `isAdmin`
- **Permission checks:** `hasPermission()`, `hasAnyPermission()`, `hasAllPermissions()`, `canAccess()`
- **Route guards:**
  - [`ProtectedRoute`](src/components/ProtectedRoute.tsx) — checks `user` + optional `requiredPermissions`
  - [`AdminRoute`](src/routes/admin-routes.tsx) — requires admin role
  - [`SuperAdminRoute`](src/routes/admin-routes.tsx:87) — requires superadmin
- **Fallback:** If RBAC tables don't exist, falls back to `profiles.role` column

---

## 6. 🛒 SISTEM E-COMMERCE

### Product System
- **Products table:** `slug, name, category, description, logo, price, original_price, ...`
- **Variants table:** `product_id, name, price, original_price, cost_price, stock, cashback_type, cashback_value`
- **Query optimization:** Two queries pattern — products first, then batch variants by ID
- **Redis caching:** Products cached with Upstash Redis (TTL-based)

### Cart System
- **Store:** Zustand [`useStore`](src/store/useStore.ts:70) with `persist` middleware → localStorage
- **Items:** `CartItem[]` with productId, packageDuration, price, quantity, variantId
- **Features:** add/remove/update quantity, clear, total price calculation
- **Variant matching:** skips duplicate items based on `variantId` or `productId + packageDuration`

### Checkout Flow
```
Cart → WhatsApp Checkout OR Wallet Payment (RPC secure_wallet_payment)
  ↓
Order created (status: pending)
  ↓
Payment (QRIS via Midtrans / Wallet debit / Manual transfer)
  ↓
Status: paid → Product delivery (automatic)
  ↓
Cashback ZUX Coin credited → Wallet balance updated
```

### Payment Methods
- QRIS (via Midtrans)
- Transfer Bank (BCA, BNI, BRI, Mandiri)
- E-Wallet (GoPay, OVO, DANA, ShopeePay)
- ZUXPay Wallet (internal balance)
- Crypto payment option

---

## 7. 💰 ZUX COIN ECOSYSTEM

- **Earn:** 1-5% cashback on purchases, daily check-in, referrals, special events
- **Value:** 1 Coin = Rp 1
- **Usage:** Max 20% of transaction total
- **Expiry:** 90 days
- **Tables:** `user_coins`, `coin_transactions`, `coin_earnings`
- **Hooks:** [`useCoin.ts`](src/hooks/useCoin.ts), [`useCheckin.ts`](src/hooks/useCheckin.ts)

---

## 8. 📱 NOKOS (VIRTUAL NUMBER) SYSTEM

### Architecture
```
User → /nokos page → NokosHomePage
  ↓
Country selection → NokosCountryPage (SEO-optimized per country)
  ↓
Service selection → NokosServicePage (SEO-optimized per service)
  ↓
Order widget → NokosOrderWidget → API call → NokosAPI provider
  ↓
Result: Phone number + SMS/OTP display
```

### Providers
- **NokosAPI** — Primary provider (REST API)
- **5SIM** — Fallback provider
- **Synced via:** RPC functions + admin trigger

### SEO Strategy
- 180+ country pages (e.g., `/nokos/indonesia`)
- 50+ service pages (e.g., `/nokos/whatsapp`)
- 350+ country+service combo pages (e.g., `/nokos/indonesia/whatsapp`)
- Each page: bilingual SEO (ID + EN), structured data, FAQ schema

---

## 9. 🔍 ENTERPRISE SEO SYSTEM

### Multi-Layer SEO Strategy

| Layer | Implementation |
|-------|---------------|
| **Static HTML** | `index.html` with JSON-LD schemas (Organization, WebSite, OnlineStore) |
| **Dynamic Meta** | [`react-helmet-async`](src/components/SEOHead.tsx) per-page |
| **SEO Generator** | [`seoGenerator.ts`](src/utils/seoGenerator.ts:141) — smart keyword deduplication |
| **Prerender API** | [`seo-prerender.ts`](api/seo-prerender.ts) (1048 lines) — serves HTML to bots |
| **Sitemap** | [`sitemap.ts`](api/sitemap.ts) — dynamic XML with all routes |
| **Robots.txt** | Served via Vercel |
| **Hreflang** | `id`, `en`, `ms` + regional variants (`id-ID`, `en-US`, `ms-MY`) |
| **IndexNow** | Instant search engine notification |
| **AI Discovery** | `llms.txt`, `llms-full.txt`, `entity.json`, `context.json` |
| **Schema.org** | Product, FAQ, BreadcrumbList, Organization, OnlineStore |
| **GEO SEO** | City landing pages (`/lokasi/jakarta`, etc.) |
| **Canonical** | Proper canonical URLs for all pages |
| **CSP** | Content Security Policy via Vercel headers |

### Bot Detection (seo-prerender.ts)
- **Search Bots:** Googlebot, Bingbot, YandexBot, DuckDuckBot, BaiduSpider, AppleBot
- **Social Bots:** Facebook, Twitter, LinkedIn, Pinterest, WhatsApp, Telegram
- **AI Bots:** GPTBot, PerplexityBot, ClaudeBot, Google-Extended, ByteSpider, Cohere

---

## 10. 🛡️ SECURITY IMPLEMENTATION

### RLS (Row-Level Security)
- Every table has RLS enabled
- Policies: users read own data, service_role bypasses all
- Secure RPC functions for wallet operations (SECURITY DEFINER)

### Anti-Fraud
- [`antiFraud.ts`](src/lib/antiFraud.ts) — fraud detection
- Turnstile (Cloudflare) — bot protection on forms
- Rate limiting via Upstash on API routes
- Session lock to prevent auth race conditions

### Input Validation
- Zod schemas for all form inputs
- Server-side validation in API routes

---

## 11. 📊 MONITORING & ANALYTICS

- **Sentry** (error tracking) — [`sentry.ts`](src/lib/sentry.ts)
- **Vercel Analytics** — page views, events
- **Core Web Vitals** — LCP, CLS, INP, FID monitoring
- **Performance** — [`performance.ts`](src/lib/performance.ts)
- **Error Logging** — Supabase `error_logs` table
- **Search Analytics** — tracking user searches
- **Web Vitals API** — [`analytics-web-vitals.ts`](api/analytics-web-vitals.ts)

---

## 12. 🏢 ADMIN PANEL (28 pages)

| Page | Purpose |
|------|---------|
| AdminDashboard | Overview stats |
| AdminAnalytics | Charts & metrics |
| AdminProducts | Product CRUD + variant management |
| AdminOrders | Order management + status updates |
| AdminVouchers | Voucher creation & management |
| AdminWithdrawals | Withdrawal requests |
| AdminTopups | Wallet top-up management |
| AdminCoins | ZUX Coin management |
| AdminAffiliate | Affiliate program management |
| AdminNokosOrders | Nokos order tracking |
| AdminReviews | Product review moderation |
| AdminBanners | Promotional banners |
| AdminPromoBanners | Promo banners |
| AdminSystemSettings | System configuration |
| AdminShopeeAffiliate | Shopee affiliate management |
| AdminFlashSale | Flash sale management |
| AdminBundleDeals | Bundle deal management |
| AdminNewsletter | Newsletter management |
| AdminNotifications | Push notification management |
| AdminCRM | Customer relationship management |
| AdminFraudDetection | Fraud monitoring |
| AdminTickets | Support ticket system |
| AdminSubscriptions | User subscriptions |
| AdminFinance | Financial reports |
| AdminKanban | Task management board |
| AdminKnowledgeBase | Knowledge base management |
| AdminSearchAnalytics | Search analytics |
| AdminTeam | Team member management |

---

## 13. 👤 USER DASHBOARD (12 pages)

| Page | Purpose |
|------|---------|
| DashboardOverview | Order stats, wallet balance, quick actions |
| DashboardWallet | Wallet balance, transaction history, top-up |
| DashboardOrders | Order history, status tracking |
| DashboardAccounts | Purchased premium accounts list |
| DashboardAffiliate | Affiliate earnings, referrals, withdraw |
| DashboardWithdraw | Withdrawal request |
| DashboardProfile | Profile settings |
| DashboardCoins | ZUX Coin balance & history |
| DashboardCheckin | Daily check-in |
| DashboardTickets | Support tickets |
| DashboardNotifications | Notification center |
| TopUpInvoice | Top-up invoice detail |

---

## 14. 🔔 REAL-TIME & NOTIFICATIONS

- **Supabase Realtime:** product variants price/stock changes, new orders
- **Push Notifications:** Web Push API via service worker
- **Toast Notifications:** Sonner + Radix Toast
- **Sound Notifications:** For new orders
- **Polling:** Wallet balance (60s), product data
- **Optimized Polling:** [`useOptimizedPolling.ts`](src/hooks/useOptimizedPolling.ts)

---

## 15. 🌍 INTERNATIONALIZATION (i18n)

- **Framework:** i18next + react-i18next
- **Languages:** Indonesian (default), English, Malay
- **Detection:** Browser language + URL locale prefix (`/id`, `/en`, `/ms`)
- **Locale files:** 1182+ lines per language (comprehensive)
- **Currency:** IDR (Indonesia), USD (English), MYR (Malay)
- **Auto-redirect:** Non-locale paths redirect to locale-prefixed

---

## 16. 📱 PWA (Progressive Web App)

- **Manifest:** `/manifest.json`
- **Service Worker:** Offline support
- **Install Prompt:** [`InstallPrompt.tsx`](src/components/pwa/InstallPrompt.tsx)
- **Update Prompt:** [`UpdatePrompt.tsx`](src/components/pwa/UpdatePrompt.tsx)
- **Offline Banner:** [`OfflineBanner.tsx`](src/components/pwa/OfflineBanner.tsx)
- **Push Notifications:** Web Push API
- **Hook:** [`usePWA.ts`](src/hooks/usePWA.ts)

---

## 17. 🧪 TESTING

- **Unit Tests:** Vitest (src/test/)
- **Integration Tests:** Vitest (src/tests/integration/payment-flow.test.ts)
- **E2E Tests:** Playwright (playwright.config.ts)
- **Test Setup:** `@testing-library/react` + `jsdom`

---

## 18. ⚡ OPTIMASI PERFORMANCE

### Build-Time
- Vite 8 with tree-shaking
- Code splitting: 100+ lazy-loaded routes
- Terser minification
- Bundle visualization (rollup-plugin-visualizer)
- Critical CSS inline in `index.html`

### Runtime
- TanStack Query caching (2min staleTime, 10min gcTime)
- Redis caching for API responses
- Image optimization (Sharp + lazy loading)
- Resource hints (preconnect, dns-prefetch, preload)
- Font loading via `media="print"` swap technique
- `refetchOnWindowFocus: false` to reduce Supabase IO
- Chunk load error recovery (auto-reload on stale cache)
- `usePrefetch.ts` for route-level prefetching
- `useResourceHints.ts` for dynamic preconnects

---

## 19. 🐛 KNOWN ISSUES & FIXES APPLIED

From migration files and audit reports:

1. **406 Errors:** RLS policies causing 406 — fixed via FIX_ALL_406_ERRORS.sql
2. **Payment Status:** Missing `awaiting_confirmation` status — added in migration 004
3. **Nokos Performance:** Slow queries — added indexes and caching
4. **Affiliate RLS:** Missing policies — fixed in fix-affiliate-rls.sql
5. **Wallet RLS:** User can't update own wallet — fixed via RPC SECURITY DEFINER
6. **Storage Policies:** Missing storage bucket policies — fixed
7. **Refund per Item:** Implemented item-level refund (was order-level)
8. **Order Status Constraint:** Fixed enum constraint for new statuses

---

## 20. 🚀 DEPLOYMENT & CI/CD

- **Platform:** Vercel (Edge + Serverless)
- **Deploy:** `vercel --prod` or automatic git push
- **Functions:** `npm run deploy:functions` or `vercel deploy`
- **Database:** Supabase (managed PostgreSQL)
- **Post-deploy:** `npm run postdeploy` (pings search engines)
- **Prerendering:** `npm run prerender` for static pages
- **DB Migrations:** `npm run db:migrate`

---

## 21. 🔗 KEY INTEGRATION POINTS

| Integration | Files |
|-------------|-------|
| Supabase Auth | [`src/lib/supabase.ts`](src/lib/supabase.ts), [`src/lib/supabase-lock.ts`](src/lib/supabase-lock.ts) |
| Supabase DB | [`src/lib/supabase-optimized.ts`](src/lib/supabase-optimized.ts), [`api/_lib/supabase.ts`](api/_lib/supabase.ts) |
| Redis Cache | [`api/_lib/redis.ts`](api/_lib/redis.ts) |
| Midtrans Payment | Referenced in checkout flow |
| NokosAPI | [`src/features/nokos/lib/nokos-api.ts`](src/features/nokos/lib/nokos-api.ts) |
| 5SIM | Fallback Nokos provider |
| Sentry | [`src/lib/sentry.ts`](src/lib/sentry.ts) |
| Cloudflare Turnstile | Login/Register forms |
| Vercel Analytics | [`src/App.tsx`](src/App.tsx:316) |
| Shopee Affiliate | [`src/features/shopee-affiliate/`](src/features/shopee-affiliate/) |

---

## 22. 🎯 AREAS FOR IMPROVEMENT / FUTURE DEVELOPMENT

1. **Database Types:** `database.types.ts` needs regeneration after schema changes
2. **E2E Tests:** Only 1 integration test — expand Playwright coverage
3. **Type Safety:** Some `any` types in hooks (disabled ESLint rule)
4. **API Rate Limiting:** Could be enhanced for public endpoints
5. **WebSocket Fallback:** Current polling could be replaced with Supabase realtime for wallet
6. **Image CDN:** Direct Supabase storage URLs could use a CDN proxy
7. **Bundle Size:** Monitor via rollup-plugin-visualizer
8. **Admin RBAC:** Some admin pages use `AdminRoute` (basic) vs `ProtectedRoute` (granular) — inconsistent
9. **Static Fallback Data:** Some API endpoints have static fallbacks that may go stale
10. **Migration Versioning:** Migration filenames use mix of date formats → should standardize

---

## 23. 📝 FILE COUNT SUMMARY

| Category | Count |
|----------|-------|
| React Pages | ~90 |
| Admin Pages | ~28 |
| Dashboard Pages | ~12 |
| API Functions | ~27 |
| Custom Hooks | ~27 |
| Components | ~70+ |
| Features | ~9 modules |
| Supabase Migrations | ~30 |
| i18n Locale Files | 3 |
| Lib Files | ~17 |
| SQL Scripts | ~15 |
| Documentation | ~20 |

**Total: ~350+ source files**

---

*End of comprehensive analysis. This document serves as a complete reference for understanding, maintaining, and extending the Zuxop codebase.*
