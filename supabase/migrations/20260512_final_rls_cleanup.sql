-- ============================================================
-- MIGRATION: Final RLS Cleanup — Eliminate ALL duplicate warnings
-- Date: 2026-05-12
--
-- Root cause: "FOR ALL" admin policies overlap with user policies
-- for the same role (authenticated). PostgreSQL evaluates BOTH.
--
-- Fix: Remove separate admin "FOR ALL" policies. Instead, merge
-- admin access into each user policy using OR conditions.
-- This gives exactly 1 policy per role+action = 0 warnings.
-- ============================================================

-- ════════════════════════════════════════════════════════════════
-- BANNERS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "banners_admin_all" ON public.banners;
DROP POLICY IF EXISTS "banners_public_select" ON public.banners;

CREATE POLICY "banners_select" ON public.banners
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "banners_admin_insert" ON public.banners
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "banners_admin_update" ON public.banners
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "banners_admin_delete" ON public.banners
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- CATEGORIES
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "categories_admin_all" ON public.categories;
DROP POLICY IF EXISTS "categories_public_select" ON public.categories;

CREATE POLICY "categories_select" ON public.categories
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "categories_admin_insert" ON public.categories
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "categories_admin_update" ON public.categories
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "categories_admin_delete" ON public.categories
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- COIN_TRANSACTIONS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "coin_tx_admin_all" ON public.coin_transactions;
DROP POLICY IF EXISTS "coin_tx_select_own" ON public.coin_transactions;

CREATE POLICY "coin_tx_select" ON public.coin_transactions
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "coin_tx_admin_insert" ON public.coin_transactions
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "coin_tx_admin_update" ON public.coin_transactions
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "coin_tx_admin_delete" ON public.coin_transactions
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- COMMISSIONS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "commissions_admin_all" ON public.commissions;
DROP POLICY IF EXISTS "commissions_user_select" ON public.commissions;

CREATE POLICY "commissions_select" ON public.commissions
  FOR SELECT TO authenticated
  USING (affiliate_user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "commissions_admin_insert" ON public.commissions
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "commissions_admin_update" ON public.commissions
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "commissions_admin_delete" ON public.commissions
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- DELIVERED_ACCOUNTS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "delivered_accounts_admin_all" ON public.delivered_accounts;
DROP POLICY IF EXISTS "delivered_accounts_own_select" ON public.delivered_accounts;

CREATE POLICY "delivered_accounts_select" ON public.delivered_accounts
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (SELECT 1 FROM public.orders WHERE orders.id = delivered_accounts.order_id AND (orders.user_id = (select auth.uid()) OR orders.customer_email = (select auth.email())))
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin')
  );
CREATE POLICY "delivered_accounts_admin_insert" ON public.delivered_accounts
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "delivered_accounts_admin_update" ON public.delivered_accounts
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "delivered_accounts_admin_delete" ON public.delivered_accounts
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- FLASH_SALE_PRODUCTS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "flash_sale_products_admin_all" ON public.flash_sale_products;
DROP POLICY IF EXISTS "flash_sale_public_select" ON public.flash_sale_products;

CREATE POLICY "flash_sale_select" ON public.flash_sale_products
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "flash_sale_admin_insert" ON public.flash_sale_products
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "flash_sale_admin_update" ON public.flash_sale_products
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "flash_sale_admin_delete" ON public.flash_sale_products
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- GUEST_ACCESS_TOKENS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "guest_tokens_admin_all" ON public.guest_access_tokens;
DROP POLICY IF EXISTS "guest_tokens_public_select" ON public.guest_access_tokens;

CREATE POLICY "guest_tokens_select" ON public.guest_access_tokens
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "guest_tokens_admin_insert" ON public.guest_access_tokens
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "guest_tokens_admin_update" ON public.guest_access_tokens
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "guest_tokens_admin_delete" ON public.guest_access_tokens
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- NEWSLETTER_SUBSCRIBERS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "newsletter_admin_all" ON public.newsletter_subscribers;
DROP POLICY IF EXISTS "newsletter_public_insert" ON public.newsletter_subscribers;
DROP POLICY IF EXISTS "newsletter_public_select" ON public.newsletter_subscribers;
DROP POLICY IF EXISTS "newsletter_public_update" ON public.newsletter_subscribers;

CREATE POLICY "newsletter_select" ON public.newsletter_subscribers
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "newsletter_insert" ON public.newsletter_subscribers
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "newsletter_update" ON public.newsletter_subscribers
  FOR UPDATE TO anon, authenticated USING (true);
CREATE POLICY "newsletter_admin_delete" ON public.newsletter_subscribers
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- PRODUCT_REVIEWS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "reviews_admin_all" ON public.product_reviews;
DROP POLICY IF EXISTS "reviews_public_select" ON public.product_reviews;
DROP POLICY IF EXISTS "reviews_insert" ON public.product_reviews;
DROP POLICY IF EXISTS "reviews_own_update" ON public.product_reviews;
DROP POLICY IF EXISTS "reviews_own_delete" ON public.product_reviews;

CREATE POLICY "reviews_select" ON public.product_reviews
  FOR SELECT TO anon, authenticated
  USING (is_approved = true OR user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "reviews_insert" ON public.product_reviews
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "reviews_update" ON public.product_reviews
  FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "reviews_delete" ON public.product_reviews
  FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- PRODUCT_VARIANTS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "product_variants_admin_all" ON public.product_variants;
DROP POLICY IF EXISTS "product_variants_public_select" ON public.product_variants;

CREATE POLICY "variants_select" ON public.product_variants
  FOR SELECT TO anon, authenticated USING (is_active = true OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "variants_admin_insert" ON public.product_variants
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "variants_admin_update" ON public.product_variants
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "variants_admin_delete" ON public.product_variants
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- PRODUCTS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "products_admin_all" ON public.products;
DROP POLICY IF EXISTS "products_public_select" ON public.products;

CREATE POLICY "products_select" ON public.products
  FOR SELECT TO anon, authenticated USING (is_active = true OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "products_admin_insert" ON public.products
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "products_admin_update" ON public.products
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "products_admin_delete" ON public.products
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- PROFILES
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "profiles_admin_all" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_public_insert" ON public.profiles;

CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT TO anon, authenticated
  USING (id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles p2 WHERE p2.id = (select auth.uid()) AND p2.role = 'admin'));
CREATE POLICY "profiles_insert" ON public.profiles
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "profiles_update" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles p2 WHERE p2.id = (select auth.uid()) AND p2.role = 'admin'));
CREATE POLICY "profiles_admin_delete" ON public.profiles
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p2 WHERE p2.id = (select auth.uid()) AND p2.role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- SETTINGS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "settings_admin_all" ON public.settings;
DROP POLICY IF EXISTS "settings_public_select" ON public.settings;

CREATE POLICY "settings_select" ON public.settings
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "settings_admin_insert" ON public.settings
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "settings_admin_update" ON public.settings
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "settings_admin_delete" ON public.settings
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- TRANSACTIONS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "transactions_admin_all" ON public.transactions;
DROP POLICY IF EXISTS "transactions_own_select" ON public.transactions;

CREATE POLICY "transactions_select" ON public.transactions
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "transactions_admin_insert" ON public.transactions
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "transactions_admin_update" ON public.transactions
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "transactions_admin_delete" ON public.transactions
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- USER_COINS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "user_coins_admin_all" ON public.user_coins;
DROP POLICY IF EXISTS "user_coins_select_own" ON public.user_coins;

CREATE POLICY "user_coins_select" ON public.user_coins
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "user_coins_admin_insert" ON public.user_coins
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "user_coins_admin_update" ON public.user_coins
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "user_coins_admin_delete" ON public.user_coins
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- VOUCHER_USAGE
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "voucher_usage_admin_select" ON public.voucher_usage;
DROP POLICY IF EXISTS "voucher_usage_own_select" ON public.voucher_usage;
DROP POLICY IF EXISTS "voucher_usage_own_insert" ON public.voucher_usage;

CREATE POLICY "voucher_usage_select" ON public.voucher_usage
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "voucher_usage_insert" ON public.voucher_usage
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- VOUCHERS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "vouchers_admin_all" ON public.vouchers;
DROP POLICY IF EXISTS "vouchers_public_select" ON public.vouchers;

CREATE POLICY "vouchers_select" ON public.vouchers
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "vouchers_admin_insert" ON public.vouchers
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "vouchers_admin_update" ON public.vouchers
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "vouchers_admin_delete" ON public.vouchers
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- WALLET_TOPUPS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "topups_admin_all" ON public.wallet_topups;
DROP POLICY IF EXISTS "topups_own_select" ON public.wallet_topups;
DROP POLICY IF EXISTS "topups_own_insert" ON public.wallet_topups;

CREATE POLICY "topups_select" ON public.wallet_topups
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "topups_insert" ON public.wallet_topups
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "topups_admin_update" ON public.wallet_topups
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "topups_admin_delete" ON public.wallet_topups
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- WALLET_TRANSACTIONS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "wallet_tx_admin_all" ON public.wallet_transactions;
DROP POLICY IF EXISTS "wallet_tx_own_select" ON public.wallet_transactions;

CREATE POLICY "wallet_tx_select" ON public.wallet_transactions
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "wallet_tx_admin_insert" ON public.wallet_transactions
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "wallet_tx_admin_update" ON public.wallet_transactions
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "wallet_tx_admin_delete" ON public.wallet_transactions
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- WALLETS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "wallets_admin_all" ON public.wallets;
DROP POLICY IF EXISTS "wallets_own_select" ON public.wallets;
DROP POLICY IF EXISTS "wallets_own_insert" ON public.wallets;
DROP POLICY IF EXISTS "wallets_own_update" ON public.wallets;

CREATE POLICY "wallets_select" ON public.wallets
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "wallets_insert" ON public.wallets
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "wallets_update" ON public.wallets
  FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "wallets_admin_delete" ON public.wallets
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- WARRANTIES
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "warranties_admin_all" ON public.warranties;
DROP POLICY IF EXISTS "warranties_user_select" ON public.warranties;

CREATE POLICY "warranties_select" ON public.warranties
  FOR SELECT TO anon, authenticated
  USING (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "warranties_admin_insert" ON public.warranties
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "warranties_admin_update" ON public.warranties
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "warranties_admin_delete" ON public.warranties
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- WITHDRAWALS
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "withdrawals_admin_all" ON public.withdrawals;
DROP POLICY IF EXISTS "withdrawals_own_select" ON public.withdrawals;
DROP POLICY IF EXISTS "withdrawals_own_insert" ON public.withdrawals;

CREATE POLICY "withdrawals_select" ON public.withdrawals
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "withdrawals_insert" ON public.withdrawals
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "withdrawals_admin_update" ON public.withdrawals
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));
CREATE POLICY "withdrawals_admin_delete" ON public.withdrawals
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'));

-- ════════════════════════════════════════════════════════════════
-- DONE — Expected: 0 warnings
-- Strategy: 1 policy per (table, role, action) combination
-- Admin access merged into user policies via OR condition
-- ════════════════════════════════════════════════════════════════
