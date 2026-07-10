-- ============================================================
-- MIGRATION: Fix Realtime Performance (Root Cause of 177 Slow Queries)
-- Date: 2026-05-12
-- 
-- ROOT CAUSE: Supabase Realtime subscriptions are consuming 70%+ of 
-- database query time. The realtime.list_changes() function is called
-- 574K+ times with mean 10ms each = 5,784 seconds total.
--
-- This is NOT an index problem. This is a Realtime configuration problem.
-- ============================================================


-- ════════════════════════════════════════════════════════════════
-- STEP 1: Check which tables have Realtime enabled
-- Run this SELECT first to see current state:
-- ════════════════════════════════════════════════════════════════

-- Run this to see all tables in the realtime publication:
SELECT schemaname, tablename 
FROM pg_publication_tables 
WHERE pubname = 'supabase_realtime';


-- ════════════════════════════════════════════════════════════════
-- STEP 2: REMOVE tables from Realtime that DON'T need live updates
-- This is the #1 fix for your slow query problem.
-- NOTE: ALTER PUBLICATION doesn't support IF EXISTS, so we use
-- a DO block that catches errors for tables not in the publication.
-- ════════════════════════════════════════════════════════════════

DO $$
DECLARE
  _tbl text;
BEGIN
  FOREACH _tbl IN ARRAY ARRAY[
    'public.products',
    'public.product_variants',
    'public.categories',
    'public.settings',
    'public.system_settings',
    'public.banners',
    'public.promo_banners',
    'public.vouchers',
    'public.voucher_usage',
    'public.permissions',
    'public.roles',
    'public.role_permissions',
    'public.user_roles',
    'public.newsletter_subscribers',
    'public.newsletter_campaigns',
    'public.newsletter_logs',
    'public.webhook_logs',
    'public.nokos_catalog',
    'public.nokos_sync_log',
    'public.accounts',
    'public.profiles',
    'public.recently_viewed',
    'public.product_reviews',
    'public.review_votes',
    'public.push_subscriptions',
    'public.notification_preferences',
    'public.flash_sale_products',
    'public.affiliate_earnings',
    'public.referrals',
    'public.commissions',
    'public.withdrawals',
    'public.warranties',
    'public.guest_access_tokens',
    'public.delivered_accounts',
    'public.transactions',
    'public.coin_transactions',
    'public.user_coins',
    'public.order_items'
  ]
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime DROP TABLE %s', _tbl);
    EXCEPTION WHEN undefined_object THEN
      -- Table not in publication, skip
      NULL;
    END;
  END LOOP;
END
$$;


-- ════════════════════════════════════════════════════════════════
-- STEP 3: KEEP only tables that genuinely need Realtime
-- Only these 4 tables should have Realtime enabled:
-- ════════════════════════════════════════════════════════════════

-- Ensure these stay in the publication (add if not present):
DO $$
DECLARE
  _tbl text;
BEGIN
  FOREACH _tbl IN ARRAY ARRAY[
    'public.orders',
    'public.notifications',
    'public.nokos_orders',
    'public.wallet_topups',
    'public.wallets',
    'public.wallet_transactions'
  ]
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %s', _tbl);
    EXCEPTION WHEN duplicate_object THEN
      -- Table already in publication, skip
      NULL;
    END;
  END LOOP;
END
$$;


-- ════════════════════════════════════════════════════════════════
-- STEP 4: Clean up stale realtime subscriptions
-- This removes orphaned subscriptions that keep polling
-- ════════════════════════════════════════════════════════════════

DELETE FROM realtime.subscription 
WHERE entity NOT IN (
  SELECT format('%I.%I', schemaname, tablename)::regclass 
  FROM pg_publication_tables 
  WHERE pubname = 'supabase_realtime'
);


-- ════════════════════════════════════════════════════════════════
-- STEP 5: Reset pg_stat_statements to get fresh metrics
-- After running this, wait 1-2 hours then check again
-- ════════════════════════════════════════════════════════════════

SELECT pg_stat_statements_reset();


-- ════════════════════════════════════════════════════════════════
-- EXPECTED RESULTS:
-- ════════════════════════════════════════════════════════════════
-- 
-- Before: 177 slow queries, realtime.list_changes = 70% of total time
-- After:  realtime.list_changes calls should drop by 80-90%
--
-- The "slow queries" count in Supabase Dashboard is cumulative.
-- After pg_stat_statements_reset(), it starts fresh.
-- Wait 1-2 hours and the number should be dramatically lower.
--
-- If you still see high realtime.list_changes calls after this,
-- check your frontend code for unnecessary .subscribe() calls:
--
--   BAD:  supabase.channel('*').on('postgres_changes', { table: '*' })
--   GOOD: supabase.channel('orders').on('postgres_changes', { 
--           table: 'orders', filter: 'user_id=eq.xxx' 
--         })
--
-- ════════════════════════════════════════════════════════════════
