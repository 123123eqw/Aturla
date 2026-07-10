# Zuxop Store Cleanup Plan — Nokos + Apps Premium + Affiliate + Coin

## Goal

Strip the codebase to **only these features**:
1. **Nokos** (Virtual Number / OTP) — `src/features/nokos/`
2. **Apps Premium** (Digital Products: Canva Pro, CapCut, Netflix, etc.)
3. **Affiliate** (Referral program, leaderboard, earnings)
4. **Coin** (ZUX Coin cashback, daily checkin, coin balance)

Plus all **core infrastructure**: auth, cart, checkout, wallet, dashboard, admin, shared UI.

**Backup**: ✅ Git tag `backup-before-cleanup-2026-07-01`

---

## What We KEEP

### Features (src/features/)
| Directory | Reason |
|---|---|
| `nokos/` | Core feature — virtual numbers |
| `auth/` | Login/register/OAuth |
| `cart/` | Shopping cart |
| `checkout/` | Checkout flow |
| `product/` | Product grid/card components |
| `wallet/` | Wallet store |
| `admin/` | Admin layout & shared components |

### Pages to KEEP
- `Index.tsx`, `ProductsPage.tsx`, `ProductPage.tsx`, `CartPage.tsx`, `CheckoutPage.tsx`
- Auth: `LoginPage`, `RegisterPage`, `AuthCallbackPage`, `ForgotPasswordPage`, `ResetPasswordPage`
- `InvoicePage`, `InvoiceSearchPage`, `GuestProductAccess`
- `NotFound`, `OfflinePage`
- Legal: `TermsPage`, `PrivacyPage`, `RefundPage`, `FAQPage`
- Content: `ArticlesPage`, `ArticlePage`, `InfoPage`, `HowToOrderPage`
- **Affiliate**: `AffiliateDashboard`, `AffiliateLeaderboard`
- **Coin**: `CoinCashbackPage`
- Dashboard: `DashboardLayout`, `DashboardOverview`, `DashboardOrders`, `DashboardWallet`, `DashboardProfile`, `DashboardTickets`, `DashboardNotifications`, `DashboardAccounts`, `DashboardAffiliate`, `DashboardWithdraw`, `DashboardCoins`, `DashboardCheckin`, `TopUpInvoice`
- Admin: `AdminPage`, `AdminDashboard`, `AdminProducts`, `AdminOrders`, `AdminNokosOrders`, `AdminUsers`, `AdminVouchers`, `AdminSettings`, `AdminSystemSettings`, `AdminBanners`, `AdminReviews`, `AdminWithdrawals`, `AdminTopups`, `AdminAffiliate`, `AdminCoins`, `AdminAnalytics`, `AdminNewsletter`, `AdminNotifications`, `AdminTickets`, `AdminFinance`, `AdminSearchAnalytics`, `AdminTeam`, `AdminRoleManagement`

---

## What We REMOVE

### Phase 1: Delete Feature Directories
```
src/features/fee-calculator-pro/    (entire directory — Fee Calculator Pro)
src/features/prompt-enhancer/       (entire directory — Prompt Enhancer AI)
src/features/shopee-affiliate/      (entire directory — Shopee Affiliate)
src/features/crm/                   (entire directory — CRM)
```

### Phase 2: Delete Standalone Page Files
**PPOB pages (9 files):**
```
src/pages/PPOBPage.tsx
src/pages/PulsaPage.tsx
src/pages/PaketDataPage.tsx
src/pages/PLNPage.tsx
src/pages/PDAMPage.tsx
src/pages/BPJSPage.tsx
src/pages/InternetPage.tsx
src/pages/TVStreamingPage.tsx
src/pages/EMoneyPage.tsx
src/pages/PascabayarPage.tsx
```

**Game pages (2 files):**
```
src/pages/GamesPage.tsx
src/pages/GameDetailPage.tsx
```

**Tools pages (3 files):**
```
src/pages/FeeCalculatorPage.tsx
src/pages/PromptEnhancerPage.tsx
src/pages/SharedPromptPage.tsx
```

**Other removed pages (15 files):**
```
src/pages/VoucherPage.tsx
src/pages/JasaPage.tsx
src/pages/MockPaymentPage.tsx
src/pages/FlashSalePage.tsx
src/pages/BundleDealsPage.tsx
src/pages/BundleDetailPage.tsx
src/pages/GiftCardPage.tsx
src/pages/DailyCheckinPage.tsx
src/pages/BestSellersPage.tsx
src/pages/NewArrivalsPage.tsx
src/pages/CryptoPaymentPage.tsx
src/pages/ComparePage.tsx
src/pages/AppComparisonPage.tsx
src/pages/CityPage.tsx
src/pages/AdvertisePage.tsx
src/pages/InviteAcceptPage.tsx
src/pages/PaymentPendingPage.tsx
src/pages/PaymentSuccessPage.tsx
src/pages/ComingSoon.tsx
```

### Phase 3: Delete Unused Shared Components
```
src/shared/components/GameTopUpSection.tsx
src/shared/components/PPOBSection.tsx
src/components/payment/CryptoPaymentModal.tsx
src/components/FlashSaleSection.tsx
src/components/FlashSaleBundleRow.tsx
src/components/BundleDealsSection.tsx
src/components/BundleSuggestion.tsx (if only used by bundles)
```

### Phase 4: Delete Unused Services
```
src/services/crm.service.ts
src/services/shopeeAffiliate.service.ts
src/services/shopeeApi.service.ts
src/services/crypto.service.ts
src/services/comparisonService.ts
src/services/newsletterService.ts
src/services/subscription.service.ts
src/services/analytics.service.ts (check if admin uses it)
src/services/sitemap.service.ts
```

**KEEP these services:**
- `product.service.ts`, `cartService.ts`, `checkout.service.ts`, `payment.service.ts`
- `reviewsService.ts`, `ticket.service.ts`, `admin.service.ts`
- `affiliate.service.ts` (affiliate feature)
- `coin.service.ts` (coin feature)
- `cached-api.service.ts`, `searchAnalytics.service.ts`
- `recentlyViewedService.ts`

### Phase 5: Delete Unused Hooks
```
src/hooks/useCommission.ts (if only used by removed features)
src/hooks/useSoundNotification.ts
```

**KEEP these hooks:**
- `useAffiliate.ts`, `useCoin.ts`, `useCheckin.ts` (affiliate + coin features)
- `useNotifications.ts`, `useRoleManagement.ts`, `useUserManagement.ts` (admin/dashboard)
- `usePWA.ts`, `usePushNotifications.ts` (PWA components)
- All other hooks

### Phase 6: Delete Unused Admin Pages
```
src/pages/admin/AdminShopeeAffiliate.tsx
src/pages/admin/AdminFlashSale.tsx
src/pages/admin/AdminBundleDeals.tsx
src/pages/admin/AdminCRM.tsx
src/pages/admin/AdminFraudDetection.tsx
src/pages/admin/AdminSubscriptions.tsx
src/pages/admin/AdminKanban.tsx
src/pages/admin/AdminKnowledgeBase.tsx
src/pages/admin/AdminPromoBanners.tsx
src/pages/admin/AdminWarranties.tsx
```

### Phase 7: Clean Up App.tsx
Remove ALL lazy imports and routes for:
- PPOB pages (10 pages × 2 routes each = ~20 route entries)
- Games pages (2 pages)
- Fee Calculator (1 page + hover prefetch)
- Prompt Enhancer (2 pages + hover prefetch)
- Shopee Affiliate (2 pages)
- Flash Sale, Bundle Deals, Bundle Detail, Gift Card, Daily Checkin
- Best Sellers, New Arrivals, Crypto Payment
- Compare, App Comparison, City, Advertise, Invite Accept
- Voucher, Jasa, Mock Payment, ComingSoon
- Payment Pending, Payment Success
- Non-locale redirect routes for all removed features

### Phase 8: Clean Up Header.tsx
**Current nav (line 277-291):**
```
NavItem /nokos           → KEEP
NavItem /products        → KEEP
MegaMenu (PPOB)          → REMOVE
NavItem /games           → REMOVE
SimpleDropdown tools     → REMOVE (fee calculator + prompt enhancer)
SimpleDropdown layanan   → KEEP (simplify: remove voucher, keep affiliate + invoice + coin)
```

### Phase 9: Clean Up Footer.tsx
Remove from productCategories: pulsaData, topUpGame, ppob
Add: nokos link
Update footer description text

### Phase 10: Clean Up vite.config.ts
- Remove `generateGamePages()` function and invocation
- Remove game-related data
- Update `generateSitemap()` to exclude removed URLs
- Keep: generateNokosPages, generateProductOGPages, generateStaticPages, generateRobotsTxt

### Phase 11: Delete Unused API Routes
```
api/ppob-providers.ts
api/prompt-enhance.ts
api/prompt-share.ts
api/ai-content.ts
api/faq-schema.ts
```

### Phase 12: Update index.html
- Update noscript section to remove PPOB/games references
- Update meta description if it mentions removed features

### Phase 13: Delete Unused Markdown Docs
```
SHOPEE_AFFILIATE_SETUP.md
PUSH_NOTIFICATION_SETUP.md
FINTECH_ECOSYSTEM_SUMMARY.md
INI LINK NYA httpssshopeecoid2g89Xq9a5d.md
PROPOSED-CHANGES.md
ABANDONED_CART_SETUP.md
```

### Phase 14: Verify Build & Test
- `npm run build` must succeed
- Test remaining pages load correctly

---

## Navigation Structure After Cleanup

```mermaid
graph LR
    subgraph Header Navigation
        A[Nokos] --> B[Virtual Numbers]
        C[Apps Premium] --> D[Digital Products]
        E[Layanan] --> F[Affiliate]
        E --> G[ZUX Coin]
        E --> H[Cek Invoice]
    end
```

---

## Execution Order

1. Delete feature directories (fee-calculator-pro, prompt-enhancer, shopee-affiliate, crm)
2. Delete standalone pages (PPOB, games, tools, other removed pages)
3. Delete unused shared components
4. Delete unused services
5. Delete unused hooks
6. Delete unused admin pages
7. Clean up App.tsx (imports + routes)
8. Clean up Header.tsx (navigation)
9. Clean up Footer.tsx (links)
10. Clean up vite.config.ts (build plugins)
11. Delete unused API routes
12. Update index.html
13. Delete unused markdown docs
14. Verify build
15. Test

---

## Safety Net

Git backup at tag `backup-before-cleanup-2026-07-01` — can always revert with:
```bash
git checkout backup-before-cleanup-2026-07-01
```
