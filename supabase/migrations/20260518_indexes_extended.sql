-- ============================================================================
-- MIGRATION: Extended performance indexes (audit follow-up)
-- Date: 2026-05-18
--
-- Builds on 20260518_fix_disk_io_exhaustion.sql by covering the remaining hot
-- tables (profiles, wallet_transactions, wallet_topups, carts, nokos_orders,
-- vouchers, support_tickets, notifications, product_reviews, flash_sale_*,
-- bundle_deals, recently_viewed, affiliate_earnings, commissions, withdrawals,
-- crypto_payments, webhook_logs).
--
-- All statements are idempotent (CREATE INDEX IF NOT EXISTS / DO blocks
-- guarded by information_schema lookups). Safe to re-run.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Helper: only create the index if the underlying table actually exists,
-- so the migration doesn't fail on environments where some optional tables
-- haven't been provisioned yet.
DO $do$
DECLARE
  -- list of (table, index_name, ddl) tuples
  pairs CONSTANT text[][] := ARRAY[
    -- ── profiles ───────────────────────────────────────────────────────────
    ARRAY['profiles', 'idx_profiles_email_trgm',
      'CREATE INDEX IF NOT EXISTS idx_profiles_email_trgm ON public.profiles USING gin (lower(email) gin_trgm_ops)'],
    ARRAY['profiles', 'idx_profiles_role',
      'CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role) WHERE role IS NOT NULL'],
    ARRAY['profiles', 'idx_profiles_admin',
      $sql$CREATE INDEX IF NOT EXISTS idx_profiles_admin ON public.profiles(id) WHERE role IN ('admin', 'superadmin')$sql$],

    -- ── orders extended ────────────────────────────────────────────────────
    ARRAY['orders', 'idx_orders_pending_expiry',
      $sql$CREATE INDEX IF NOT EXISTS idx_orders_pending_expiry ON public.orders(expires_at) WHERE status = 'pending'$sql$],
    ARRAY['orders', 'idx_orders_user_invoice',
      'CREATE INDEX IF NOT EXISTS idx_orders_user_invoice ON public.orders(user_id, invoice_code) WHERE user_id IS NOT NULL'],
    ARRAY['orders', 'idx_orders_customer_email',
      'CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON public.orders(customer_email) WHERE customer_email IS NOT NULL'],

    -- ── wallets ────────────────────────────────────────────────────────────
    ARRAY['wallet_transactions', 'idx_wallet_transactions_user_created',
      'CREATE INDEX IF NOT EXISTS idx_wallet_transactions_user_created ON public.wallet_transactions(user_id, created_at DESC)'],
    ARRAY['wallet_topups', 'idx_wallet_topups_user_created',
      'CREATE INDEX IF NOT EXISTS idx_wallet_topups_user_created ON public.wallet_topups(user_id, created_at DESC)'],
    ARRAY['wallet_topups', 'idx_wallet_topups_invoice_code',
      'CREATE INDEX IF NOT EXISTS idx_wallet_topups_invoice_code ON public.wallet_topups(invoice_code)'],

    -- ── carts ──────────────────────────────────────────────────────────────
    ARRAY['carts', 'idx_carts_user_active',
      $sql$CREATE INDEX IF NOT EXISTS idx_carts_user_active ON public.carts(user_id) WHERE status = 'active'$sql$],

    -- ── nokos_orders ───────────────────────────────────────────────────────
    ARRAY['nokos_orders', 'idx_nokos_orders_user_created',
      'CREATE INDEX IF NOT EXISTS idx_nokos_orders_user_created ON public.nokos_orders(user_id, created_at DESC) WHERE user_id IS NOT NULL'],
    ARRAY['nokos_orders', 'idx_nokos_orders_status',
      'CREATE INDEX IF NOT EXISTS idx_nokos_orders_status ON public.nokos_orders(status)'],
    ARRAY['nokos_orders', 'idx_nokos_orders_pending_expiry',
      $sql$CREATE INDEX IF NOT EXISTS idx_nokos_orders_pending_expiry ON public.nokos_orders(expires_at) WHERE status IN ('pending','waiting')$sql$],

    -- ── vouchers ───────────────────────────────────────────────────────────
    ARRAY['vouchers', 'idx_vouchers_code',
      'CREATE INDEX IF NOT EXISTS idx_vouchers_code ON public.vouchers(code)'],
    ARRAY['vouchers', 'idx_vouchers_affiliate_user_id',
      'CREATE INDEX IF NOT EXISTS idx_vouchers_affiliate_user_id ON public.vouchers(affiliate_user_id) WHERE affiliate_user_id IS NOT NULL'],

    -- ── support_tickets / ticket_messages ──────────────────────────────────
    ARRAY['support_tickets', 'idx_support_tickets_user_status',
      'CREATE INDEX IF NOT EXISTS idx_support_tickets_user_status ON public.support_tickets(user_id, status, created_at DESC)'],
    ARRAY['ticket_messages', 'idx_ticket_messages_ticket_created',
      'CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket_created ON public.ticket_messages(ticket_id, created_at)'],

    -- ── notifications ──────────────────────────────────────────────────────
    ARRAY['notifications', 'idx_notifications_user_unread',
      'CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC)'],

    -- ── product_reviews ────────────────────────────────────────────────────
    ARRAY['product_reviews', 'idx_product_reviews_product',
      $sql$CREATE INDEX IF NOT EXISTS idx_product_reviews_product ON public.product_reviews(product_id, created_at DESC) WHERE status = 'approved'$sql$],
    ARRAY['product_reviews', 'idx_product_reviews_user_product',
      'CREATE INDEX IF NOT EXISTS idx_product_reviews_user_product ON public.product_reviews(user_id, product_id)'],

    -- ── flash_sale / bundle_deals ──────────────────────────────────────────
    ARRAY['flash_sale_products', 'idx_flash_sale_products_active',
      'CREATE INDEX IF NOT EXISTS idx_flash_sale_products_active ON public.flash_sale_products(end_time, is_active) WHERE is_active = true'],
    ARRAY['bundle_deals', 'idx_bundle_deals_active_priority',
      'CREATE INDEX IF NOT EXISTS idx_bundle_deals_active_priority ON public.bundle_deals(is_active, priority DESC) WHERE is_active = true'],

    -- ── recently_viewed ────────────────────────────────────────────────────
    ARRAY['recently_viewed', 'idx_recently_viewed_user_viewed',
      'CREATE INDEX IF NOT EXISTS idx_recently_viewed_user_viewed ON public.recently_viewed(user_id, viewed_at DESC)'],

    -- ── affiliate / commissions / withdrawals ──────────────────────────────
    ARRAY['affiliate_earnings', 'idx_affiliate_earnings_referrer_status',
      'CREATE INDEX IF NOT EXISTS idx_affiliate_earnings_referrer_status ON public.affiliate_earnings(referrer_id, status, created_at DESC)'],
    ARRAY['affiliate_earnings', 'idx_affiliate_earnings_order',
      'CREATE INDEX IF NOT EXISTS idx_affiliate_earnings_order ON public.affiliate_earnings(order_id) WHERE order_id IS NOT NULL'],
    ARRAY['commissions', 'idx_commissions_voucher_status',
      'CREATE INDEX IF NOT EXISTS idx_commissions_voucher_status ON public.commissions(voucher_code, status, created_at DESC)'],
    ARRAY['withdrawals', 'idx_withdrawals_user_status_created',
      'CREATE INDEX IF NOT EXISTS idx_withdrawals_user_status_created ON public.withdrawals(user_id, status, created_at DESC)'],

    -- ── crypto_payments ────────────────────────────────────────────────────
    ARRAY['crypto_payments', 'idx_crypto_payments_user_status_created',
      'CREATE INDEX IF NOT EXISTS idx_crypto_payments_user_status_created ON public.crypto_payments(user_id, status, created_at DESC) WHERE user_id IS NOT NULL'],

    -- ── webhook_logs ───────────────────────────────────────────────────────
    ARRAY['webhook_logs', 'idx_webhook_logs_created',
      'CREATE INDEX IF NOT EXISTS idx_webhook_logs_created ON public.webhook_logs(created_at DESC)']
  ];
  rec text[];
BEGIN
  FOREACH rec SLICE 1 IN ARRAY pairs LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = rec[1]
    ) THEN
      EXECUTE rec[3];
    ELSE
      RAISE NOTICE 'Skipping index % — table public.% does not exist', rec[2], rec[1];
    END IF;
  END LOOP;
END
$do$;

-- Update planner statistics on the affected tables.
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'profiles','orders','wallet_transactions','wallet_topups','carts',
    'nokos_orders','vouchers','support_tickets','ticket_messages',
    'notifications','product_reviews','flash_sale_products','bundle_deals',
    'recently_viewed','affiliate_earnings','commissions','withdrawals',
    'crypto_payments','webhook_logs'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = t
    ) THEN
      EXECUTE format('ANALYZE public.%I', t);
    END IF;
  END LOOP;
END $$;

SELECT 'Extended indexes installed' AS result;
