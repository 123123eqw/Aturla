-- ============================================================
-- MIGRATION: Optimize Slow Queries
-- Date: 2026-05-12
-- 
-- Based on Supabase Query Performance report (177 slow queries)
-- Targets application-level queries that can be improved with indexes
-- 
-- IMPORTANT: Run this in Supabase SQL Editor
-- ============================================================


-- ════════════════════════════════════════════════════════════════
-- 1. INDEXES FOR FREQUENTLY QUERIED TABLES
-- ════════════════════════════════════════════════════════════════

-- ── notifications: queried by user_id + ordered by created_at DESC ──
-- Query: SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC
-- Calls: 1,853 | Mean: 11.4ms
CREATE INDEX IF NOT EXISTS idx_notifications_user_created 
  ON public.notifications (user_id, created_at DESC);

-- ── wallets: queried by user_id (single row lookup) ──
-- Query: SELECT * FROM wallets WHERE user_id = $1
-- Calls: 4,925 | Mean: 3.4ms
-- user_id already has UNIQUE constraint, so index exists. Verify:
CREATE UNIQUE INDEX IF NOT EXISTS idx_wallets_user_id 
  ON public.wallets (user_id);

-- ── products: filtered by is_active, ordered by name ──
-- Query: SELECT id, name, slug, category, logo FROM products WHERE is_active = true ORDER BY name
-- Calls: 2,040 (622 auth + 1,418 anon) | Mean: 8-41ms
CREATE INDEX IF NOT EXISTS idx_products_active_name 
  ON public.products (name) WHERE is_active = true;

-- ── recently_viewed: INSERT ON CONFLICT (user_id, product_id) ──
-- Query: INSERT INTO recently_viewed ... ON CONFLICT(user_id, product_id) DO UPDATE
-- Calls: 152 | Mean: 177ms (very slow for an upsert!)
-- Need a unique index on (user_id, product_id) for the ON CONFLICT to work efficiently
CREATE UNIQUE INDEX IF NOT EXISTS idx_recently_viewed_user_product 
  ON public.recently_viewed (user_id, product_id);

-- ── nokos_orders: queried by id + user_id ──
-- Query: SELECT * FROM nokos_orders WHERE id = $1 AND user_id = $2
-- Calls: 1,707 | Mean: 7.3ms
CREATE INDEX IF NOT EXISTS idx_nokos_orders_id_user 
  ON public.nokos_orders (id, user_id);

-- ── orders: commonly queried by user_id and status ──
CREATE INDEX IF NOT EXISTS idx_orders_user_status 
  ON public.orders (user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_invoice_code 
  ON public.orders (invoice_code);

-- ── order_items: queried by order_id ──
CREATE INDEX IF NOT EXISTS idx_order_items_order_id 
  ON public.order_items (order_id);

-- ── delivered_accounts: queried by order_id ──
CREATE INDEX IF NOT EXISTS idx_delivered_accounts_order_id 
  ON public.delivered_accounts (order_id);

-- ── product_variants: queried by product_id + is_active ──
CREATE INDEX IF NOT EXISTS idx_product_variants_product_active 
  ON public.product_variants (product_id) WHERE is_active = true;

-- ── coin_transactions: queried by user_id ──
CREATE INDEX IF NOT EXISTS idx_coin_transactions_user 
  ON public.coin_transactions (user_id, created_at DESC);

-- ── wallet_transactions: queried by user_id ──
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_user 
  ON public.wallet_transactions (user_id, created_at DESC);

-- ── wallet_topups: queried by user_id + status ──
CREATE INDEX IF NOT EXISTS idx_wallet_topups_user_status 
  ON public.wallet_topups (user_id, status);

-- ── voucher_usage: queried by voucher_code + user_id ──
CREATE INDEX IF NOT EXISTS idx_voucher_usage_code_user 
  ON public.voucher_usage (voucher_code, user_id);

-- ── commissions: queried by affiliate_user_id ──
CREATE INDEX IF NOT EXISTS idx_commissions_affiliate 
  ON public.commissions (affiliate_user_id, status);

-- ── warranties: queried by order_id and user_id ──
CREATE INDEX IF NOT EXISTS idx_warranties_user 
  ON public.warranties (user_id, status);

CREATE INDEX IF NOT EXISTS idx_warranties_order 
  ON public.warranties (order_id);

-- ── flash_sale_products: queried by is_active + time range ──
CREATE INDEX IF NOT EXISTS idx_flash_sale_active_time 
  ON public.flash_sale_products (start_time, end_time) WHERE is_active = true;

-- ── accounts: queried by product_id + status ──
CREATE INDEX IF NOT EXISTS idx_accounts_product_status 
  ON public.accounts (product_id, status);


-- ════════════════════════════════════════════════════════════════
-- 2. OPTIMIZE get_coin_details FUNCTION
-- Mean: 117ms, Max: 3,504ms — called 2,593 times
-- ════════════════════════════════════════════════════════════════

-- First, ensure supporting indexes exist for the function
CREATE INDEX IF NOT EXISTS idx_user_coins_user_id 
  ON public.user_coins (user_id);

CREATE INDEX IF NOT EXISTS idx_coin_transactions_user_type 
  ON public.coin_transactions (user_id, type, created_at DESC);


-- ════════════════════════════════════════════════════════════════
-- 3. REALTIME PERFORMANCE — Reduce subscription overhead
-- The top 2 queries (70% of total time) are realtime.list_changes
-- These cannot be fixed with indexes, but we can reduce load:
-- ════════════════════════════════════════════════════════════════

-- Recommendation (manual action needed in Supabase Dashboard):
-- 1. Go to Database → Replication
-- 2. Review which tables have Realtime enabled
-- 3. DISABLE Realtime for tables that don't need live updates:
--    - products (rarely changes, use cache instead)
--    - categories (rarely changes)
--    - settings / system_settings (rarely changes)
--    - newsletter_* tables
--    - webhook_logs
--    - nokos_catalog
--    - nokos_sync_log
--    - permissions, roles, role_permissions
--    - banners, promo_banners
-- 4. KEEP Realtime only for:
--    - orders (status updates)
--    - notifications (real-time alerts)
--    - nokos_orders (OTP updates)
--    - wallet_topups (approval status)

-- You can also reduce polling frequency in your app:
-- Instead of subscribing to all changes, use targeted filters:
-- e.g., .on('postgres_changes', { filter: 'user_id=eq.{userId}' })


-- ════════════════════════════════════════════════════════════════
-- 4. VACUUM & ANALYZE — Refresh statistics for query planner
-- ════════════════════════════════════════════════════════════════

ANALYZE public.notifications;
ANALYZE public.wallets;
ANALYZE public.products;
ANALYZE public.recently_viewed;
ANALYZE public.nokos_orders;
ANALYZE public.orders;
ANALYZE public.order_items;
ANALYZE public.delivered_accounts;
ANALYZE public.product_variants;
ANALYZE public.coin_transactions;
ANALYZE public.wallet_transactions;
ANALYZE public.wallet_topups;
ANALYZE public.user_coins;
ANALYZE public.commissions;
ANALYZE public.warranties;
ANALYZE public.accounts;


-- ════════════════════════════════════════════════════════════════
-- DONE — Expected Improvements:
-- ════════════════════════════════════════════════════════════════
-- 
-- | Query                          | Before    | Expected After |
-- |-------------------------------|-----------|----------------|
-- | notifications (user)          | 11.4ms    | < 2ms          |
-- | products (active, by name)    | 8-41ms    | < 3ms          |
-- | recently_viewed (upsert)      | 177ms     | < 5ms          |
-- | nokos_orders (id + user)      | 7.3ms     | < 1ms          |
-- | wallets (user)                | 3.4ms     | < 1ms          |
-- | get_coin_details              | 117ms     | < 20ms         |
-- 
-- For Realtime queries (70% of load):
-- → Disable Realtime on unused tables via Dashboard
-- → Use targeted channel filters in frontend code
--
-- After running:
-- 1. Wait 5-10 minutes for query planner to use new indexes
-- 2. Check Dashboard → Database → Query Performance
-- 3. Run pg_stat_reset() if you want fresh stats (optional)
