-- ============================================================================
-- MIGRATION: Explicit GRANT for Supabase Data API (May 2026 requirement)
-- Date: 2026-05-14
-- Reason: Starting May 30, 2026, new tables in "public" schema require
--         explicit GRANT before supabase-js/PostgREST/GraphQL can access them.
--         This migration ensures ALL tables have proper grants.
-- ============================================================================

-- ============================================================================
-- CORE TABLES
-- ============================================================================
GRANT SELECT ON public.profiles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

GRANT SELECT ON public.products TO anon;
GRANT SELECT ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;

GRANT SELECT ON public.product_variants TO anon;
GRANT SELECT ON public.product_variants TO authenticated;
GRANT ALL ON public.product_variants TO service_role;

GRANT SELECT ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;

GRANT SELECT, INSERT, UPDATE ON public.wallets TO authenticated;
GRANT ALL ON public.wallets TO service_role;

GRANT SELECT, INSERT ON public.wallet_transactions TO authenticated;
GRANT ALL ON public.wallet_transactions TO service_role;

GRANT SELECT, INSERT ON public.wallet_topups TO authenticated;
GRANT ALL ON public.wallet_topups TO service_role;

-- ============================================================================
-- ZUX COIN SYSTEM
-- ============================================================================
GRANT SELECT, INSERT, UPDATE ON public.user_coins TO authenticated;
GRANT ALL ON public.user_coins TO service_role;

GRANT SELECT, INSERT ON public.coin_transactions TO authenticated;
GRANT ALL ON public.coin_transactions TO service_role;

-- ============================================================================
-- NOKOS (Virtual Numbers)
-- ============================================================================
GRANT SELECT ON public.nokos_catalog TO anon;
GRANT SELECT ON public.nokos_catalog TO authenticated;
GRANT ALL ON public.nokos_catalog TO service_role;

GRANT SELECT, INSERT, UPDATE ON public.nokos_orders TO authenticated;
GRANT ALL ON public.nokos_orders TO service_role;

-- ============================================================================
-- NOTIFICATIONS & SYSTEM
-- ============================================================================
GRANT SELECT, INSERT, UPDATE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;

GRANT SELECT ON public.system_settings TO anon;
GRANT SELECT ON public.system_settings TO authenticated;
GRANT ALL ON public.system_settings TO service_role;

-- ============================================================================
-- FLASH SALE
-- ============================================================================
GRANT SELECT ON public.flash_sale_products TO anon;
GRANT SELECT ON public.flash_sale_products TO authenticated;
GRANT ALL ON public.flash_sale_products TO service_role;

-- ============================================================================
-- GUEST ACCESS
-- ============================================================================
GRANT SELECT ON public.guest_access_tokens TO anon;
GRANT SELECT ON public.guest_access_tokens TO authenticated;
GRANT ALL ON public.guest_access_tokens TO service_role;

-- ============================================================================
-- AFFILIATE & REFERRALS
-- ============================================================================
GRANT SELECT ON public.referrals TO authenticated;
GRANT ALL ON public.referrals TO service_role;

GRANT SELECT ON public.affiliate_earnings TO authenticated;
GRANT ALL ON public.affiliate_earnings TO service_role;

-- ============================================================================
-- CONTENT & MARKETING
-- ============================================================================
GRANT SELECT ON public.articles TO anon;
GRANT SELECT ON public.articles TO authenticated;
GRANT ALL ON public.articles TO service_role;

GRANT SELECT ON public.promo_banners TO anon;
GRANT SELECT ON public.promo_banners TO authenticated;
GRANT ALL ON public.promo_banners TO service_role;

GRANT SELECT ON public.newsletter_subscribers TO service_role;
GRANT INSERT ON public.newsletter_subscribers TO anon;
GRANT INSERT ON public.newsletter_subscribers TO authenticated;
GRANT ALL ON public.newsletter_subscribers TO service_role;

-- ============================================================================
-- REVIEWS
-- ============================================================================
GRANT SELECT ON public.product_reviews TO anon;
GRANT SELECT, INSERT, UPDATE ON public.product_reviews TO authenticated;
GRANT ALL ON public.product_reviews TO service_role;

-- ============================================================================
-- NEW FEATURES (May 2026)
-- ============================================================================

-- Daily Check-ins
GRANT SELECT, INSERT ON public.daily_checkins TO authenticated;
GRANT ALL ON public.daily_checkins TO service_role;

-- Loyalty Tiers (public read)
GRANT SELECT ON public.loyalty_tiers TO anon;
GRANT SELECT ON public.loyalty_tiers TO authenticated;
GRANT ALL ON public.loyalty_tiers TO service_role;

-- Bundle Deals
GRANT SELECT ON public.bundle_deals TO anon;
GRANT SELECT ON public.bundle_deals TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bundle_deals TO service_role;

-- Gift Cards
GRANT SELECT, INSERT, UPDATE ON public.gift_cards TO authenticated;
GRANT ALL ON public.gift_cards TO service_role;

-- Achievements (public read)
GRANT SELECT ON public.achievements TO anon;
GRANT SELECT ON public.achievements TO authenticated;
GRANT ALL ON public.achievements TO service_role;

-- User Achievements
GRANT SELECT ON public.user_achievements TO authenticated;
GRANT ALL ON public.user_achievements TO service_role;

-- PPOB Transactions
GRANT SELECT, INSERT, UPDATE ON public.ppob_transactions TO authenticated;
GRANT ALL ON public.ppob_transactions TO service_role;

-- Crypto Payments
GRANT SELECT, INSERT, UPDATE ON public.crypto_payments TO authenticated;
GRANT ALL ON public.crypto_payments TO service_role;

-- Crypto Exchange Rates (public read)
GRANT SELECT ON public.crypto_exchange_rates TO anon;
GRANT SELECT ON public.crypto_exchange_rates TO authenticated;
GRANT ALL ON public.crypto_exchange_rates TO service_role;

-- Support Tickets
GRANT SELECT, INSERT, UPDATE ON public.support_tickets TO authenticated;
GRANT ALL ON public.support_tickets TO service_role;

-- Ticket Messages
GRANT SELECT, INSERT ON public.ticket_messages TO authenticated;
GRANT ALL ON public.ticket_messages TO service_role;

-- CRM Interactions (admin only)
GRANT ALL ON public.crm_interactions TO service_role;

-- Fraud Alerts (admin only)
GRANT ALL ON public.fraud_alerts TO service_role;

-- ============================================================================
-- ADMIN LOGS & TRACKING (service_role only)
-- ============================================================================
GRANT ALL ON public.admin_logs TO service_role;
GRANT ALL ON public.coin_admin_logs TO service_role;
GRANT ALL ON public.user_tracking TO service_role;
GRANT ALL ON public.error_logs TO service_role;

-- ============================================================================
-- SEQUENCES (needed for auto-increment if any)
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
