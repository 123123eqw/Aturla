-- ============================================
-- SUPABASE DATA API GRANTS
-- Required after May 30, 2026 policy change
-- Ensures all tables are accessible via supabase-js/PostgREST
-- ============================================

-- ============================================
-- CORE TABLES
-- ============================================

-- profiles
GRANT SELECT ON public.profiles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO service_role;

-- products
GRANT SELECT ON public.products TO anon;
GRANT SELECT ON public.products TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO service_role;

-- product_variants
GRANT SELECT ON public.product_variants TO anon;
GRANT SELECT ON public.product_variants TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_variants TO service_role;

-- orders
GRANT SELECT ON public.orders TO anon;
GRANT SELECT, INSERT, UPDATE ON public.orders TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.orders TO service_role;

-- wallets
GRANT SELECT ON public.wallets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wallets TO service_role;

-- wallet_transactions
GRANT SELECT ON public.wallet_transactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wallet_transactions TO service_role;

-- wallet_topups
GRANT SELECT, INSERT ON public.wallet_topups TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wallet_topups TO service_role;

-- ============================================
-- COIN SYSTEM
-- ============================================

-- user_coins
GRANT SELECT ON public.user_coins TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_coins TO service_role;

-- coin_transactions
GRANT SELECT ON public.coin_transactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coin_transactions TO service_role;

-- ============================================
-- NOKOS (Virtual Numbers)
-- ============================================

-- nokos_orders
GRANT SELECT, INSERT, UPDATE ON public.nokos_orders TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nokos_orders TO service_role;

-- nokos_catalog
GRANT SELECT ON public.nokos_catalog TO anon;
GRANT SELECT ON public.nokos_catalog TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nokos_catalog TO service_role;

-- ============================================
-- NOTIFICATIONS & SYSTEM
-- ============================================

-- notifications
GRANT SELECT, UPDATE ON public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO service_role;

-- system_settings
GRANT SELECT ON public.system_settings TO anon;
GRANT SELECT ON public.system_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.system_settings TO service_role;

-- error_logs
GRANT INSERT ON public.error_logs TO anon;
GRANT INSERT ON public.error_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.error_logs TO service_role;

-- ============================================
-- FLASH SALE & PROMOTIONS
-- ============================================

-- flash_sale_products
GRANT SELECT ON public.flash_sale_products TO anon;
GRANT SELECT ON public.flash_sale_products TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.flash_sale_products TO service_role;

-- guest_access_tokens
GRANT SELECT ON public.guest_access_tokens TO anon;
GRANT SELECT, INSERT ON public.guest_access_tokens TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.guest_access_tokens TO service_role;

-- ============================================
-- AFFILIATE & REFERRALS
-- ============================================

-- referrals
GRANT SELECT ON public.referrals TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.referrals TO service_role;

-- affiliate_earnings
GRANT SELECT ON public.affiliate_earnings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.affiliate_earnings TO service_role;

-- ============================================
-- CONTENT & MARKETING
-- ============================================

-- articles (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'articles') THEN
    EXECUTE 'GRANT SELECT ON public.articles TO anon';
    EXECUTE 'GRANT SELECT ON public.articles TO authenticated';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.articles TO service_role';
  END IF;
END $$;

-- product_reviews (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'product_reviews') THEN
    EXECUTE 'GRANT SELECT ON public.product_reviews TO anon';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_reviews TO authenticated';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_reviews TO service_role';
  END IF;
END $$;

-- newsletters / newsletter_subscribers (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'newsletter_subscribers') THEN
    EXECUTE 'GRANT INSERT ON public.newsletter_subscribers TO anon';
    EXECUTE 'GRANT SELECT, INSERT ON public.newsletter_subscribers TO authenticated';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.newsletter_subscribers TO service_role';
  END IF;
END $$;

-- promo_banners (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'promo_banners') THEN
    EXECUTE 'GRANT SELECT ON public.promo_banners TO anon';
    EXECUTE 'GRANT SELECT ON public.promo_banners TO authenticated';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.promo_banners TO service_role';
  END IF;
END $$;

-- ============================================
-- NEW FEATURES (May 2026)
-- ============================================

-- daily_checkins
GRANT SELECT, INSERT ON public.daily_checkins TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_checkins TO service_role;

-- loyalty_tiers
GRANT SELECT ON public.loyalty_tiers TO anon;
GRANT SELECT ON public.loyalty_tiers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.loyalty_tiers TO service_role;

-- bundle_deals
GRANT SELECT ON public.bundle_deals TO anon;
GRANT SELECT ON public.bundle_deals TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bundle_deals TO service_role;

-- gift_cards
GRANT SELECT, INSERT ON public.gift_cards TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gift_cards TO service_role;

-- achievements
GRANT SELECT ON public.achievements TO anon;
GRANT SELECT ON public.achievements TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.achievements TO service_role;

-- user_achievements
GRANT SELECT ON public.user_achievements TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_achievements TO service_role;

-- ppob_transactions
GRANT SELECT, INSERT, UPDATE ON public.ppob_transactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ppob_transactions TO service_role;

-- ============================================
-- CRYPTO & SUPPORT (May 2026)
-- ============================================

-- crypto_payments
GRANT SELECT, INSERT ON public.crypto_payments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crypto_payments TO service_role;

-- crypto_exchange_rates
GRANT SELECT ON public.crypto_exchange_rates TO anon;
GRANT SELECT ON public.crypto_exchange_rates TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crypto_exchange_rates TO service_role;

-- support_tickets
GRANT SELECT, INSERT, UPDATE ON public.support_tickets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.support_tickets TO service_role;

-- ticket_messages
GRANT SELECT, INSERT ON public.ticket_messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ticket_messages TO service_role;

-- crm_interactions
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_interactions TO service_role;

-- fraud_alerts
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fraud_alerts TO service_role;

-- ============================================
-- ADMIN & AUDIT TABLES (service_role only)
-- ============================================

-- admin_logs
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'admin_logs') THEN
    EXECUTE 'GRANT SELECT, INSERT ON public.admin_logs TO service_role';
  END IF;
END $$;

-- coin_admin_logs
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'coin_admin_logs') THEN
    EXECUTE 'GRANT SELECT, INSERT ON public.coin_admin_logs TO service_role';
  END IF;
END $$;

-- user_tracking
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_tracking') THEN
    EXECUTE 'GRANT SELECT, INSERT ON public.user_tracking TO service_role';
  END IF;
END $$;

-- cart_recovery
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'cart_recovery') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE ON public.cart_recovery TO authenticated';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.cart_recovery TO service_role';
  END IF;
END $$;

-- push_subscriptions
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'push_subscriptions') THEN
    EXECUTE 'GRANT SELECT, INSERT, DELETE ON public.push_subscriptions TO authenticated';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO service_role';
  END IF;
END $$;

-- warranties
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'warranties') THEN
    EXECUTE 'GRANT SELECT, INSERT ON public.warranties TO authenticated';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.warranties TO service_role';
  END IF;
END $$;

-- ============================================
-- GRANT USAGE ON SEQUENCES (for INSERT operations)
-- ============================================
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO anon;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- ============================================
-- DEFAULT PRIVILEGES FOR FUTURE TABLES
-- This ensures any NEW table created in public schema
-- automatically gets proper grants
-- ============================================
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
