# Zuxop Store Cleanup Plan — Phase 1 (Focused)

## Scope: Delete These Features First

User said: "games top up, tools (kalkulator dan prompt), shopee affiliate, Subscriptions admin, Withdrawals, Promo Banners, services (shopee affiliate, shopee api, crypto, comparison, etc.)"

### 1. Delete Feature Directories
```
src/features/fee-calculator-pro/    (entire directory)
src/features/prompt-enhancer/       (entire directory)
src/features/shopee-affiliate/      (entire directory)
```

### 2. Delete Page Files
```
src/pages/GamesPage.tsx             (Games top up)
src/pages/GameDetailPage.tsx        (Game detail)
src/pages/FeeCalculatorPage.tsx     (Fee Calculator tool)
src/pages/PromptEnhancerPage.tsx    (Prompt Enhancer AI tool)
src/pages/SharedPromptPage.tsx      (Shared prompt page)
```

### 3. Delete Admin Pages
```
src/pages/admin/AdminShopeeAffiliate.tsx    (Shopee admin)
src/pages/admin/AdminSubscriptions.tsx      (Subscriptions admin)
src/pages/admin/AdminWithdrawals.tsx        (Withdrawals admin)
src/pages/admin/AdminPromoBanners.tsx       (Promo Banners admin)
```

### 4. Delete Services
```
src/services/shopeeAffiliate.service.ts     (Shopee affiliate service)
src/services/shopeeApi.service.ts           (Shopee API service)
src/services/crypto.service.ts              (Crypto payment service)
src/services/comparisonService.ts           (Product comparison service)
```

### 5. Delete API Routes
```
api/ppob-providers.ts                       (PPOB provider API — unused without PPOB)
api/prompt-enhance.ts                       (Prompt enhance API)
api/prompt-share.ts                         (Prompt share API)
```

### 6. Clean Up App.tsx
Remove lazy imports + routes for:
- GamesPage, GameDetailPage
- FeeCalculatorPage
- PromptEnhancerPage, SharedPromptPage
- ShopeeAffiliateCatalog, ShopeeAppPremium
- AdminShopeeAffiliate, AdminSubscriptions, AdminWithdrawals, AdminPromoBanners
- Non-locale redirect routes for: /games, /games/:slug, /fee-calculator, /prompt-enhancer, /prompt-enhancer/share/:shareId, /shopee, /shopee-affiliate, /affiliate/shopee, /affiliate/shopee/catalog
- Hover prefetch for fee-calculator/prompt-enhancer (lines 194-211)

### 7. Clean Up Header.tsx
- Remove `<SimpleDropdown variant="tools" />` (Fee Calculator + Prompt Enhancer)
- Remove from layanan dropdown: Shopee item if present
- Keep: Nokos, Apps Premium, MegaMenu (PPOB), Games nav, Layanan dropdown

### 8. Clean Up vite.config.ts
- Remove `generateGamePages()` function and its invocation
- Update `generateSitemap()` to exclude /games/* URLs

### 9. Delete Markdown Docs
```
SHOPEE_AFFILIATE_SETUP.md
```

### 10. Verify Build
- `npm run build` must succeed

---

## NOT Being Deleted (Explicitly Kept)
- PPOB pages (pulsa, paket data, PLN, PDAM, BPJS, etc.)
- Games nav item in Header (but games pages are deleted — need to remove nav too)
- Affiliate system (affiliate.service.ts, AffiliateDashboard, etc.)
- Coin system (coin.service.ts, CoinCashbackPage, etc.)
- Wallet, Withdrawals dashboard page
- All core infrastructure
- CRM feature
- Flash Sale, Bundle Deals, Gift Card, Daily Checkin pages
- All admin pages not listed above
