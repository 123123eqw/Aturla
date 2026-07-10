-- ============================================================================
-- MIGRATION: Fix Resource Exhaustion (IO, Database Req, Auth, Realtime)
-- Date: 2026-05-20
-- 
-- Problem: Excessive Supabase resource usage despite single user
-- Root causes:
--   1. Realtime: 502K calls from list_changes (too many tables in publication)
--   2. Cron: nokos_cron_sync_via_edge running too frequently (1056 calls)
--   3. cron.job_run_details accumulating without cleanup
--   4. nokos_catalog upsert 1810 calls (sync too frequent)
--   5. get_coin_details called 1065 times (no caching)
-- ============================================================================

-- ============================================================================
-- STEP 1: DRASTICALLY REDUCE REALTIME TABLES
-- Only keep tables that TRULY need real-time updates for user experience:
-- - wallets (balance changes)
-- - notifications (new notifications)
-- - orders (order status changes)
-- Everything else can use polling or manual refresh.
-- ============================================================================

DO $$
DECLARE
  _tbl text;
  _tables_to_remove text[] := ARRAY[
    'transactions',
    'vouchers',
    'accounts',
    'roles',
    'permissions',
    'role_permissions',
    'user_roles',
    'user_coins',
    'coin_transactions',
    'flash_sale_products',
    'newsletter_subscribers',
    'newsletter_campaigns',
    'warranties',
    'delivered_accounts',
    'affiliate_earnings',
    'referrals',
    'order_items',
    'guest_access_tokens',
    'system_settings',
    'nokos_catalog',
    'nokos_orders'
  ];
BEGIN
  FOREACH _tbl IN ARRAY _tables_to_remove
  LOOP
    BEGIN
      IF EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' 
        AND schemaname = 'public' 
        AND tablename = _tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime DROP TABLE public.%I', _tbl);
        RAISE NOTICE 'Removed % from supabase_realtime', _tbl;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Could not remove %: %', _tbl, SQLERRM;
    END;
  END LOOP;
END $$;

-- ============================================================================
-- STEP 2: FIX CRON JOBS - Reduce frequency drastically
-- ============================================================================

-- Unschedule ALL nokos-related cron jobs (they may have multiple names)
DO $$
DECLARE
  _job RECORD;
BEGIN
  FOR _job IN 
    SELECT jobname FROM cron.job 
    WHERE command LIKE '%nokos%' OR jobname LIKE '%nokos%' OR jobname LIKE '%sync%catalog%'
  LOOP
    PERFORM cron.unschedule(_job.jobname);
    RAISE NOTICE 'Unscheduled: %', _job.jobname;
  END LOOP;
END $$;

-- Re-schedule nokos catalog sync: once every 12 hours (was every 1-2 hours)
-- Catalog data (prices/stock) doesn't change that often
SELECT cron.schedule(
  'nokos-catalog-sync',
  '0 */12 * * *',
  $$SELECT public.nokos_cron_sync_via_edge()$$
);

-- Schedule active order sync every 5 minutes
-- This ensures orders get their status updated and refunds processed
-- even when user is not on the page
DO $$
BEGIN
  -- Remove old schedule if exists
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'nokos-sync-active-orders') THEN
    PERFORM cron.unschedule('nokos-sync-active-orders');
  END IF;
END $$;

SELECT cron.schedule(
  'nokos-sync-active-orders',
  '*/5 * * * *',
  $$SELECT net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/nokos-cron-sync-active',
    headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'), 'Content-Type', 'application/json'),
    body := '{}'::jsonb
  )$$
);

-- ============================================================================
-- STEP 3: AUTO-CLEANUP cron.job_run_details (this table grows unbounded)
-- ============================================================================

-- Clean up existing old records
DELETE FROM cron.job_run_details WHERE end_time < NOW() - INTERVAL '6 hours';

-- Schedule auto-cleanup every hour
SELECT cron.unschedule('cleanup-cron-history') WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'cleanup-cron-history'
);

SELECT cron.schedule(
  'cleanup-cron-history',
  '30 * * * *',
  $$DELETE FROM cron.job_run_details WHERE end_time < NOW() - INTERVAL '6 hours'$$
);

-- ============================================================================
-- STEP 4: OPTIMIZE get_coin_details - Add index for faster lookups
-- ============================================================================

-- user_coins already has PK on user_id, no additional index needed
-- The function is called frequently but the table is small (1 row per user)
-- Main optimization is done on frontend side (caching in useCoin.ts)

-- ============================================================================
-- STEP 5: REDUCE WALLET QUERY OVERHEAD
-- wallet_transactions is queried 8,824 times — limit default fetch
-- ============================================================================

-- Index for wallet transactions (most common query pattern)
CREATE INDEX IF NOT EXISTS idx_wallet_tx_wallet_created
ON wallet_transactions(wallet_id, created_at DESC);

-- ============================================================================
-- STEP 6: COMPREHENSIVE INDEXES FOR ALL FREQUENT QUERIES
-- These indexes replace the need for Realtime by making queries instant (<1ms)
-- ============================================================================

-- ─── WALLETS ───────────────────────────────────────────────────────────────
-- Query: SELECT * FROM wallets WHERE user_id = $1 (9,886 calls)
CREATE INDEX IF NOT EXISTS idx_wallets_user_id 
ON wallets(user_id);

-- ─── WALLET TRANSACTIONS ───────────────────────────────────────────────────
-- Query: SELECT * FROM wallet_transactions WHERE user_id = $1 ORDER BY created_at DESC (8,824 calls)
CREATE INDEX IF NOT EXISTS idx_wallet_tx_user_created 
ON wallet_transactions(user_id, created_at DESC);

-- ─── NOTIFICATIONS ─────────────────────────────────────────────────────────
-- Query: SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC (1,116 calls)
CREATE INDEX IF NOT EXISTS idx_notifications_user_created 
ON notifications(user_id, created_at DESC);

-- Unread notifications (for badge count)
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread 
ON notifications(user_id, created_at DESC) 
WHERE is_read = false;

-- ─── NOKOS CATALOG ─────────────────────────────────────────────────────────
-- Query: SELECT country FROM nokos_catalog WHERE is_active = true AND stock > 0 (1,651 calls)
CREATE INDEX IF NOT EXISTS idx_nokos_catalog_active_country 
ON nokos_catalog(country) 
WHERE is_active = true AND stock > 0;

-- Query: SELECT product, operator, stock, price_idr FROM nokos_catalog WHERE country = $1 AND is_active AND stock > 0 (1,114 + 654 calls)
CREATE INDEX IF NOT EXISTS idx_nokos_catalog_country_products 
ON nokos_catalog(country, product, operator) 
INCLUDE (stock, price_idr, rate) 
WHERE is_active = true AND stock > 0;

-- Query: SELECT product, country, stock, price_idr FROM nokos_catalog WHERE is_active AND stock > 0 (307 calls)
CREATE INDEX IF NOT EXISTS idx_nokos_catalog_all_active 
ON nokos_catalog(product, country) 
INCLUDE (stock, price_idr) 
WHERE is_active = true AND stock > 0;

-- Exact lookup for order creation
CREATE INDEX IF NOT EXISTS idx_nokos_catalog_lookup 
ON nokos_catalog(country, product, operator) 
WHERE is_active = true;

-- ─── PRODUCTS ──────────────────────────────────────────────────────────────
-- Query: SELECT id, name, slug, category, logo FROM products WHERE is_active = true ORDER BY name (845 calls)
CREATE INDEX IF NOT EXISTS idx_products_active_name 
ON products(name) 
INCLUDE (id, slug, category, logo) 
WHERE is_active = true;

-- Query: SELECT ... FROM products WHERE is_active = true ORDER BY created_at DESC (153 + 144 calls)
CREATE INDEX IF NOT EXISTS idx_products_active_created 
ON products(created_at DESC) 
INCLUDE (id, slug, name, image, category) 
WHERE is_active = true;

-- Query: SELECT ... FROM products WHERE slug = $1 AND is_active = true (210 calls)
CREATE INDEX IF NOT EXISTS idx_products_slug_active 
ON products(slug) 
WHERE is_active = true;

-- ─── PRODUCT VARIANTS ──────────────────────────────────────────────────────
-- Query: SELECT ... FROM product_variants WHERE product_id = ANY($1) AND is_active = true (189 calls)
CREATE INDEX IF NOT EXISTS idx_product_variants_product_active 
ON product_variants(product_id) 
INCLUDE (id, name, price, original_price, stock, cashback_type, cashback_value) 
WHERE is_active = true;

-- ─── ORDERS ────────────────────────────────────────────────────────────────
-- Query: SELECT ... FROM orders WHERE (customer_email = $1 OR user_id = $2) ORDER BY created_at DESC (101 calls)
CREATE INDEX IF NOT EXISTS idx_orders_user_created 
ON orders(user_id, created_at DESC);

-- Query: SELECT ... FROM orders ORDER BY created_at DESC (admin, 99 calls)
CREATE INDEX IF NOT EXISTS idx_orders_created_desc 
ON orders(created_at DESC);

-- ─── NOKOS ORDERS ──────────────────────────────────────────────────────────
-- Query: SELECT * FROM nokos_orders WHERE user_id = $1 ORDER BY created_at DESC
CREATE INDEX IF NOT EXISTS idx_nokos_orders_user_created 
ON nokos_orders(user_id, created_at DESC);

-- Active orders that need sync (PENDING/RECEIVED)
CREATE INDEX IF NOT EXISTS idx_nokos_orders_active 
ON nokos_orders(user_id, status, created_at DESC) 
WHERE status IN ('PENDING', 'RECEIVED');

-- ─── PROFILES ──────────────────────────────────────────────────────────────
-- Query: SELECT * FROM profiles WHERE id = $1 (316 calls)
-- profiles.id is already PK, no extra index needed

-- ─── STORAGE (objects) ─────────────────────────────────────────────────────
-- Query: SELECT ... FROM objects WHERE name = $1 AND bucket_id = $2 (1,097 calls)
-- NOTE: Cannot create index on storage.objects — owned by supabase_storage_admin
-- This table already has internal indexes managed by Supabase

-- ============================================================================
-- STEP 7: VERIFY FINAL STATE
-- ============================================================================

-- Show remaining tables in realtime (should be minimal)
SELECT schemaname, tablename 
FROM pg_publication_tables 
WHERE pubname = 'supabase_realtime'
ORDER BY tablename;

-- Show cron jobs
SELECT jobname, schedule, command FROM cron.job ORDER BY jobname;

-- ============================================================================
-- EXPECTED RESULT:
-- Realtime: Only wallets, notifications, orders (3 tables max)
-- Cron: nokos-catalog-sync every 12h, cleanup-cron-history every 1h
-- This should reduce IO by 80-90%
-- ============================================================================
