-- ============================================================================
-- MIGRATION: Explicit GRANT for all tables (Supabase May 30 2026 requirement)
-- Date: 2026-05-14
-- Reason: Starting May 30, new Supabase projects won't auto-expose tables
--         via Data API without explicit GRANT. This ensures all tables work.
-- Ref: https://supabase.com/docs/guides/database/postgres/row-level-security
-- ============================================================================

-- ============================================================================
-- CORE TABLES
-- ============================================================================

-- profiles (public read for display, authenticated for own data)
GRANT SELECT ON public.profiles TO anon;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO service_role;

-- products (public read)
GRANT SELECT ON public.products TO anon;
GRANT SELECT ON public.products TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO service_role;

-- product_variants (public read)
GRANT SELECT ON public.product_variants TO anon;
GRANT SELECT ON public.product_variants TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_variants TO service_role;

-- orders (authenticated users only)
GRANT SELECT, INSERT, UPDATE ON public.orders TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.orders TO service_role;

-- ============================================================================
-- WALLET & FINANCE
-- ============================================================================

-- wallets
GRANT SELECT, UPDATE ON public.wallets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wallets TO service_role;

-- wallet_transactions
GRANT SELECT, INSERT ON public.wallet_transactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wallet_transactions TO service_role;

-- wallet_topups
GRANT SELECT, INSERT ON public.wallet_topups TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wallet_topups TO service_role;

-- user_coins
GRANT SELECT ON public.user_coins TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_coins TO service_role;

-- coin_transactions
GRANT SELECT, INSERT ON public.coin_transactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coin_transactions TO service_role;

-- ============================================================================
-- NOKOS (Virtual Numbers)
-- ============================================================================

-- nokos_orders
GRANT SELECT, INSERT, UPDATE ON public.nokos_orders TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nokos_orders TO service_role;

-- nokos_catalog (public read)
GRANT SELECT ON public.nokos_catalog TO anon;
GRANT SELECT ON public.nokos_catalog TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nokos_catalog TO service_role;

-- ============================================================================
-- NOTIFICATIONS & SYSTEM
-- ============================================================================

-- notifications
GRANT SELECT, INSERT, UPDATE ON public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO service_role;

-- system_settings (public read, admin write via service_role)
GRANT SELECT ON public.system_settings TO anon;
GRANT SELECT ON public.system_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.system_settings TO service_role;

-- error_logs
GRANT INSERT ON public.error_logs TO anon;
GRANT SELECT, INSERT ON public.error_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.error_logs TO service_role;

-- ============================================================================
-- AFFILIATE & REFERRALS
-- ============================================================================

-- referrals
GRANT SELECT, INSERT ON public.referrals TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.referrals TO service_role;

-- affiliate_earnings
GRANT SELECT ON public.affiliate_earnings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.affiliate_earnings TO service_role;

-- ============================================================================
-- CONTENT & MARKETING
-- ============================================================================

-- flash_sale_products (public read)
GRANT SELECT ON public.flash_sale_products TO anon;
GRANT SELECT ON public.flash_sale_products TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.flash_sale_products TO service_role;

-- articles (public read)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'articles') THEN
    EXECUTE 'GRANT SELECT ON public.articles TO anon';
    EXECUTE 'GRANT SELECT ON public.articles TO authenticated';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.articles TO service_role';
  END IF;
END $$;

-- product_reviews (public read, authenticated write)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'product_reviews') THEN
    EXECUTE 'GRANT SELECT ON public.product_reviews TO anon';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE ON public.product_reviews TO authenticated';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_reviews TO service_role';
  END IF;
END $$;

-- promo_banners (public read)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'promo_banners') THEN
    EXECUTE 'GRANT SELECT ON public.promo_banners TO anon';
    EXECUTE 'GRANT SELECT ON public.promo_banners TO authenticated';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.promo_banners TO service_role';
  END IF;
END $$;

-- newsletter_subscribers
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'newsletter_subscribers') THEN
    EXECUTE 'GRANT INSERT ON public.newsletter_subscribers TO anon';
    EXECUTE 'GRANT SELECT, INSERT ON public.newsletter_subscribers TO authenticated';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.newsletter_subscribers TO service_role';
  END IF;
END $$;

-- ============================================================================
-- GUEST ACCESS
-- ============================================================================

-- guest_access_tokens
GRANT SELECT ON public.guest_access_tokens TO anon;
GRANT SELECT, INSERT ON public.guest_access_tokens TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.guest_access_tokens TO service_role;

-- ============================================================================
-- NEW FEATURES (May 2026)
-- ============================================================================

-- daily_checkins
GRANT SELECT, INSERT ON public.daily_checkins TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_checkins TO service_role;

-- loyalty_tiers (public read)
GRANT SELECT ON public.loyalty_tiers TO anon;
GRANT SELECT ON public.loyalty_tiers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.loyalty_tiers TO service_role;

-- bundle_deals (public read active, admin full)
GRANT SELECT ON public.bundle_deals TO anon;
GRANT SELECT ON public.bundle_deals TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bundle_deals TO service_role;

-- gift_cards
GRANT SELECT, INSERT ON public.gift_cards TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gift_cards TO service_role;

-- achievements (public read)
GRANT SELECT ON public.achievements TO anon;
GRANT SELECT ON public.achievements TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.achievements TO service_role;

-- user_achievements
GRANT SELECT, INSERT ON public.user_achievements TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_achievements TO service_role;

-- ppob_transactions
GRANT SELECT, INSERT, UPDATE ON public.ppob_transactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ppob_transactions TO service_role;

-- crypto_payments
GRANT SELECT, INSERT, UPDATE ON public.crypto_payments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crypto_payments TO service_role;

-- crypto_exchange_rates (public read)
GRANT SELECT ON public.crypto_exchange_rates TO anon;
GRANT SELECT ON public.crypto_exchange_rates TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crypto_exchange_rates TO service_role;

-- support_tickets
GRANT SELECT, INSERT, UPDATE ON public.support_tickets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.support_tickets TO service_role;

-- ticket_messages
GRANT SELECT, INSERT ON public.ticket_messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ticket_messages TO service_role;

-- crm_interactions (admin only via service_role)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_interactions TO service_role;

-- fraud_alerts (admin only via service_role)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fraud_alerts TO service_role;

-- ============================================================================
-- ADMIN & AUDIT TABLES (service_role only)
-- ============================================================================

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'admin_logs') THEN
    EXECUTE 'GRANT SELECT, INSERT ON public.admin_logs TO service_role';
  END IF;
END $$;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'coin_admin_logs') THEN
    EXECUTE 'GRANT SELECT, INSERT ON public.coin_admin_logs TO service_role';
  END IF;
END $$;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_tracking') THEN
    EXECUTE 'GRANT SELECT, INSERT ON public.user_tracking TO service_role';
  END IF;
END $$;

-- ============================================================================
-- SEQUENCES (needed for serial/auto-increment columns)
-- ============================================================================
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO anon;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- ============================================================================
-- DEFAULT PRIVILEGES (for future tables created by this migration user)
-- ============================================================================
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT ON TABLES TO anon;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE ON SEQUENCES TO anon;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE ON SEQUENCES TO authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON SEQUENCES TO service_role;
