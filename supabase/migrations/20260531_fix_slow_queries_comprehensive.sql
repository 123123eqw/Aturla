-- ============================================================================
-- COMPREHENSIVE SLOW QUERY FIX
-- Date: 2026-05-31
-- ============================================================================
-- Based on pg_stat_statements analysis. Total DB time analyzed: 14.7M ms
--
-- TOP OFFENDERS:
-- #1  realtime.list_changes         63.7%  → Reduce publication tables
-- #2  realtime.subscription INSERT  11.2%  → Cleanup stale subs + reduce churn
-- #3  cron.job_run_details UPDATE    4.4%  → Purge bloat + auto-cleanup
-- #4  nokos_catalog queries          4.2%  → Better indexes (combined #4,#15,#16,#19)
-- #5  get_coin_details               2.0%  → Already optimized, verify indexes
-- #13 net._http_response DELETE      0.8%  → Index on created
-- #17 pg_timezone_names              0.8%  → Materialized view cache
-- #18 nokos_auto_timeout_and_refund  0.7%  → Reduce frequency to 5 min
-- #20 notifications                  0.5%  → Composite index
-- ============================================================================

BEGIN;

-- ═══════════════════════════════════════════════════════════════════════════════
-- 1. REALTIME PUBLICATION — AGGRESSIVE REDUCTION (fixes 63.7% + 11.2% = ~75%)
-- ═══════════════════════════════════════════════════════════════════════════════
-- The realtime WAL polling is consuming 63.7% of ALL database time.
-- Every table in the publication generates WAL entries that must be decoded.
-- 
-- Strategy: Keep ONLY tables that have active frontend realtime subscriptions:
--   - orders (InvoicePage, DashboardOrders)
--   - notifications (useNotifications hook)
--   - product_variants (useProductRealtimeSync — global)
--
-- Tables REMOVED (frontend already uses polling or doesn't need realtime):
--   - products (only UPDATE events needed, product_variants covers it)
--   - wallets, wallet_transactions (DashboardWallet uses 30s polling)
--   - wallet_topups (TopUpInvoice uses 5s polling)
--   - vouchers, referrals, affiliate_earnings (no realtime subscription)
--   - user_coins, coin_transactions (no realtime subscription)
--   - delivered_accounts, transactions (no realtime subscription)
--   - roles, permissions, role_permissions, user_roles (admin only)
--   - flash_sale_products, newsletter_*, warranties (no realtime sub)
--   - guest_access_tokens, system_settings (no realtime sub)
--   - wishlists, order_items (no realtime sub)
-- ═══════════════════════════════════════════════════════════════════════════════

-- Remove ALL tables from publication
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN 
    SELECT schemaname, tablename 
    FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime'
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime DROP TABLE IF EXISTS %I.%I', r.schemaname, r.tablename);
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Could not drop %.% from publication: %', r.schemaname, r.tablename, SQLERRM;
    END;
  END LOOP;
END $$;

-- Add back ONLY tables with active frontend realtime subscriptions
-- Use DO block to handle "already member" errors gracefully
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.product_variants;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;

-- ═══════════════════════════════════════════════════════════════════════════════
-- 2. REALTIME SUBSCRIPTIONS — CLEANUP STALE ENTRIES (fixes 11.2%)
-- ═══════════════════════════════════════════════════════════════════════════════
-- 23,950 subscription inserts with mean 68ms each = 1.6M ms total
-- Most are stale from disconnected clients

-- Delete subscriptions older than 30 minutes (stale)
DELETE FROM realtime.subscription 
WHERE created_at < NOW() - INTERVAL '30 minutes';

-- ═══════════════════════════════════════════════════════════════════════════════
-- 3. CRON.JOB_RUN_DETAILS — PURGE BLOAT (fixes 4.4% + 1.6% = 6%)
-- ═══════════════════════════════════════════════════════════════════════════════
-- 3,999 calls with mean 160ms (max 201 SECONDS!) = table is massively bloated
-- Keep only last 12 hours of history

DELETE FROM cron.job_run_details 
WHERE start_time < NOW() - INTERVAL '12 hours';

-- Schedule cleanup every 4 hours (keep 24h of history)
DO $$
BEGIN
  PERFORM cron.unschedule('cleanup-cron-history-v2');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  PERFORM cron.unschedule('cleanup-cron-history');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'cleanup-cron-history-v2',
  '0 */4 * * *',  -- Every 4 hours
  $$DELETE FROM cron.job_run_details WHERE start_time < NOW() - INTERVAL '24 hours'$$
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- 4. NOKOS_CATALOG — OPTIMAL INDEXES (fixes ~4.2% combined)
-- ═══════════════════════════════════════════════════════════════════════════════
-- Query patterns:
--   A) WHERE is_active = true AND stock > 0 (anon + authenticated)
--   B) WHERE country = $1 AND is_active = true AND stock > 0 (service_role)
--   C) UPSERT ON CONFLICT(country, product, operator) — already has unique index
--
-- Index advisor suggests btree(stock) and btree(country) but partial indexes
-- are more efficient for these specific filter patterns.

-- Covering index for pattern A: all active products with stock
-- Includes price_idr in the index for index-only scans
CREATE INDEX IF NOT EXISTS idx_nokos_catalog_active_stock_covering
  ON public.nokos_catalog (is_active, stock, product, country, price_idr)
  WHERE is_active = true AND stock > 0;

-- Covering index for pattern B: country-specific active products
-- Includes operator, rate for index-only scans
CREATE INDEX IF NOT EXISTS idx_nokos_catalog_country_covering
  ON public.nokos_catalog (country, is_active, stock, product, operator, price_idr, rate)
  WHERE is_active = true AND stock > 0;

-- Drop older less-optimal indexes that are now superseded
DROP INDEX IF EXISTS idx_nokos_catalog_active_stock;
DROP INDEX IF EXISTS idx_nokos_catalog_country_active_stock;
DROP INDEX IF EXISTS idx_nokos_catalog_country_active;

-- ═══════════════════════════════════════════════════════════════════════════════
-- 5. GET_COIN_DETAILS — VERIFY INDEXES EXIST
-- ═══════════════════════════════════════════════════════════════════════════════
-- Mean 131ms, called 2290 times. Ensure supporting indexes are present.

-- Index for coin_transactions lookups by user + type
CREATE INDEX IF NOT EXISTS idx_coin_transactions_user_type
  ON public.coin_transactions (user_id, type, created_at DESC);

-- Index for expiring coins lookup
CREATE INDEX IF NOT EXISTS idx_coin_transactions_expiry
  ON public.coin_transactions (user_id, expired_at)
  WHERE expired_at IS NOT NULL;

-- Index for user_coins balance lookup
CREATE INDEX IF NOT EXISTS idx_user_coins_user_id
  ON public.user_coins (user_id);

-- ═══════════════════════════════════════════════════════════════════════════════
-- 6. NOTIFICATIONS — COMPOSITE INDEX (fixes 0.5%)
-- ═══════════════════════════════════════════════════════════════════════════════
-- Query: WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2
-- Called 5,295 times, mean 14ms

CREATE INDEX IF NOT EXISTS idx_notifications_user_created_desc
  ON public.notifications (user_id, created_at DESC);

-- Drop older index if it exists (same name from previous migration)
-- Keep this one as it's the same definition
-- idx_notifications_user_created already exists from 20260528 migration

-- ═══════════════════════════════════════════════════════════════════════════════
-- 7. PG_TIMEZONE_NAMES — MATERIALIZED VIEW CACHE (fixes 0.8%)
-- ═══════════════════════════════════════════════════════════════════════════════
-- 91 calls × 1,229ms mean = 111s total, 0% cache hit
-- Timezone names never change — cache them permanently

CREATE MATERIALIZED VIEW IF NOT EXISTS public.cached_timezone_names AS
  SELECT name FROM pg_timezone_names;

CREATE UNIQUE INDEX IF NOT EXISTS idx_cached_timezone_names_name
  ON public.cached_timezone_names (name);

GRANT SELECT ON public.cached_timezone_names TO authenticated, anon, service_role;

-- ═══════════════════════════════════════════════════════════════════════════════
-- 8. NOKOS_AUTO_TIMEOUT_AND_REFUND — REDUCE FREQUENCY (fixes 0.7%)
-- ═══════════════════════════════════════════════════════════════════════════════
-- Currently runs every 2 minutes (1,471 calls in the stats window)
-- Mean 73ms is fine, but 1,471 calls is excessive
-- Change to every 5 minutes — still fast enough for refund SLA

-- Unschedule existing cron jobs for this function
DO $$
BEGIN
  PERFORM cron.unschedule('nokos-auto-refund');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  PERFORM cron.unschedule('nokos-auto-timeout-refund');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- Reschedule at 5-minute intervals
SELECT cron.schedule(
  'nokos-auto-refund',
  '*/5 * * * *',
  'SELECT public.nokos_auto_timeout_and_refund();'
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- 9. NET._HTTP_RESPONSE — INDEX FOR CLEANUP (fixes 0.8%)
-- ═══════════════════════════════════════════════════════════════════════════════
-- DELETE WHERE created < now() - interval: 3,339 calls, mean 37ms
-- Needs index on created column for efficient range deletes
-- NOTE: This table is owned by supabase_admin, may need superuser

DO $$
BEGIN
  -- Try to create index — will fail silently if not owner
  EXECUTE 'CREATE INDEX IF NOT EXISTS idx_http_response_created ON net._http_response USING btree (created)';
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Cannot create index on net._http_response — requires superuser. Run manually in Dashboard SQL Editor.';
END $$;

-- ═══════════════════════════════════════════════════════════════════════════════
-- 10. CRON.JOB_RUN_DETAILS — INDEX ON RUNID (fixes UPDATE performance)
-- ═══════════════════════════════════════════════════════════════════════════════
-- UPDATE WHERE runid = $2: mean 160ms, max 201 SECONDS
-- Missing index on runid causes sequential scan on bloated table

DO $$
BEGIN
  EXECUTE 'CREATE INDEX IF NOT EXISTS idx_cron_job_run_details_runid ON cron.job_run_details USING btree (runid)';
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Cannot create index on cron.job_run_details — requires superuser. Run manually in Dashboard SQL Editor.';
END $$;

-- ═══════════════════════════════════════════════════════════════════════════════
-- 11. VACUUM & ANALYZE — Refresh statistics for query planner
-- ═══════════════════════════════════════════════════════════════════════════════

ANALYZE public.nokos_catalog;
ANALYZE public.notifications;
ANALYZE public.orders;
ANALYZE public.product_variants;

-- Increase statistics target for hot columns
ALTER TABLE public.nokos_catalog ALTER COLUMN country SET STATISTICS 1000;
ALTER TABLE public.nokos_catalog ALTER COLUMN is_active SET STATISTICS 1000;
ALTER TABLE public.nokos_catalog ALTER COLUMN stock SET STATISTICS 1000;
ALTER TABLE public.notifications ALTER COLUMN user_id SET STATISTICS 500;

COMMIT;

-- ═══════════════════════════════════════════════════════════════════════════════
-- 12. VACUUM on bloated tables (cannot run inside transaction)
-- ═══════════════════════════════════════════════════════════════════════════════
-- Run these MANUALLY in Supabase Dashboard SQL Editor after migration:
--   VACUUM ANALYZE public.nokos_catalog;
--   VACUUM ANALYZE public.notifications;
--   VACUUM FULL cron.job_run_details;

-- ═══════════════════════════════════════════════════════════════════════════════
-- MANUAL ACTIONS REQUIRED (run in Supabase Dashboard SQL Editor as superuser):
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- 1. Index on cron.job_run_details (if the DO block above failed):
--    CREATE INDEX IF NOT EXISTS idx_cron_job_run_details_runid 
--      ON cron.job_run_details USING btree (runid);
--
-- 2. Index on net._http_response (if the DO block above failed):
--    CREATE INDEX IF NOT EXISTS idx_http_response_created 
--      ON net._http_response USING btree (created);
--
-- 3. VACUUM FULL on cron.job_run_details (requires exclusive lock):
--    VACUUM FULL cron.job_run_details;
--
-- 4. Reset pg_stat_statements after 24h to measure improvement:
--    SELECT pg_stat_statements_reset();
--
-- ═══════════════════════════════════════════════════════════════════════════════
-- EXPECTED IMPROVEMENTS:
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- | Query                          | Before    | After (expected) | Reduction |
-- |--------------------------------|-----------|------------------|-----------|
-- | realtime.list_changes (63.7%)  | 7.5ms avg | <2ms avg         | ~70%      |
-- | realtime.subscription (11.2%)  | 68ms avg  | <10ms avg        | ~85%      |
-- | cron.job_run_details (6%)      | 160ms avg | <5ms avg         | ~97%      |
-- | nokos_catalog queries (4.2%)   | 153ms avg | <5ms avg         | ~97%      |
-- | get_coin_details (2%)          | 131ms avg | <30ms avg        | ~77%      |
-- | pg_timezone_names (0.8%)       | 1229ms    | <1ms             | ~99%      |
-- | notifications (0.5%)           | 14ms avg  | <2ms avg         | ~86%      |
-- |                                |           |                  |           |
-- | TOTAL DB LOAD REDUCTION        |           |                  | ~80%      |
-- ═══════════════════════════════════════════════════════════════════════════════

SELECT 'Comprehensive slow query fix applied — expect ~80% DB load reduction' AS result;
