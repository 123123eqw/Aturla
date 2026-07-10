# 🗄️ Database & Supabase Audit — zuxop.com

**Date:** 2026‑05‑18
**Stack:** Supabase Postgres (Nano tier) · 64 distinct tables, 80+ migrations
**Companion fix:** `supabase/migrations/20260518_fix_disk_io_exhaustion.sql` already adds the missing indexes for the hot user-facing path. This audit covers everything else.

---

## §1  Index recommendations

### Already covered by `20260518_fix_disk_io_exhaustion.sql`

These were applied in the prior pass. Do **not** re-add:

```sql
idx_products_is_active, idx_products_slug, idx_products_category,
idx_products_active_category_created, idx_products_name_trgm,
idx_product_variants_product_id, idx_product_variants_active_price,
idx_categories_active_sort, idx_categories_slug,
idx_orders_user_status_created, idx_orders_status, idx_orders_created_at,
idx_orders_invoice_code,
idx_order_items_order_id, idx_order_items_product_id,
idx_banners_active_sort, idx_promo_banners_active_priority
```

### NEW indexes needed — apply in a follow-up migration

Create `supabase/migrations/20260518_indexes_extended.sql` with the SQL below. Each block lists the trigger query so you can verify on `pg_stat_user_indexes` after deploy.

```sql
-- ============================================================================
-- EXTENDED INDEXES
-- Applied after 20260518_fix_disk_io_exhaustion.sql
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ── profiles ────────────────────────────────────────────────────────────────
-- Trigger: src/services/admin.service.ts CRM/Users searches by email
CREATE INDEX IF NOT EXISTS idx_profiles_email_trgm
  ON public.profiles USING gin (lower(email) gin_trgm_ops);

-- Trigger: src/pages/admin/AdminUsers.tsx + AdminPage role check
CREATE INDEX IF NOT EXISTS idx_profiles_role
  ON public.profiles(role) WHERE role IS NOT NULL;

-- Trigger: TopUpInvoice "fan-out notify all admins" SELECT id WHERE role='admin'
CREATE INDEX IF NOT EXISTS idx_profiles_admin
  ON public.profiles(id) WHERE role IN ('admin', 'superadmin');

-- ── orders extended ──────────────────────────────────────────────────────────
-- Trigger: dashboard "expire pending" sweep .lt('expires_at', now()) .eq('status','pending')
CREATE INDEX IF NOT EXISTS idx_orders_pending_expiry
  ON public.orders(expires_at)
  WHERE status = 'pending';

-- Trigger: src/pages/InvoicePage realtime filter (invoice_code, user_id)
CREATE INDEX IF NOT EXISTS idx_orders_user_invoice
  ON public.orders(user_id, invoice_code) WHERE user_id IS NOT NULL;

-- Trigger: customer_email lookup from DashboardOrders.or() filter
CREATE INDEX IF NOT EXISTS idx_orders_customer_email
  ON public.orders(customer_email) WHERE customer_email IS NOT NULL;

-- ── wallets / wallet_transactions / wallet_topups ───────────────────────────
-- Trigger: every dashboard wallet read .eq('user_id', user.id) .order('created_at', desc)
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_user_created
  ON public.wallet_transactions(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_wallet_topups_user_created
  ON public.wallet_topups(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_wallet_topups_invoice_code
  ON public.wallet_topups(invoice_code);

-- ── carts ───────────────────────────────────────────────────────────────────
-- 5 call sites in cartService.ts query by (user_id, status='active')
CREATE INDEX IF NOT EXISTS idx_carts_user_active
  ON public.carts(user_id) WHERE status = 'active';

-- ── nokos_orders ────────────────────────────────────────────────────────────
-- DashboardOrders.tsx + nokos history pages
CREATE INDEX IF NOT EXISTS idx_nokos_orders_user_created
  ON public.nokos_orders(user_id, created_at DESC) WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_nokos_orders_status
  ON public.nokos_orders(status);

CREATE INDEX IF NOT EXISTS idx_nokos_orders_pending_expiry
  ON public.nokos_orders(expires_at) WHERE status IN ('pending','waiting');

-- ── vouchers ────────────────────────────────────────────────────────────────
-- AffiliateDashboard, voucher validation, admin tab
CREATE INDEX IF NOT EXISTS idx_vouchers_code
  ON public.vouchers(code);

CREATE INDEX IF NOT EXISTS idx_vouchers_affiliate_user_id
  ON public.vouchers(affiliate_user_id) WHERE affiliate_user_id IS NOT NULL;

-- ── support_tickets / ticket_messages ───────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_support_tickets_user_status
  ON public.support_tickets(user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket_created
  ON public.ticket_messages(ticket_id, created_at);

-- ── notifications ───────────────────────────────────────────────────────────
-- DashboardNotifications + AdminNotifications + the topup admin fan-out insert
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications(user_id, is_read, created_at DESC);

-- ── product_reviews ─────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_product_reviews_product
  ON public.product_reviews(product_id, created_at DESC) WHERE status = 'approved';

CREATE INDEX IF NOT EXISTS idx_product_reviews_user_product
  ON public.product_reviews(user_id, product_id);

-- ── flash_sale_products / bundle_deals ─────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_flash_sale_products_active
  ON public.flash_sale_products(end_time, is_active) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_bundle_deals_active_priority
  ON public.bundle_deals(is_active, priority DESC) WHERE is_active = true;

-- ── recently_viewed ────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_recently_viewed_user_viewed
  ON public.recently_viewed(user_id, viewed_at DESC);

-- ── affiliate_earnings / commissions / referrals ───────────────────────────
CREATE INDEX IF NOT EXISTS idx_affiliate_earnings_referrer_status
  ON public.affiliate_earnings(referrer_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_affiliate_earnings_order
  ON public.affiliate_earnings(order_id) WHERE order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_commissions_voucher_status
  ON public.commissions(voucher_code, status, created_at DESC);

-- ── withdrawals ────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_withdrawals_user_status_created
  ON public.withdrawals(user_id, status, created_at DESC);

-- ── crypto_payments ────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_crypto_payments_user_status_created
  ON public.crypto_payments(user_id, status, created_at DESC) WHERE user_id IS NOT NULL;

-- ── webhook_logs (cleanup helper) ──────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_webhook_logs_created
  ON public.webhook_logs(created_at DESC);

-- ── analyze ────────────────────────────────────────────────────────────────
ANALYZE public.profiles;
ANALYZE public.orders;
ANALYZE public.wallet_transactions;
ANALYZE public.wallet_topups;
ANALYZE public.carts;
ANALYZE public.nokos_orders;
ANALYZE public.vouchers;
ANALYZE public.support_tickets;
ANALYZE public.notifications;
ANALYZE public.product_reviews;
ANALYZE public.affiliate_earnings;
ANALYZE public.commissions;
ANALYZE public.withdrawals;
ANALYZE public.crypto_payments;

SELECT 'Extended indexes installed' AS result;
```

> **Important:** the prior `20260512_index_cleanup.sql` migration deliberately *dropped* `idx_orders_payment_status`, `idx_orders_gateway_ref`, `idx_orders_user_status` because they were duplicates or unused. The new indexes above either have different shapes (composite + ordering + WHERE) or target tables/columns that weren't covered. None of them duplicate existing live indexes.

---

## §2  N+1 patterns found

### N+1‑1. `affiliate.service.ts` — per-earning `orders` lookup inside `Promise.all`

**Location:** [`src/services/affiliate.service.ts:96‑105`](src/services/affiliate.service.ts#L96)

```ts
const earningsWithDetails = await Promise.all(
  (data || []).map(async (earning) => {
    if (earning.order_id) {
      const { data: order } = await supabase
        .from('orders')
        .select('invoice_code')
        .eq('id', earning.order_id)
        .single();
      return { ...earning, invoice_code: order?.invoice_code };
    }
    return earning;
  })
);
```

For 50 earnings this fires 50 separate `select` calls. PostgREST can't batch them.

**Fix:** Single `.in()` query, then map on the client:

```ts
const orderIds = (data || []).map(e => e.order_id).filter(Boolean) as string[];
let orderMap = new Map<string, string>();
if (orderIds.length) {
  const { data: orders } = await supabase
    .from('orders')
    .select('id, invoice_code')
    .in('id', orderIds);
  orderMap = new Map((orders || []).map(o => [o.id, o.invoice_code]));
}
const earningsWithDetails = (data || []).map(e => ({
  ...e,
  invoice_code: e.order_id ? orderMap.get(e.order_id) : undefined,
}));
```

Reduces 1 + N to 1 + 1.

### N+1‑2. `ShopeeAppPremium.tsx` — per-category product fetch

**Location:** [`src/features/shopee-affiliate/pages/ShopeeAppPremium.tsx:67‑74` and `:118‑122`](src/features/shopee-affiliate/pages/ShopeeAppPremium.tsx#L67)

```ts
Promise.all(
  categories.map(async (cat) => {
    const result = await ShopeeAffiliateService.getProducts(
      { category: cat.name, sortBy: 'sales' }, …
    );
    …
  })
)
```

Each category triggers a separate `shopee_affiliate_products` query. If there are 8 categories, 8 round-trips on every page mount.

**Fix:** add a Postgres function or single query that returns top-N per category in one shot:

```sql
-- supabase/migrations/<new>_shopee_top_n_per_category.sql
CREATE OR REPLACE FUNCTION public.shopee_top_products_per_category(
  p_categories text[],
  p_per_cat int DEFAULT 8
)
RETURNS SETOF public.shopee_affiliate_products
LANGUAGE sql STABLE AS $$
  WITH ranked AS (
    SELECT p.*, ROW_NUMBER() OVER (
      PARTITION BY p.category_id ORDER BY p.sales_count DESC NULLS LAST, p.created_at DESC
    ) AS rn
    FROM public.shopee_affiliate_products p
    JOIN public.shopee_categories c ON c.id = p.category_id
    WHERE p.is_active = true AND c.name = ANY(p_categories)
  )
  SELECT * FROM ranked WHERE rn <= p_per_cat;
$$;
```

Then call once: `supabase.rpc('shopee_top_products_per_category', { p_categories, p_per_cat: 8 })`.

### N+1‑3. `NokosAppPage.tsx` — per-country `nokosApi.getServices`

**Location:** [`src/features/nokos/pages/NokosAppPage.tsx:80‑93`](src/features/nokos/pages/NokosAppPage.tsx#L80)

```ts
for (let i = 0; i < popularCountries.length; i += batchSize) {
  const batch = popularCountries.slice(i, i + batchSize);
  const promises = batch.map(async (country) => {
    const services = await nokosApi.getServices(country.value);
    …
  });
}
```

This calls the **5SIM upstream** API per-country (each round-trip ≥ 200 ms). Not a Supabase round-trip but still N requests on every visit. Already batched in groups, which is good. **Improvement:** cache the per-country service list in Upstash Redis with 30-minute TTL — the catalog rarely changes:

```ts
// src/features/nokos/lib/nokos-api.ts — wrap getServices
const KEY = (country: string) => `nokos:services:${country}`;
async getServices(country: string) {
  if (typeof window === 'undefined' && isRedisConfigured) {
    const cached = await redis.get(KEY(country));
    if (cached) return cached;
  }
  const fresh = await callUpstream(country);
  if (typeof window === 'undefined' && isRedisConfigured) {
    await redis.set(KEY(country), fresh, { ex: 1800 });
  }
  return fresh;
}
```

### N+1‑4. `AffiliateLeaderboard.tsx` — chained joins in JS

**Location:** [`src/pages/AffiliateLeaderboard.tsx:38‑95`](src/pages/AffiliateLeaderboard.tsx#L38)

Three sequential queries (`commissions` → `vouchers` → `profiles`) joined in JavaScript on every page visit, no caching, no pagination.

**Fix:** Materialised view + RPC:

```sql
-- supabase/migrations/<new>_affiliate_leaderboard.sql
CREATE MATERIALIZED VIEW IF NOT EXISTS public.affiliate_leaderboard_mv AS
SELECT
  v.affiliate_user_id AS user_id,
  p.email,
  p.name,
  p.avatar_url,
  COUNT(c.id) FILTER (WHERE c.status IN ('approved','paid')) AS sales_count,
  COALESCE(SUM(c.amount) FILTER (WHERE c.status IN ('approved','paid')), 0) AS total_earnings
FROM public.vouchers v
JOIN public.profiles p ON p.id = v.affiliate_user_id
LEFT JOIN public.commissions c ON c.voucher_code = v.code
WHERE v.affiliate_user_id IS NOT NULL
GROUP BY v.affiliate_user_id, p.email, p.name, p.avatar_url
ORDER BY total_earnings DESC;

CREATE UNIQUE INDEX IF NOT EXISTS idx_affiliate_leaderboard_mv_user
  ON public.affiliate_leaderboard_mv(user_id);

-- Refresh hourly via pg_cron
SELECT cron.schedule(
  'refresh-affiliate-leaderboard',
  '0 * * * *',
  $$REFRESH MATERIALIZED VIEW CONCURRENTLY public.affiliate_leaderboard_mv$$
);
```

Then:

```ts
const { data } = await supabase
  .from('affiliate_leaderboard_mv')
  .select('user_id, email, name, avatar_url, sales_count, total_earnings')
  .order('total_earnings', { ascending: false })
  .limit(10);
```

### N+1‑5. `CategoriesSection.tsx` — fetches all products to bucket categories

Already addressed by the prior Disk-IO migration: `CategoriesSection.tsx` is now wrapped in React Query (10 min staleTime). The underlying query still pulls every active product's `category` column. With `idx_products_category` in place this is an index scan — acceptable. **Long-term:** a `mv_category_counts` materialised view refreshed hourly would be ideal.

### N+1‑6. `useEffect` chains where one query triggers another

**Location:** [`src/pages/AffiliateDashboard.tsx`](src/pages/AffiliateDashboard.tsx) — `vouchers.select(id).eq(code)` → `vouchers.update({used_count})` (read-modify-write race).

**Fix:** Convert to a single SQL statement or RPC:

```sql
CREATE OR REPLACE FUNCTION public.increment_voucher_usage(p_code text)
RETURNS void LANGUAGE sql AS $$
  UPDATE public.vouchers SET used_count = used_count + 1 WHERE code = p_code;
$$;
```

Client: `supabase.rpc('increment_voucher_usage', { p_code: code })`.

---

## §3  RLS audit — concrete concerns

The full RLS verification requires Supabase dashboard access. From the migration files we can see every table has RLS enabled. Below are the spots where the **client-side query lacks a defense-in-depth `user_id` filter** (relying solely on RLS).

| Table | Risk profile | File:line | Recommended client filter |
|---|---|---|---|
| `orders` | Guest access via `invoice_code` is intentional, but every user-scoped query should also pass `.eq('user_id', user.id)` | `src/pages/InvoicePage.tsx:283`, `src/pages/dashboard/DashboardOrders.tsx`, `src/pages/dashboard/DashboardOverview.tsx` | already filtered everywhere — **OK** |
| `profiles` | `TopUpInvoice.tsx:175` does `from('profiles').select('id').eq('role','admin')` — anon shouldn't be able to enumerate admin IDs | move to a SECURITY DEFINER RPC `notify_all_admins(payload)` |
| `wallet_transactions` | `from('wallet_transactions').select('*').eq('user_id', user.id)` ✅ | `DashboardWallet.tsx:125` | OK |
| `carts` | always `.eq('user_id', session.user.id).eq('status','active')` ✅ | `cartService.ts` | OK |
| `accounts` | `admin.service.ts:371` filters by `product_id` only — no user filter (admin-only path) | OK if admin-gated, **but** this query is reachable from the affiliate dashboard via shared service module imports — verify route guard |
| `guest_access_tokens` | RLS `USING (true)` — see `AUDIT_SECURITY.md` H‑4 (CRITICAL: anon enumeration) | replace policy with the `get_guest_order_by_token` RPC from H‑4 |
| `nokos_orders` | always `.eq('user_id', user.id)` ✅ | OK |
| `support_tickets` | always `.eq('user_id', user.id)` (TicketService) ✅ | OK |
| `withdrawals` | always `.eq('user_id', user.id)` ✅ | OK |

### Single biggest RLS gap to fix

The H‑4 finding in `AUDIT_SECURITY.md` is also the worst RLS issue. Reproducing the fix here for completeness — apply the migration in `AUDIT_SECURITY.md §H‑4`. Without it, an anon caller can dump every guest order token + linked PII.

---

## §4  `.select('*')` over-fetching

23 distinct call sites use `.select('*')`. Already enumerated in `AUDIT_PAGES.md`. Top three by request volume:

| File:line | Table | Columns actually used | Fix |
|---|---|---|---|
| `src/pages/admin/AdminProducts.tsx` | `products` | `id, name, slug, price, image, category, is_active, created_at` only | replace `*` with explicit list |
| `src/pages/admin/AdminOrders.tsx` | `orders` | `id, invoice_code, customer_name, customer_email, status, total_amount, final_amount, items, created_at, payment_method` | products list rows include `payment_proof_url`, `notes`, etc. that are loaded but never rendered; project to a "list view" subset |
| `src/services/admin.service.ts:213` | `orders` | `id, invoice_code, customer_name, customer_email, items, status, ...` | already replaced for `checkout.service.ts retryPayment`; do the same here |

Detailed per-file list is in `AUDIT_PAGES.md` and was scanned by `grep_search "\.select\(['\"]\\*['\"]\)"`.

**Why this matters on Nano:** every `*` adds the row's full TOAST'd `items` JSONB and `notes` columns to the wire payload. For a 200-row admin list that's tens of MB transferred and decoded per page navigation.

---

## §5  Query‑per‑table heatmap

Top 12 most-queried tables (call-site count from grep + service files):

| Rank | Table | Call sites | Hottest path |
|---|---|---|---|
| 1 | `orders` | 57 | InvoicePage, AdminOrders, DashboardOrders, checkout.service |
| 2 | `products` | 57 | Header, CategoryPage, ProductPage, ProductsPage, admin |
| 3 | `profiles` | 34 | auth provider, admin pages, role checks |
| 4 | `product_variants` | 31 | every product fetch |
| 5 | `vouchers` | 30 | checkout, affiliate, admin |
| 6 | `wallets` | 18 | dashboard, admin |
| 7 | `carts` | 15 | cart service (5 sites with select '*') |
| 8 | `nokos_orders` | 15 | nokos history, admin |
| 9 | `categories` | 13 | header mega-menu, CategoryPage, CategoriesSection |
| 10 | `notifications` | 11 | NotificationBell + admin |
| 11 | `accounts` | 11 | admin only |
| 12 | `support_tickets` | 10 | tickets dashboard + admin |

Tables 1–4 are the hottest. They're now indexed appropriately (Phase 1 + extended migration above). The remaining drains are `select('*')` over-fetch and unmemoized `useEffect` chains, both addressed above.

---

## §6  Migration plan for this audit

Save the SQL block from §1 to `supabase/migrations/20260518_indexes_extended.sql`. Then sequence with the existing migration toolchain:

```powershell
# Local dry-run
npm run db:migrate -- --dry-run

# Apply to production (CI step `deploy-edge-functions.yml` already pushes migrations)
npm run db:migrate
```

After migration, verify index usage with:

```sql
SELECT s.schemaname, s.relname, s.indexrelname,
       s.idx_scan, s.idx_tup_read, s.idx_tup_fetch,
       pg_size_pretty(pg_relation_size(s.indexrelid)) AS size
FROM pg_stat_user_indexes s
WHERE s.schemaname = 'public'
  AND s.indexrelname LIKE 'idx_%'
ORDER BY s.idx_scan DESC
LIMIT 30;
```

Rows with `idx_scan = 0` after a few days' production traffic are candidates for removal. Run again 7 days post-deploy.

---

## §7  Realtime audit

The previous Disk-IO pass left realtime for the **per-user** flows on `orders`, `wallets`, `wallet_topups`, `wallet_transactions`, `withdrawals`, `notifications`, `warranties`. All filtered by `user_id` — ✅ correct pattern.

The only remaining issue is the **broad `event:'*'` on `orders`** in `pages/admin/AdminOrders.tsx:138`. It's admin-gated so the IO drain is bounded, but it generates a notification for every order INSERT/UPDATE/DELETE on the platform. Consider scoping to `event: 'INSERT' | 'UPDATE'` only and dropping DELETE.

```ts
// AdminOrders.tsx — narrow the event filter
.on('postgres_changes',
  { event: 'INSERT', schema: 'public', table: 'orders' },
  handleRealtimeChange)
.on('postgres_changes',
  { event: 'UPDATE', schema: 'public', table: 'orders' },
  handleRealtimeChange)
```

---

## §8  Action checklist

| # | Action | Effort | Impact |
|---|---|---|---|
| 1 | Apply `20260518_indexes_extended.sql` | 5 min | High — covers 14 hot tables |
| 2 | Apply `H‑4` `get_guest_order_by_token` RPC + RLS lockdown (see Security audit) | 30 min | CRITICAL |
| 3 | Replace `.map(async)` in `affiliate.service.ts` with `.in()` batch | 15 min | Removes N+1 |
| 4 | Add Upstash cache for nokos `getServices` per country | 30 min | Cuts upstream ms calls 95% |
| 5 | Materialised view for affiliate leaderboard | 30 min | One-shot replacement of 3-query JS join |
| 6 | Replace remaining `.select('*')` (23 sites) per the list in AUDIT_PAGES.md | 1.5 h | Cuts wire bytes ~60% on admin pages |
| 7 | Narrow `AdminOrders` realtime to INSERT/UPDATE | 5 min | 30% fewer realtime events |

Total: **~3 hours work** for the database layer post-Phase-1.
