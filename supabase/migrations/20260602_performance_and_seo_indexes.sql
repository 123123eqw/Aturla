-- ============================================================
-- Migration: Performance & SEO Index Optimization
-- Date: 2026-06-02
-- Purpose: Speed up admin dashboard, user dashboard, and 
--          nokos-related queries that run on every page load.
-- ============================================================

-- ── Admin Dashboard Queries ───────────────────────────────────────────────────
-- fetchAdminDashboardData runs 7 parallel queries every time admin opens dashboard.
-- The biggest bottleneck is filtering by created_at within today's range.

-- Orders: today filter + status filter (used by admin dashboard & AdminOrders)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_created_at_status
  ON orders (created_at DESC, status)
  WHERE status NOT IN ('expired', 'cancelled');

-- Orders: user_id + created_at for DashboardOrders user fetch
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_user_id_created_at
  ON orders (user_id, created_at DESC);

-- Orders: customer_email + created_at fallback for guest orders
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_customer_email_created_at
  ON orders (customer_email, created_at DESC);

-- Wallet topups: status + created_at for today's approved topups
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_wallet_topups_status_created_at
  ON wallet_topups (status, created_at DESC);

-- Wallet topups: user_id + created_at for user wallet page
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_wallet_topups_user_id_created_at
  ON wallet_topups (user_id, created_at DESC);

-- Wallet transactions: user_id + created_at for wallet history
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_wallet_transactions_user_id_created_at
  ON wallet_transactions (user_id, created_at DESC);

-- Nokos orders: created_at + status for today's nokos stats
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nokos_orders_created_at_status
  ON nokos_orders (created_at DESC, status);

-- Nokos orders: user_id + created_at for user nokos history
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nokos_orders_user_id_created_at
  ON nokos_orders (user_id, created_at DESC);

-- Subscription requests: status + created_at for today's approved subs
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_subscription_requests_status_created_at
  ON subscription_requests (status, created_at DESC);

-- ── Support Tickets ───────────────────────────────────────────────────────────
-- AdminTickets loads up to 50 tickets at once, often filtered by status
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_support_tickets_status_created_at
  ON support_tickets (status, created_at DESC);

-- Ticket messages: ticket_id + created_at for message thread load
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ticket_messages_ticket_id_created_at
  ON ticket_messages (ticket_id, created_at ASC);

-- ── User Profiles ─────────────────────────────────────────────────────────────
-- AdminTickets CustomerCell fetches profile by user_id one-by-one
-- This should already have a PK index, but ensure partial coverage
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_profiles_id_name_email
  ON profiles (id) INCLUDE (name, email);

-- ── Commissions (Affiliate) ───────────────────────────────────────────────────
-- DashboardOverview fetches commissions by voucher_code + status
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_commissions_voucher_code_status
  ON commissions (voucher_code, status);

-- ── Vouchers (Affiliate lookup) ───────────────────────────────────────────────
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_vouchers_affiliate_user_id
  ON vouchers (affiliate_user_id);

-- ── Product Variants ──────────────────────────────────────────────────────────
-- product list fetches variants by product_id in batch
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_product_variants_product_id_active
  ON product_variants (product_id, is_active)
  WHERE is_active = true;

-- ── Analyze tables to update query planner statistics ─────────────────────────
ANALYZE orders;
ANALYZE nokos_orders;
ANALYZE wallet_topups;
ANALYZE wallet_transactions;
ANALYZE support_tickets;
ANALYZE ticket_messages;
ANALYZE profiles;
ANALYZE commissions;
ANALYZE product_variants;
