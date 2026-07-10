# Zuxop Pages Audit

Audit of every route declared in `src/App.tsx` — what each page fetches on mount, whether it sets dynamic SEO/meta tags, whether it is auth-guarded, and the top issue per page. Source: `src/App.tsx` (route table), `src/components/ProtectedRoute.tsx` (`ProtectedRoute` / `AdminRoute`), `src/components/SEOHead.tsx` & `src/shared/components/SEO.tsx` (meta wrappers), and each page file.

## Summary

| Bucket | Count | Notes |
|---|---|---|
| Total non-redirect routes inspected | ~70 (public + dashboard + admin) | locale-prefixed via `LocaleWrapper`; `LocaleRedirect` only redirects, never renders content |
| Pages that hit Supabase live on every mount (no React Query cache) | **23** | mostly user dashboard, admin, and a handful of public pages (`CategoryPage`, `CategoriesPage`, `ProductPage` related-products effect, `InvoicePage`, `GuestProductAccess`, `AffiliateDashboard`, `AffiliateLeaderboard`) |
| Pages that read from React Query cache (`staleTime ≥ 60s`) | **9** | `Index` (via children), `ProductsPage`, `ProductPage`, `FlashSalePage`, `NewArrivalsPage`, `BundleDealsPage`, `BundleDetailPage`, `DashboardTickets`, `CryptoPaymentPage`, plus admin `AdminTickets`/`AdminCRM`/`AdminFraudDetection` |
| Pages with NO Supabase query at all (static / mock) | **24** | All PPOB pages (`PPOBPage`, `PulsaPage`, `PaketDataPage`, `PLNPage`, `PDAMPage`, `BPJSPage`, `EMoneyPage`, `InternetPage`, `TVStreamingPage`, `PascabayarPage`), `GamesPage`, `GameDetailPage`, `JasaPage`, `VoucherPage`, `GiftCardPage`, `DailyCheckinPage`, `BestSellersPage` (uses `MOCK_BESTSELLERS`!), `HowToOrderPage`, `FAQPage`, `TermsPage`, `PrivacyPage`, `RefundPage`, `CoinCashbackPage`, `ComingSoon`, `OfflinePage` |
| Pages with **no dynamic meta** (inherit `index.html` only) | **31** | All 28 admin pages (`AdminLayout` has no `<Helmet>`) + `DashboardLayout`, `DashboardWallet`, `DashboardOrders`, `DashboardWithdraw`, `DashboardAccounts`, `DashboardAffiliate` (children render `<Helmet>` only after mount; tab title fine but no description/canonical/OG) |
| Pages **missing auth guard** that arguably need one | **3** | `/dashboard/*` is NOT wrapped in `<ProtectedRoute>`; relies on internal `useEffect → navigate('/login')` in `DashboardLayout.tsx` (lines 47‑55) — flicker, and child pages assume `user` exists. `/admin/*` similar — `AdminPage.tsx` does its own role check rather than using `<AdminRoute>`. `/affiliate` (`AffiliateDashboard`) gates inside the component, not at the route. |
| Pages with `select('*')` (over-fetch) | **20** | see issues table below — major Disk-IO offenders given the Nano-instance migration in `supabase/migrations/20260518_fix_disk_io_exhaustion.sql` |
| Pages that poll Supabase on a `setInterval` | **3** | `InvoicePage` (30 s while pending — was 5 s), `DashboardAccounts` (30 s), `DashboardAffiliate` (60 s) |
| Pages with realtime channels | **5** | `InvoicePage`, `DashboardOrders`, `DashboardWallet`, `DashboardWithdraw`, `TopUpInvoice` |

---

## Master Table

| Page | Route (locale prefixed) | DB Queries on mount | Meta Tags | Auth | Top Issue |
|---|---|---|---|---|---|
| `Index.tsx` | `/:locale` | 0 direct. Children (`FlashSaleSection`, `BundleDealsSection`, `RecentlyViewedSection`, `ProductGridOptimized`) fetch lazily once intersected. All cached via React Query | `<SEO>` w/ org+website JSON-LD | none | LCP-critical sections behind `useInView` + `lazyWithRetry` are fine, but `Index` does not preload above-the-fold product list — first product paint waits for IntersectionObserver |
| `ProductsPage.tsx` | `/:locale/products` | `useInfiniteProducts` → 2 queries per page (`products` + `product_variants`) cached 3 min in React Query | `<SEO>` w/ ItemList+Breadcrumb | none | `useInfiniteProducts` does direct Supabase `range()` even though `useProductList` has Redis-cached `/api/products` fallback — duplicates code path |
| `ProductPage.tsx` | `/:locale/product/:slug` | 1 cached: `useProductDetail(slug)` → `/api/product/:slug` (Redis) → fallback `products`+`product_variants`. **Plus** an unconditional fresh fetch in a separate `useEffect` to `products` for "related products" (line ~140) — uncached, runs on every product view | `<SEO>` w/ Product+Breadcrumb+FAQ JSON-LD | none | Related-products query bypasses React Query — it fires on every mount and uses `select('id, slug, name, image, logo, category, created_at, product_variants(...)')` for 8 rows; should be moved into a `useQuery` keyed by category |
| `CartPage.tsx` | `/:locale/cart` | 0 on mount. On checkout: `orders.insert`, optional `vouchers.select`+`update`, `orders.delete` (rollback paths) | `<SEO>` (`seoConfigs.cart`) | none | Two near-identical 60-line checkout handlers (`handleManualTransferPayment`, `handleWalletPayment`) duplicate the order-insert + voucher-record logic — drift risk |
| `InvoicePage.tsx` | `/:locale/invoice/:code` | Fresh on mount: `orders.select(...explicit columns).eq(invoice_code).single()`. Polls `orders.select('status')` every **30 s** while `status='pending'` (`InvoicePage.tsx:330‑360`). Realtime channel on `orders` filtered by `invoice_code`. Storage upload + 2 `orders.update` on actions. Nested `GuestProductAccessSection` issues 2 more queries (`guest_access_tokens`, `orders.select('items')`) | Mix: `<Helmet>` w/ dynamic title + OG (good); also sets `document.title` directly (line 196) | none — guests can view by code | Polling + realtime overlap — when realtime is connected the 30 s poll is redundant. Also `markOrderExpired()` runs from a UI countdown effect with no race protection (`InvoicePage.tsx:373‑383`). |
| `InvoiceSearchPage.tsx` | `/:locale/invoice` | 0 | `<Helmet>` w/ title, description, JSON-LD | none | Validation regex requires `ZXP` prefix + 9 chars but actual codes are 8 (`ZXP` + 5) — mismatch with `generateInvoiceCode()`; users typing 8-char codes are blocked |
| `GuestProductAccess.tsx` | `/:locale/access/:token` | Fresh on mount: `guest_access_tokens.select(order_id, customer_email, is_active, expires_at).eq(token).single()` then `orders.select(...).eq(id).single()` then RPC `increment_guest_access` (fire-and-forget) | `<Helmet>` w/ dynamic title, `noindex` | none — token is the auth | Token expiry (`expires_at`) is fetched but never validated client-side — relies on RLS only |
| `NotFound.tsx` | `/:locale/*` (catch-all) | 0 direct. Embeds `<ProductGridOptimized>` which re-fetches the home grid | `<SEO>` `noIndex` | none | Hitting `/<locale>/foo` triggers a **full product fetch** to render "popular products" — unnecessary IO for a 404 |
| `FlashSalePage.tsx` | `/:locale/sale` | `useQuery(['flash-sales','all'])` → primary `flash_sales_public_view.select('*')`, fallback RPC `get_active_flash_sales_optimized`. `staleTime=60s`, `refetchInterval=120s`. Manual localStorage cache mirror | `<Helmet>` (title + description only) | none | `select('*')` on view (line 314) — fine for the view but no column projection; also second polling layer (`refetchInterval`) on top of `staleTime` doubles request volume |
| `NewArrivalsPage.tsx` | `/:locale/new-arrivals` | `useQuery(['new-arrivals',period])` → 2 queries: `products.select(id,name,slug,category,image,created_at,product_variants(price,original_price)).eq(is_active,true)` + `bundle_deals.select(...)`. `staleTime=5min` | `<Helmet>` w/ description, JSON-LD ItemList+Breadcrumb | none | OK — only minor: no error UI, just empty state |
| `BundleDealsPage.tsx` | `/:locale/bundle-deals` | `useQuery(['bundle-deals','all'])` → `bundle_deals.select('*')`. `staleTime=5min` | `<Helmet>` rich (Product/ItemList JSON-LD) | none | `select('*')` on `bundle_deals` (line 77) |
| `BundleDetailPage.tsx` | `/:locale/bundle-deals/:slug` | `useQuery` → `bundle_deals.select('*')`. Then second `useQuery` → `product_variants.select(...,products(...))` joined. `staleTime=5min` | `<Helmet>` w/ Product+Breadcrumb+FAQ JSON-LD | none | `select('*')` on `bundle_deals` (line 110) |
| `BestSellersPage.tsx` | `/:locale/best-sellers` | **0** — uses `MOCK_BESTSELLERS` (`BestSellersPage.tsx:34‑47`) | `<Helmet>` w/ JSON-LD | none | **MOCK DATA SHIPPED TO PROD** — this page lies to users (claims "12,500 sold", static prices). High-trust SEO page should not contain fabricated `aggregateRating`/`sold` counts |
| `CategoryPage.tsx` | `/:locale/category/:slug` | Fresh every mount: `categories.select(name,slug).eq(slug).single()` + `products.select(...,product_variants(id,price,is_active)).ilike(category,name)` + sometimes a third `products.eq(category,name)` retry | `<SEO>` w/ derived title only (no JSON-LD, no canonical override) | none | 3 sequential queries with no React Query — every category click is fresh Disk IO |
| `CategoriesPage.tsx` | `/:locale/categories` | Fresh every mount: `products.select(...,product_variants(price,is_active)).eq(is_active,true).order(created_at)` — fetches **every active product** then groups client-side | `<SEO>` (`seoConfigs.categories`) | none | Loads the entire catalog in one shot — should aggregate server-side or use `categories` table directly |
| `PPOBPage.tsx` | `/:locale/ppob` | 0 — static `PPOB_SERVICES` array | `<SEO>` (`seoConfigs.ppob`) | none | Static directory page; no real data — fine |
| `PulsaPage.tsx` | `/:locale/pulsa`, `/:locale/ppob/pulsa` | 0 — hard-coded `PULSA_NOMINAL` | `<Helmet>` rich | none | All operators/prices are static; "Beli Sekarang" navigates to fake `/checkout?type=...` path that has no route |
| `PaketDataPage.tsx` | `/:locale/paket-data`, `/:locale/ppob/paket-data` | 0 — hard-coded `PAKET_DATA` | `<Helmet>` rich | none | Same — static prices, no backend integration |
| `PLNPage.tsx` | `/:locale/listrik`, `/:locale/ppob/listrik` | 0 — hard-coded nominals | `<Helmet>` rich | none | Static prices |
| `PDAMPage.tsx` | `/:locale/pdam`, `/:locale/ppob/pdam` | 0 — hard-coded regions | `<Helmet>` rich | none | Static; "cek tagihan" is `Math.random()` (line ~104) |
| `BPJSPage.tsx` | `/:locale/bpjs`, `/:locale/ppob/bpjs` | 0 — hard-coded classes | `<Helmet>` rich | none | Static |
| `EMoneyPage.tsx` | `/:locale/ppob/emoney` | 0 — hard-coded providers | `<Helmet>` rich | none | Static |
| `InternetPage.tsx` | `/:locale/ppob/internet` | 0 — `Math.random()` for bill amount | `<Helmet>` rich | none | Static + fake bill check |
| `TVStreamingPage.tsx` | `/:locale/ppob/tv` | 0 — hard-coded providers + voucher prices | `<Helmet>` rich | none | Static |
| `PascabayarPage.tsx` | `/:locale/ppob/pascabayar` | 0 | `<Helmet>` rich | none | Static |
| `GamesPage.tsx` | `/:locale/games` | 0 — hard-coded `GAMES` | `<SEO>` (`seoConfigs.games`) | none | Static catalog |
| `GameDetailPage.tsx` | `/:locale/games/:slug` | 0 — hard-coded `GAMES_CONFIG` per slug | `<SEO>` w/ derived title | none | If `slug` not in config, no fallback handled gracefully |
| `JasaPage.tsx` | `/:locale/jasa` | 0 — static `SERVICES` | `<SEO>` (`seoConfigs.jasa`) | none | OK |
| `VoucherPage.tsx` | `/:locale/voucher` | 0 — hard-coded `ACTIVE_VOUCHERS` | `<Helmet>` rich | none | Voucher codes are static — no validation against real `vouchers` table |
| `GiftCardPage.tsx` | `/:locale/gift-card` | 0 | `<Helmet>` rich | none | "Buy" navigates to non-existent `/checkout?type=giftcard` |
| `DailyCheckinPage.tsx` | `/:locale/daily-checkin` | 0 — `useState` mock streak/coins | `<Helmet>` rich | **none** but should have | Should be auth-gated (loyalty program) — currently any visitor can "check-in", state is in component memory only |
| `CryptoPaymentPage.tsx` | `/:locale/crypto-payment` | `useQuery(['exchange-rates',fiat])` via `CryptoService.getExchangeRates`. Mutations create payment & submit tx hash | `<Helmet>` rich | none | When `?order=...` missing, page renders "landing mode" — fine, but no tests for malformed query string |
| `FAQPage.tsx` | `/:locale/faq` | 0 — static FAQ array | `<SEO>` w/ FAQ JSON-LD | none | OK |
| `TermsPage.tsx` | `/:locale/terms` | 0 | `<Helmet>` (title+desc only, no canonical/OG/JSON-LD) | none | Missing canonical and OG — legal page should be SEO-stable |
| `PrivacyPage.tsx` | `/:locale/privacy` | 0 | `<Helmet>` (title+desc only) | none | Same as Terms |
| `RefundPage.tsx` | `/:locale/refund` | 0 | `<Helmet>` (title+desc only) | none | Same |
| `HowToOrderPage.tsx` | `/:locale/cara-order` | 0 | `<SEO>` (`seoConfigs.caraOrder`) | none | OK |
| `CoinCashbackPage.tsx` | `/:locale/coin-cashback` | 0 — static rules/FAQ | `<Helmet>` (title+desc only) | none | No JSON-LD; would benefit from FAQ schema |
| `ComparePage.tsx` | `/:locale/compare` | `comparisonService.getComparisonDetails()` → `products.select(...)` for IDs in localStorage | none — **no `<Helmet>`/`<SEO>`** | none | Missing meta entirely; also broken `addToCart` call passes wrong shape (`{id,name,price,image,quantity}`) — `useStore.addToCart` expects `{productId, productName, productSlug, ...}` |
| `AffiliateDashboard.tsx` | `/:locale/affiliate` | Fresh: `vouchers.select('*').eq(affiliate_user_id).single` + `commissions.select('*')` + `withdrawals.select('*')`. Activation flow inserts to `vouchers`, `profiles` | `<Helmet>` (title only, two variants) | guards inside component (`useAuth().user`); **route NOT wrapped in `<ProtectedRoute>`** | Auth check is in the component — non-logged-in users get a flash of dashboard before redirect; also 3× `select('*')` |
| `AffiliateLeaderboard.tsx` | `/:locale/affiliate/leaderboard`, `/:locale/dashboard/leaderboard` | Fresh on mount: `commissions.select(voucher_code,amount,status).in(status,[approved,paid])` + `vouchers.select(code,affiliate_user_id).in(code,...)` + `profiles.select(id,email).in(id,...)` — N+1-ish join in JS | `<Helmet>` (title only) | none | All-affiliates-all-time scan on every visit — O(commissions) read; also exposes affiliate emails (masked but still leaks volume) |
| `ShopeeAppPremium` (feature page) | `/:locale/shopee`, `/:locale/shopee-affiliate`, `/:locale/affiliate/shopee` | feature module — not inspected here | n/a | none | Triple-mounted (3 routes share component) |
| `ShopeeAffiliateCatalog` | `/:locale/affiliate/shopee/catalog` | feature module | n/a | none | — |
| `LoginPage.tsx` | `/:locale/login` | 0 (uses `useAuth().signIn`) | `<Helmet>` (title from i18n, `noindex`) | none | OK |
| `RegisterPage.tsx` | `/:locale/register` | 0 (uses `useAuth().signUp`) | `<Helmet>` (`noindex`) | none | OK |
| `ForgotPasswordPage.tsx` | `/:locale/forgot-password` | `supabase.auth.resetPasswordForEmail` (Auth, not table) | `<Helmet>` (`noindex`) | none | OK |
| `ResetPasswordPage.tsx` | `/:locale/reset-password` | `supabase.auth.updateUser` | `<Helmet>` (`noindex`) | none | OK |
| `AuthCallbackPage.tsx` | `/auth/callback` and `/:locale/auth/callback` | `getSessionWithLock()`, `getUserWithLock()` (Auth) | none | none | No `<Helmet>` — fine for transient page; double-mounted (locale + non-locale route) |
| `OfflinePage.tsx` | `/offline` | 0 | `<Helmet>` (`noindex`) | none | OK |
| `ComingSoon.tsx` | (not currently routed in App.tsx but lazy-imported) | 0 | `<Helmet>` | none | Dead import — `ComingSoon` is imported but never mounted |
| `MockPaymentPage.tsx` | `/:locale/mock-payment` | `PaymentService.processSuccess` mutation only | `<Helmet>` (title only) | none | Should be dev-only — currently reachable in prod |
| `PaymentPendingPage.tsx`, `PaymentSuccessPage.tsx` | NOT routed in App.tsx | n/a | `<Helmet>` | n/a | **Dead pages** — files exist, no route |
| `CheckoutPage.tsx` | NOT routed in App.tsx | n/a | n/a | n/a | **Dead page** — files exist, no route |
| `ArticlesPage.tsx` | `/:locale/articles` | 0 — static `articles` array from `@/data/articles` | `<SEO>` w/ Breadcrumb+ItemList | none | OK |
| `ArticlePage.tsx` | `/:locale/article/:slug` | 0 — static array | `<Helmet>` w/ Article+FAQ JSON-LD | none | OK |
| `InfoPage.tsx` | not routed (not in App.tsx) | n/a | `<SEO>` + `<Helmet>` | n/a | Dead |

### Nokos routes

| Page | Route | DB | Meta | Auth | Top Issue |
|---|---|---|---|---|---|
| `NokosHomePage` | `/:locale/nokos` | feature module | n/a | none + `<NokosErrorBoundary>` | not inspected — tracked separately |
| `NokosHistory` | `/:locale/nokos/riwayat` | feature module | n/a | **`<ProtectedRoute>`** ✅ | only nokos route correctly wrapped |
| `NokosServicePage` | `/:locale/nokos/:countrySlug/:serviceSlug` | feature module | n/a | none | — |
| `NokosSlugResolver` | `/:locale/nokos/:countrySlug` | feature module | n/a | none | — |

### Dashboard routes (all under `<DashboardLayout>` — auth via internal `useEffect`, no `<ProtectedRoute>`)

| Page | Route | DB Queries on mount | Meta | Top Issue |
|---|---|---|---|---|
| `DashboardLayout.tsx` | `/:locale/dashboard` | 0 (uses `useAuth`) | none — no `<Helmet>` on the layout | Auth via `useEffect → navigate('/login')` (`DashboardLayout.tsx:47-55`) — child pages render briefly with `user=null`. Should be a true `<ProtectedRoute>` |
| `DashboardOverview.tsx` | `/:locale/dashboard` (index) | Fresh: `orders.select(id,invoice_code,total_amount,final_amount,status,created_at,expires_at).order(created_at)` + `vouchers.select(code).eq(affiliate_user_id).single()` + conditionally `commissions.select(amount).eq(voucher_code)`. Plus `getWalletBalance(user.id)` (RPC) and `useCoinBalance()` | `<Helmet>` (title+desc, `noindex`) | No React Query — every dashboard navigation re-fetches |
| `DashboardWallet.tsx` | `/:locale/dashboard/wallet` | Fresh: `wallet_transactions.select('*').eq(user_id)` + `wallet_topups.select('*').eq(user_id)` + `getWalletBalance`. **Realtime** subscription on `wallets`, `wallet_topups`, `wallet_transactions` filtered by user_id. On topup: `wallet_topups.insert` | `<Helmet>` | `select('*')` × 2; realtime on 3 tables is heavy — consider single composite channel |
| `TopUpInvoice.tsx` | `/:locale/dashboard/topup-invoice/:id` | Fresh: `wallet_topups.select('*').eq(invoice_code or id).single`; on payment: `wallet_topups.update`, `profiles.select(id).eq(role,admin)`, `notifications.insert` (fan-out per admin), Storage upload + `wallet_topups.update`. Realtime channel on `wallet_topups` filtered by id | `<Helmet>` × 3 (loading/awaiting/main) | `select('*')` on `wallet_topups`; admin fan-out notification insert is N admins × 1 row — RLS likely; should be a DB trigger |
| `DashboardOrders.tsx` | `/:locale/dashboard/orders` | Fresh: `orders.select('*').or(customer_email,user_id)` then `orders.update({status:'expired'}).in(...)` and `nokos_orders.select('*').eq(user_id)`. Realtime channel on `orders` filtered by user_id with manual reconnect (max 5 attempts) | `<Helmet>` | `select('*')` on `orders` and `nokos_orders` — Order rows include `items` JSONB which can be large; pull only summary cols on list view |
| `DashboardAccounts.tsx` | `/:locale/dashboard/accounts` | Fresh: `orders.select(id,invoice_code,items,created_at).in(status,[paid,completed]).or(customer_email,user_id)` — and **polls every 30 s** (`setInterval`, `DashboardAccounts.tsx:41-44`) | `<Helmet>` | 30-second polling for credentials that almost never change — should be realtime or on-demand refresh |
| `DashboardAffiliate.tsx` | `/:locale/dashboard/affiliate` | Fresh: `vouchers.select('*').eq(affiliate_user_id).single` + `commissions.select('*').eq(voucher_code)`. Polls every 60 s (`setInterval`, `DashboardAffiliate.tsx:73-76`) | `<Helmet>` | `select('*')` × 2; 60 s polling on rarely-changing data |
| `DashboardWithdraw.tsx` | `/:locale/dashboard/withdraw` | Fresh: `withdrawals.select('*').eq(user_id)` + `getWalletBalance` + `getWalletTransactions(20)`. Realtime on `withdrawals` | `<Helmet>` | `select('*')` on `withdrawals` |
| `DashboardProfile.tsx` | `/:locale/dashboard/profile` | 0 (uses `useAuth().profile`); `updateProfile` on save | `<Helmet>` (title+desc, `noindex`) | OK |
| `DashboardCoins.tsx` | `/:locale/dashboard/coins` | Hooks: `useCoinBalance(user.id)` + `useCoinHistory(user.id)` (paginated) | `<Helmet>` (title only) | OK — encapsulated in hooks |
| `DashboardNotifications.tsx` | `/:locale/dashboard/notifications` | Hook `useNotifications(user.id)`; on mark-all/delete: `notifications.update`/`delete` | `<Helmet>` | OK |
| `DashboardTickets.tsx` | `/:locale/dashboard/tickets` | `useQuery(['my-tickets'])` and `useQuery(['ticket-detail', id])` via `TicketService` | none — no `<Helmet>` | Missing meta tags |
| `AffiliateLeaderboard` reused | `/:locale/dashboard/leaderboard` | see above | `<Helmet>` | same as `/affiliate/leaderboard` |

### Admin routes (all under `<AdminPage>` → `<AdminLayout>` — auth via `AdminPage.tsx` doing its own role check)

> **Every admin page below has NO `<Helmet>`/`<SEO>` and inherits `index.html` defaults.** They are `noindex` only because the meta in `index.html` doesn't set robots — they're effectively indexable if anyone links them. Admin pages don't typically need rich SEO but at minimum a `<title>` per page would help operators using browser tabs.

| Page | Route | DB Queries on mount | Auth | Top Issue |
|---|---|---|---|---|
| `AdminPage.tsx` | `/:locale/admin` (wrapper) | `profiles.select(role).eq(id).single` if profile not loaded | role check inside | Hand-rolled admin guard duplicates what `<AdminRoute>` would do |
| `AdminDashboard.tsx` | `/:locale/admin` | 5 parallel: `orders.select(...).gte(today)` + `profiles.select('*',head:true)` + `products.select('*',head:true)` + recent orders + topups | inherited | `select('*', head:true)` is fine for `count`, but `profiles` count on every admin tab open is expensive |
| `AdminAnalytics.tsx` | `/:locale/admin/analytics` | Many queries: `user_coins`, `coin_transactions`, `affiliate_earnings`, `profiles.select('*',count)`, `products.select('*',count)`, etc. Several `select('*', count: 'exact', head: true)` | inherited | Heavy parallel fan-out on every load — no React Query caching |
| `AdminProducts.tsx` | `/:locale/admin/products` | Fresh: `categories.select(name).eq(is_active)` + `products.select('*', count:'exact').range(...)` (paginated). Plus inserts/updates/deletes on `products` and `product_variants` | inherited | `select('*')` on `products` returns large rows incl. description/features; project columns |
| `AdminOrders.tsx` | `/:locale/admin/orders` | Fresh: `orders.select('*').order(created_at)`. Side effects: `orders.update(expired)` for stale, `orders.update(items)` to inject account creds, `product_variants.select`/`update` (sold_count) on confirm | inherited | `select('*')` returns full `items` JSONB for every row — paginate |
| `AdminUsers.tsx` | `/:locale/admin/users` | `affiliate_earnings.select(referrer_id,amount,status)` + likely `profiles.select` | inherited | Aggregates affiliate earnings client-side — should use SQL view |
| `AdminVouchers.tsx` | `/:locale/admin/vouchers` | `profiles.select(id,email,name)` + `vouchers.select('*')`; CRUD on vouchers | inherited | `select('*')` |
| `AdminWithdrawals.tsx` | `/:locale/admin/withdrawals` | `withdrawals.select('*')`; updates | inherited | `select('*')` |
| `AdminTopups.tsx` | `/:locale/admin/topups` | `wallet_topups.select(*, ...)` join | inherited | Joined select returns large rows |
| `AdminCoins.tsx` | `/:locale/admin/coins` | `coin_transactions.select('*').eq(user_id)` + others | inherited | `select('*')` |
| `AdminAffiliate.tsx` | `/:locale/admin/affiliate` | `affiliate_earnings.select('*', count:'exact')` + `referrals.select(status)` | inherited | `select('*')` |
| `AdminSystemSettings.tsx` | `/:locale/admin/settings` | `system_settings.select('*')` + updates | inherited | `select('*')` (small table — fine) |
| `AdminBanners.tsx` | `/:locale/admin/banners` | `banners.select('*')` | inherited | `select('*')` |
| `AdminPromoBanners.tsx` | `/:locale/admin/promo-banners` | `promo_banners.select('*')` + storage upload + `promo_banners.upsert` | inherited | `select('*')` |
| `AdminNokosOrders.tsx` | `/:locale/admin/nokos` | `nokos_orders.select('*').range(...)` | inherited | `select('*')` |
| `AdminWarranties.tsx` | `/:locale/admin/warranties` | not inspected | inherited | — |
| `AdminReviews.tsx` | `/:locale/admin/reviews` | not inspected | inherited | — |
| `AdminShopeeAffiliate.tsx` | `/:locale/admin/shopee-affiliate` | not inspected | inherited | — |
| `AdminFlashSale.tsx` | `/:locale/admin/flash-sale` | `product_variants.select('*').eq(product_id).eq(is_active)` per product | inherited | `select('*')` |
| `AdminBundleDeals.tsx` | `/:locale/admin/bundle-deals` | `bundle_deals.select('*')` + `product_variants.select('*').eq(product_id)` | inherited | `select('*')` × 2 |
| `AdminNewsletter.tsx` | `/:locale/admin/newsletter` | `newsletter_subscribers.select('*')` + `newsletter_stats.select('*').single` | inherited | `select('*')` |
| `AdminNotifications.tsx` | `/:locale/admin/notifications` | `notifications.select('*').eq(user_id)` + updates/deletes | inherited | `select('*')` |
| `AdminCRM.tsx` | `/:locale/admin/crm` | `useQuery` via `CrmService` (3 queries: stats, customers, interactions) | inherited | Cached via React Query — OK |
| `AdminFraudDetection.tsx` | `/:locale/admin/fraud` | `useQuery` × 4: `fraud_alerts` count queries with different filters | inherited | Cached via React Query — OK, but 4 round-trips for stats; could be one RPC |
| `AdminTickets.tsx` | `/:locale/admin/tickets` | `useQuery` via `TicketService` + direct `support_tickets.select(...)` and `ticket_messages.select(...)` for selected ticket | inherited | OK |
| `AdminRoleManagement.tsx` | (not in App.tsx routes) | `user_roles.select('*, role:role_id(*)').eq(user_id)` | n/a | **Dead route** — the page exists but no `<Route>` mounts it |
| `AdminArticles.tsx` | (not in App.tsx routes) | n/a | n/a | **Dead route** |
| `AdminSettings.tsx` | (not in App.tsx routes) | n/a | n/a | **Dead route** — `AdminSystemSettings` is the live one |

---

## Per-page detail — pages with significant issues

### `Index.tsx` (`/:locale`)

Critical homepage; lazy-loads almost everything via `useInView`. Good for LCP, but the *first paint* of the product grid waits on IntersectionObserver, so the grid appears late even on fast networks.

- `src/pages/Index.tsx:91-94` — `LazySection` wraps `ProductGridOptimized` at `height={600}`. There is no eager fetch / SSR / prefetch for this section. Flash sale and bundle sections above it also each fetch on first intersect.
- The `App.tsx` `QueryClient` has `refetchOnMount: false` + `staleTime: 5 min` (`App.tsx:182-194`) — good defaults, but it means stale flash sales linger up to 5 min after they end. For flash sale on the homepage this can mislead users.

### `ProductPage.tsx` (`/:locale/product/:slug`)

- `src/pages/ProductPage.tsx:135-156` — "Related products" `useEffect` issues an uncached `supabase.from('products').select('id, slug, name, image, logo, category, created_at, product_variants (...)')` on every product view, then filters and slices client-side. Move to a `useQuery` keyed by category, or use a server-side similar-products RPC.
- `src/pages/ProductPage.tsx:115-118` — Two near-identical `useEffect` blocks both call `window.scrollTo(0,0)` (one on mount, one on `[slug]`). Redundant.
- The page mixes `selectedVariant` local state with `useStore.addToCart` and writes directly without optimistic UI. If `addToCart` throws (e.g., quota exceeded) there's no error toast.

### `InvoicePage.tsx` (`/:locale/invoice/:code`)

- `src/pages/InvoicePage.tsx:330-360` — A 30-second `setTimeout` poll on `orders.select('status')` runs even when the realtime channel above (`useRealtimeOrders`) is connected. When realtime is healthy, this poll is wasted IO and risks racing the realtime update.
- `src/pages/InvoicePage.tsx:373-383` — `markOrderExpired()` fires from a UI countdown effect with no idempotency check; if two tabs are open it will issue duplicate `orders.update` calls.
- `src/pages/InvoicePage.tsx:283-310` — Initial fetch hard-codes a 10-second `AbortController`; on slow Supabase nodes the user sees "Timeout - koneksi lambat" even though a 6 s response would have arrived a moment later. Consider exponential retry + cache.
- Nested `GuestProductAccessSection` issues 2 more queries on every render of a paid invoice (`InvoicePage.tsx:25-53`) — could be merged into the main `fetchOrder()` query.

### `CartPage.tsx`

- `src/pages/CartPage.tsx:202-260` and `:331-440` — `handleManualTransferPayment` and `handleWalletPayment` duplicate ~80% of their bodies (build payload, insert order, reserve coins, record voucher). Refactor into `CheckoutService.createOrder({ method })`.
- `src/pages/CartPage.tsx:272-298` — Voucher recording does a two-step `vouchers.select(id).eq(code)` then `vouchers.update({used_count: x+1}).eq(id)`. This is a race-prone read-modify-write — should be a single SQL `update vouchers set used_count = used_count + 1 ... returning id` or an RPC.
- No protection against double-click checkout — `setCheckoutLoading(true)` is set inside the `try`, but the button's disabled state is bound to `checkoutLoading`, so a fast double-click can still fire two requests in the same tick.

### `CategoryPage.tsx` (`/:locale/category/:slug`)

- `src/pages/CategoryPage.tsx:31-89` — Up to **3 sequential queries** on every category click: (1) `categories.select.single`, (2) `products.select(...).ilike(category)`, (3) sometimes `products.select(...).eq(category)` retry. Migrate to `useQuery` with `staleTime` and merge into one RPC `get_products_by_category_slug(slug)`.

### `CategoriesPage.tsx` (`/:locale/categories`)

- `src/pages/CategoriesPage.tsx:50-79` — Loads **the entire active product list** to bucket categories client-side. On a 500-product catalog this is ~500 rows + their variants every visit. There is already a `categories` table — query that, then fetch top-N products per category in a separate batched query, or build a SQL view.

### `BestSellersPage.tsx` (`/:locale/best-sellers`)

- `src/pages/BestSellersPage.tsx:34-47` — Hard-coded `MOCK_BESTSELLERS` array with fabricated `sold` counts and ratings. Page also emits JSON-LD claiming `aggregateRating` (`BestSellersPage.tsx:78-92`) — risk of Google manual action for fake reviews. Either replace with real query (`order_items` aggregation) or drop the page.
- `noIndex` is *not* set, so this is currently being indexed.

### `FlashSalePage.tsx` (`/:locale/sale`)

- `src/pages/FlashSalePage.tsx:294-340` — `staleTime: 60_000` plus `refetchInterval: 120_000` plus a manual `localStorage` mirror plus a `Promise.race` 3 s timeout. Three caching layers stacked. Pick one (the React Query `staleTime` is enough given `App.tsx`'s tuned defaults).
- `src/pages/FlashSalePage.tsx:314-316` — `select('*')` against the view `flash_sales_public_view`. Acceptable for a view, but column projection still helps the wire.
- `console.log` left in production code (`FlashSalePage.tsx:308, 317-321, 396`).

### `AffiliateDashboard.tsx` (`/:locale/affiliate`)

- `src/pages/AffiliateDashboard.tsx:158-200` — Three `select('*')` queries on `vouchers`, `commissions`, `withdrawals`. Project columns.
- Auth check happens inside the component (`useAuth()`), not at the route. `App.tsx:407` mounts `<AffiliateDashboard />` directly. Wrap with `<ProtectedRoute>` to remove unauthenticated-flash and centralise the redirect.
- The "activate affiliate" path issues `vouchers.select(id).eq(code)`, then `vouchers.insert(...)`, then `profiles.update({is_affiliate:true})` — three round-trips for a single conceptual action; should be a transactional RPC `activate_affiliate(custom_code)`.

### `AffiliateLeaderboard.tsx`

- `src/pages/AffiliateLeaderboard.tsx:38-95` — Three queries (`commissions`, `vouchers`, `profiles`) and a JS join. Every visitor of `/affiliate/leaderboard` and `/dashboard/leaderboard` triggers a full table scan of `commissions`. Move to a materialised view or RPC `get_affiliate_leaderboard(limit)`.
- No pagination — slices to top 10 client-side after fetching all approved/paid commissions.
- No `staleTime` / React Query — fresh fetch every visit.

### `DashboardLayout.tsx` and dashboard children

- `src/pages/dashboard/DashboardLayout.tsx:47-55` — Auth gate is an effect (`if (!loading && !user) navigate('/login')`). Children render with `user=null` for one paint cycle. Wrap the `/dashboard` `<Route>` in `<ProtectedRoute>` in `App.tsx:413` to fix.
- None of the dashboard child fetches use React Query — every tab switch refetches. Aggregate into shared hooks (`useUserOrders`, `useWalletData`) keyed by `user.id`.
- `DashboardAccounts.tsx:41-44` and `DashboardAffiliate.tsx:73-76` use `setInterval` polling. `DashboardWallet.tsx`, `DashboardOrders.tsx`, `DashboardWithdraw.tsx`, and `TopUpInvoice.tsx` use realtime channels. Pick one paradigm per resource, not both.

### `AdminPage.tsx` and admin children

- `src/pages/admin/AdminPage.tsx:38-65` — Manual role check in `useEffect`. Replace with `<AdminRoute>` from `src/components/ProtectedRoute.tsx:127-138`, which already handles loading + role checks. Right now the role check is duplicated and the loading state is locally re-implemented.
- All 28 admin pages omit `<Helmet>` — at minimum each should set `document.title` for tab clarity. Currently every admin tab shows the home `<title>` defined in `index.html`.
- `AdminProducts.tsx`, `AdminOrders.tsx`, `AdminCoins.tsx`, `AdminVouchers.tsx`, `AdminWithdrawals.tsx`, `AdminBanners.tsx`, `AdminPromoBanners.tsx`, `AdminNokosOrders.tsx`, `AdminFlashSale.tsx`, `AdminBundleDeals.tsx`, `AdminNewsletter.tsx`, `AdminNotifications.tsx`, `AdminAffiliate.tsx`, `AdminSystemSettings.tsx`, `AdminTopups.tsx` all use `select('*')`. Most are paginated, but several (`AdminVouchers`, `AdminBanners`, `AdminPromoBanners`, `AdminNotifications`) load the full table. Consider column projection + LIMIT.

### `ComparePage.tsx`

- `src/pages/ComparePage.tsx:74-85` — `addToCart({ id, name, price, image, quantity })` shape does not match `useStore.addToCart` interface used everywhere else (`{productId, productName, productSlug, productImage, packageDuration, price, email, ...}`). Cart will store malformed items. Verify via a build step.
- No `<Helmet>` / `<SEO>` — only page besides `AuthCallbackPage` to entirely lack meta.
- `comparisonService.getComparisonDetails()` issues a `products.select(...)` with all selected IDs — uncached, fires on every visit.

### Dead routes / files

The following page files exist but are **never mounted** by `App.tsx`:

- `src/pages/CheckoutPage.tsx`
- `src/pages/PaymentPendingPage.tsx`
- `src/pages/PaymentSuccessPage.tsx`
- `src/pages/InfoPage.tsx`
- `src/pages/admin/AdminRoleManagement.tsx`
- `src/pages/admin/AdminArticles.tsx`
- `src/pages/admin/AdminSettings.tsx` (the active one is `AdminSystemSettings.tsx`)

`ComingSoon.tsx` is lazy-imported in `App.tsx:101` but is never rendered by any `<Route>`. Either delete or wire up the routes. Importing creates a chunk that ships in the bundle but is never fetched.

### Cross-cutting issues

1. **Locale-prefix double-mount.** `App.tsx:269-321` declares non-locale `<LocaleRedirect>` routes, and `App.tsx:328-435` declares the actual locale-prefixed routes. Several routes are defined twice (e.g., `/auth/callback` at `App.tsx:282` *and* `App.tsx:354`). The `auth/callback` route renders `<AuthCallbackPage>` non-locale and again locale-prefixed — every Google OAuth round trip risks mounting the page in the wrong tree.
2. **Shopee affiliate triple-mount.** `App.tsx:411-413` mounts `<ShopeeAppPremium>` at three different paths. If any of them includes `useEffect` side effects (analytics ping, etc.) you'll see triplicate firing depending on entry path.
3. **`select('*')` count.** 20 `.select('*')` call sites identified (see grep above). Given the new `20260518_fix_disk_io_exhaustion.sql` migration is concerned with Disk IO on the Nano instance, projecting columns is the single cheapest win.
4. **Polling vs realtime.** Three pages still poll on `setInterval` (`InvoicePage` 30 s, `DashboardAccounts` 30 s, `DashboardAffiliate` 60 s). Five pages use realtime. Two pages do both at once (`InvoicePage`, `DashboardOrders`). Standardise.
5. **Dynamic meta coverage.** All public marketing pages have decent meta. The whole `/dashboard` and `/admin` trees inherit `index.html` defaults — fine for `noindex` operator surfaces but `DashboardLayout` should set `<meta name="robots" content="noindex">` once at the layout level so children don't each have to remember.
6. **No error boundaries per route.** Only `<ErrorBoundary>` (root) and `<NokosErrorBoundary>` exist. A failure in `DashboardOrders` realtime handler will white-screen the whole dashboard. Wrap each section/route that does heavy IO in its own boundary.
