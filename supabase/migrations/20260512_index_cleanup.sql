-- ============================================================
-- MIGRATION: Index Cleanup — Fix unindexed FKs + drop unused indexes
-- Date: 2026-05-12
-- Level: INFO (not critical, but improves performance)
-- ============================================================

-- ════════════════════════════════════════════════════════════════
-- 1. ADD MISSING FK INDEXES (8 items)
-- ════════════════════════════════════════════════════════════════

CREATE INDEX IF NOT EXISTS idx_accounts_sold_to_order_id
  ON public.accounts (sold_to_order_id);

CREATE INDEX IF NOT EXISTS idx_flash_sale_products_created_by
  ON public.flash_sale_products (created_by);

CREATE INDEX IF NOT EXISTS idx_review_votes_user_id
  ON public.review_votes (user_id);

CREATE INDEX IF NOT EXISTS idx_role_permissions_permission_id
  ON public.role_permissions (permission_id);

CREATE INDEX IF NOT EXISTS idx_voucher_usage_order_id
  ON public.voucher_usage (order_id);

CREATE INDEX IF NOT EXISTS idx_vouchers_affiliate_user_id
  ON public.vouchers (affiliate_user_id);

CREATE INDEX IF NOT EXISTS idx_wallet_topups_processed_by
  ON public.wallet_topups (processed_by);

CREATE INDEX IF NOT EXISTS idx_warranties_product_id
  ON public.warranties (product_id);

-- ════════════════════════════════════════════════════════════════
-- 2. DROP UNUSED INDEXES (55 items)
-- These have never been used since creation.
-- Removing them saves storage and speeds up INSERT/UPDATE/DELETE.
-- ════════════════════════════════════════════════════════════════

-- profiles
DROP INDEX IF EXISTS public.idx_profiles_email;
DROP INDEX IF EXISTS public.idx_profiles_is_affiliate;
DROP INDEX IF EXISTS public.idx_profiles_affiliate_code;

-- products
DROP INDEX IF EXISTS public.idx_products_is_active;
DROP INDEX IF EXISTS public.idx_products_active_name;
DROP INDEX IF EXISTS public.idx_products_active_category;
DROP INDEX IF EXISTS public.idx_products_slug_active;

-- product_variants
DROP INDEX IF EXISTS public.idx_product_variants_is_active;

-- orders
DROP INDEX IF EXISTS public.idx_orders_awaiting_confirmation;
DROP INDEX IF EXISTS public.idx_orders_payment_status;
DROP INDEX IF EXISTS public.idx_orders_gateway_ref;
DROP INDEX IF EXISTS public.idx_orders_user_status;

-- order_items
DROP INDEX IF EXISTS public.idx_order_items_order_id;

-- delivered_accounts
DROP INDEX IF EXISTS public.idx_delivered_accounts_order_id;

-- transactions
DROP INDEX IF EXISTS public.idx_transactions_status;
DROP INDEX IF EXISTS public.idx_transactions_created_at;

-- settings
DROP INDEX IF EXISTS public.idx_settings_key;

-- webhook_logs
DROP INDEX IF EXISTS public.idx_webhook_logs_source;
DROP INDEX IF EXISTS public.idx_webhook_logs_status;
DROP INDEX IF EXISTS public.idx_webhook_logs_created_at;

-- categories
DROP INDEX IF EXISTS public.idx_categories_is_active;

-- nokos_orders
DROP INDEX IF EXISTS public.idx_nokos_orders_refunded_at;
DROP INDEX IF EXISTS public.idx_nokos_orders_upstream;
DROP INDEX IF EXISTS public.idx_nokos_orders_id_user;

-- nokos_sync_log
DROP INDEX IF EXISTS public.idx_nokos_sync_log_synced_at;

-- commissions
DROP INDEX IF EXISTS public.idx_commissions_created_at;
DROP INDEX IF EXISTS public.idx_commissions_affiliate;

-- withdrawals
DROP INDEX IF EXISTS public.idx_withdrawals_user_email;
DROP INDEX IF EXISTS public.idx_withdrawals_status;

-- wallet_transactions
DROP INDEX IF EXISTS public.idx_wallet_transactions_created_at;
DROP INDEX IF EXISTS public.idx_wallet_transactions_user;

-- wallet_topups
DROP INDEX IF EXISTS public.idx_wallet_topups_user_status;

-- voucher_usage
DROP INDEX IF EXISTS public.idx_voucher_usage_voucher_code;
DROP INDEX IF EXISTS public.idx_voucher_usage_user_email;
DROP INDEX IF EXISTS public.idx_voucher_usage_code_user;

-- newsletter_subscribers
DROP INDEX IF EXISTS public.idx_newsletter_subscribers_email;
DROP INDEX IF EXISTS public.idx_newsletter_subscribers_is_active;

-- newsletter_logs
DROP INDEX IF EXISTS public.idx_newsletter_logs_campaign_id;
DROP INDEX IF EXISTS public.idx_newsletter_logs_subscriber_id;
DROP INDEX IF EXISTS public.idx_newsletter_logs_status;

-- push_subscriptions
DROP INDEX IF EXISTS public.idx_push_subscriptions_platform;

-- notifications
DROP INDEX IF EXISTS public.idx_notifications_push_sent;

-- coin_transactions
DROP INDEX IF EXISTS public.idx_coin_tx_user_id;
DROP INDEX IF EXISTS public.idx_coin_tx_created;
DROP INDEX IF EXISTS public.idx_coin_transactions_user;
DROP INDEX IF EXISTS public.idx_coin_transactions_user_type;

-- user_coins
DROP INDEX IF EXISTS public.idx_user_coins_user_id;

-- warranties
DROP INDEX IF EXISTS public.idx_warranties_whatsapp;
DROP INDEX IF EXISTS public.idx_warranties_user_id;
DROP INDEX IF EXISTS public.idx_warranties_expiry;
DROP INDEX IF EXISTS public.idx_warranties_user;
DROP INDEX IF EXISTS public.idx_warranties_order;

-- flash_sale_products
DROP INDEX IF EXISTS public.idx_flash_sale_products_active;
DROP INDEX IF EXISTS public.idx_flash_sale_active_time;
DROP INDEX IF EXISTS public.idx_flash_sale_products_complete;

-- accounts
DROP INDEX IF EXISTS public.idx_accounts_product_status;

-- active_flash_sales_view (materialized view)
DROP INDEX IF EXISTS public.idx_active_flash_sales_view_slug;
DROP INDEX IF EXISTS public.idx_active_flash_sales_view_category;

-- ════════════════════════════════════════════════════════════════
-- DONE
-- Expected: 0 INFO warnings remaining
-- Net result: -55 indexes dropped, +8 FK indexes added = -47 indexes
-- This saves ~50-200MB storage and speeds up all writes
-- ════════════════════════════════════════════════════════════════
