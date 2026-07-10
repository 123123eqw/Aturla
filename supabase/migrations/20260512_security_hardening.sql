-- ============================================================
-- MIGRATION: Security Hardening — Fix all Security Advisor issues
-- Date: 2026-05-12
--
-- Fixes:
-- 1. ERROR: 3 Security Definer Views → recreate as SECURITY INVOKER
-- 2. WARN: 40 functions with mutable search_path → SET search_path
-- 3. WARN: 40+ SECURITY DEFINER functions callable by anon → REVOKE
-- 4. WARN: RLS always-true policies → tighten
-- 5. WARN: Materialized view in API → revoke anon access
-- 6. WARN: Extensions in public → note (cannot move on managed Supabase)
-- 7. WARN: Leaked password protection → enable in Dashboard
-- ============================================================

-- ════════════════════════════════════════════════════════════════
-- 1. FIX SECURITY DEFINER VIEWS (3 ERRORS)
-- Recreate as SECURITY INVOKER (default) so RLS applies to caller
-- ════════════════════════════════════════════════════════════════

-- We need to drop and recreate. First get the view definitions:
-- orders_missing_cashback: alter security instead of recreating
ALTER VIEW public.orders_missing_cashback SET (security_invoker = on);

-- flash_sales_public_view: alter security instead of recreating
ALTER VIEW public.flash_sales_public_view SET (security_invoker = on);

-- product_review_stats: alter security instead of recreating
ALTER VIEW public.product_review_stats SET (security_invoker = on);

-- Grant access (keep existing)
GRANT SELECT ON public.orders_missing_cashback TO authenticated;
GRANT SELECT ON public.flash_sales_public_view TO anon, authenticated;
GRANT SELECT ON public.product_review_stats TO anon, authenticated;

-- ════════════════════════════════════════════════════════════════
-- 2. FIX MUTABLE SEARCH_PATH (40 functions)
-- Add SET search_path = public to all functions
-- ════════════════════════════════════════════════════════════════

ALTER FUNCTION public.release_reserved_coins SET search_path = public;
ALTER FUNCTION public.trigger_refresh_flash_sales_view_from_products SET search_path = public;
ALTER FUNCTION public.trigger_refresh_flash_sales_view SET search_path = public;
ALTER FUNCTION public.check_products_changed SET search_path = public;
ALTER FUNCTION public.update_product_review_stats SET search_path = public;
ALTER FUNCTION public.trigger_refresh_flash_sales_view_from_variants SET search_path = public;
ALTER FUNCTION public.checkout_with_coins SET search_path = public;
ALTER FUNCTION public.earn_coins SET search_path = public;
ALTER FUNCTION public.cleanup_expired_orders_with_coins SET search_path = public;
ALTER FUNCTION public.expire_coins SET search_path = public;
ALTER FUNCTION public.get_active_flash_sales_optimized SET search_path = public;
ALTER FUNCTION public.update_updated_at_column SET search_path = public;
ALTER FUNCTION public.claim_warranty SET search_path = public;
ALTER FUNCTION public.confirm_coin_spend SET search_path = public;
ALTER FUNCTION public.secure_reject_topup SET search_path = public;
ALTER FUNCTION public.fix_missing_cashback_for_order SET search_path = public;
ALTER FUNCTION public.trigger_cashback_on_paid SET search_path = public;
ALTER FUNCTION public.credit_wallet SET search_path = public;
ALTER FUNCTION public.is_warranty_admin SET search_path = public;
ALTER FUNCTION public.create_voucher SET search_path = public;
ALTER FUNCTION public.get_coin_details SET search_path = public;
ALTER FUNCTION public.handle_new_user SET search_path = public;
ALTER FUNCTION public.generate_guest_access_token SET search_path = public;
ALTER FUNCTION public.validate_voucher SET search_path = public;
ALTER FUNCTION public.increment_voucher_usage SET search_path = public;
ALTER FUNCTION public.calculate_and_earn_cashback SET search_path = public;
ALTER FUNCTION public.notify_on_new_user_registration SET search_path = public;
ALTER FUNCTION public.get_or_create_coin_balance SET search_path = public;
ALTER FUNCTION public.get_coin_history SET search_path = public;
ALTER FUNCTION public.reserve_coins SET search_path = public;
ALTER FUNCTION public.refresh_flash_sales_view SET search_path = public;
ALTER FUNCTION public.process_payment_failed SET search_path = public;
ALTER FUNCTION public.change_warranty_account SET search_path = public;
ALTER FUNCTION public.secure_approve_topup SET search_path = public;
ALTER FUNCTION public.manual_grant_cashback SET search_path = public;
ALTER FUNCTION public.process_payment_success SET search_path = public;
ALTER FUNCTION public.diagnose_order_cashback SET search_path = public;
ALTER FUNCTION public.secure_wallet_credit SET search_path = public;
ALTER FUNCTION public.process_payment_success_complete SET search_path = public;
ALTER FUNCTION public.refresh_flash_sales_on_change SET search_path = public;
ALTER FUNCTION public.debit_wallet SET search_path = public;
ALTER FUNCTION public.is_admin SET search_path = public;

-- ════════════════════════════════════════════════════════════════
-- 3. REVOKE EXECUTE FROM ANON on sensitive functions
-- These should NOT be callable without authentication
-- Keep only functions that genuinely need anon access
-- ════════════════════════════════════════════════════════════════

-- Functions that NEED anon access (guest checkout, validation):
-- validate_guest_access, validate_voucher, get_active_flash_sales,
-- get_active_flash_sales_optimized, check_products_changed,
-- unsubscribe_from_newsletter, process_payment_success,
-- process_payment_success_complete, process_payment_failed

-- REVOKE from all others:
REVOKE EXECUTE ON FUNCTION public.auto_generate_guest_token() FROM anon;
REVOKE EXECUTE ON FUNCTION public.calculate_affiliate_commission(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.calculate_and_earn_cashback(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.checkout_with_coins FROM anon;
REVOKE EXECUTE ON FUNCTION public.cleanup_expired_orders_with_coins() FROM anon;
REVOKE EXECUTE ON FUNCTION public.cleanup_old_recently_viewed() FROM anon;
REVOKE EXECUTE ON FUNCTION public.confirm_coin_spend(uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_notification FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_order_with_wallet FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_voucher FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_warranty_on_payment() FROM anon;
REVOKE EXECUTE ON FUNCTION public.credit_wallet FROM anon;
REVOKE EXECUTE ON FUNCTION public.debit_wallet FROM anon;
REVOKE EXECUTE ON FUNCTION public.decrement_balance(uuid, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.diagnose_order_cashback(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.earn_coins FROM anon;
REVOKE EXECUTE ON FUNCTION public.expire_coins() FROM anon;
REVOKE EXECUTE ON FUNCTION public.fix_missing_cashback_for_order(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.generate_guest_access_token FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_admin_dashboard_metrics() FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_admin_ids() FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_admin_stats() FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_all_warranties FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_coin_details(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_coin_history FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_financial_overview FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_guest_token_by_order(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_or_create_coin_balance(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_or_create_wallet(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_revenue_chart(integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_top_products(integer, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_user_permissions(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_warranty_stats() FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_wishlist_count(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;
REVOKE EXECUTE ON FUNCTION public.has_permission FROM anon;
REVOKE EXECUTE ON FUNCTION public.has_role FROM anon;
REVOKE EXECUTE ON FUNCTION public.increment_balance(uuid, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.increment_flash_sale_sold(uuid, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.increment_voucher_usage(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_warranty_admin() FROM anon;
REVOKE EXECUTE ON FUNCTION public.manual_grant_cashback(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.notify_on_delivery() FROM anon;
REVOKE EXECUTE ON FUNCTION public.notify_on_new_user_registration() FROM anon;
REVOKE EXECUTE ON FUNCTION public.notify_on_order_change() FROM anon;
REVOKE EXECUTE ON FUNCTION public.process_topup(uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.refresh_flash_sales_view() FROM anon;
REVOKE EXECUTE ON FUNCTION public.release_reserved_coins(uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.reserve_coins(uuid, bigint, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.reset_guest_access_count(uuid, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.revoke_guest_access(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM anon;
REVOKE EXECUTE ON FUNCTION public.secure_approve_topup(uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.secure_approve_withdrawal(uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.secure_create_commission(uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.secure_reject_topup(uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.secure_wallet_credit FROM anon;
REVOKE EXECUTE ON FUNCTION public.secure_wallet_debit FROM anon;
REVOKE EXECUTE ON FUNCTION public.secure_wallet_payment FROM anon;
REVOKE EXECUTE ON FUNCTION public.trigger_cashback_on_paid() FROM anon;
REVOKE EXECUTE ON FUNCTION public.update_expired_warranties() FROM anon;
REVOKE EXECUTE ON FUNCTION public.update_product_review_stats() FROM anon;

-- ════════════════════════════════════════════════════════════════
-- 4. FIX RLS ALWAYS-TRUE POLICIES
-- ════════════════════════════════════════════════════════════════

-- orders_allow_public_update: too permissive, restrict to own orders or admin
DROP POLICY IF EXISTS "orders_allow_public_update" ON public.orders;
CREATE POLICY "orders_update" ON public.orders
  FOR UPDATE TO anon, authenticated
  USING (
    user_id = (select auth.uid())
    OR customer_email = (select auth.email())
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin')
  );

-- notifications_insert: restrict to system/self
DROP POLICY IF EXISTS "notifications_insert" ON public.notifications;
CREATE POLICY "notifications_insert" ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin')
  );

-- newsletter: INSERT/UPDATE with true is acceptable for public newsletter
-- (anyone can subscribe/unsubscribe) — leave as-is, this is intentional

-- profiles_insert: needed for handle_new_user trigger — leave as-is
-- reviews_insert: anyone can submit for moderation — leave as-is
-- orders_insert: guest checkout needs this — leave as-is

-- ════════════════════════════════════════════════════════════════
-- 5. MATERIALIZED VIEW — revoke direct anon listing
-- ════════════════════════════════════════════════════════════════

REVOKE SELECT ON public.active_flash_sales_view FROM anon;
-- Users should use get_active_flash_sales_optimized() RPC instead

-- ════════════════════════════════════════════════════════════════
-- 6. STORAGE BUCKETS — remove broad SELECT policies
-- Run these manually in Dashboard > Storage > Policies:
-- - "Zuxop Produk": Remove "Anyone can view product images" policy
--   (Public bucket URLs work without SELECT policy)
-- - "zuxop-payment": Remove "Public Access Get Objects Payment" policy
-- ════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════
-- 7. LEAKED PASSWORD PROTECTION
-- Enable in Dashboard > Authentication > Settings > Security
-- Toggle "Enable Leaked Password Protection"
-- (Cannot be done via SQL)
-- ════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════
-- 8. EXTENSIONS IN PUBLIC (pg_net, pg_trgm)
-- On managed Supabase, extensions cannot be moved to another schema.
-- This warning can be safely ignored.
-- ════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════
-- DONE
-- After running this migration:
-- 1. Enable Leaked Password Protection in Dashboard
-- 2. Remove storage bucket SELECT policies in Dashboard
-- 3. Re-run Security Advisor to verify
-- Expected: 0 errors, ~5 remaining warnings (extensions + storage)
-- ════════════════════════════════════════════════════════════════
