-- ============================================================
-- Migration: Final SEO & Performance Indexes
-- Date: 2026-06-03
-- Purpose: Add indexes for all new tables and columns created
--          in today's migrations to ensure optimal query speed.
-- ============================================================

-- knowledge_base indexes (from 20260603_knowledge_base_seo)
CREATE INDEX IF NOT EXISTS idx_kb_active_sort
  ON knowledge_base(is_active, sort_order ASC, created_at DESC)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_kb_category_active
  ON knowledge_base(category, is_active, sort_order)
  WHERE is_active = true;

-- search_analytics indexes (from 20260603_search_analytics_and_cro)
CREATE INDEX IF NOT EXISTS idx_search_analytics_session_created
  ON search_analytics(session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_funnel_events_order
  ON funnel_events(order_id, event_name)
  WHERE order_id IS NOT NULL;

-- Products AI content indexes
CREATE INDEX IF NOT EXISTS idx_products_has_ai_desc
  ON products(is_active, search_volume DESC)
  WHERE is_active = true AND ai_description IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_products_seo_slug
  ON products(slug, seo_title, seo_description)
  WHERE is_active = true;

-- Full text search on products
CREATE INDEX IF NOT EXISTS idx_products_fts
  ON products USING gin(search_vector)
  WHERE is_active = true;

-- Composite index for admin dashboard queries
CREATE INDEX IF NOT EXISTS idx_orders_status_paid_created
  ON orders(status, created_at DESC)
  WHERE status IN ('paid', 'completed');

-- Wallet transactions user + type + recent (for dashboard)
CREATE INDEX IF NOT EXISTS idx_wallet_tx_user_type_created
  ON wallet_transactions(user_id, type, created_at DESC)
  WHERE status = 'success';

-- Nokos orders with specific status for admin
CREATE INDEX IF NOT EXISTS idx_nokos_orders_status_recent
  ON nokos_orders(status, created_at DESC);

-- Commissions: affiliate user monthly summary
CREATE INDEX IF NOT EXISTS idx_commissions_affiliate_month
  ON commissions(affiliate_user_id, created_at DESC)
  WHERE status = 'approved';

-- Analyze all affected tables
ANALYZE knowledge_base;
ANALYZE search_analytics;
ANALYZE funnel_events;
ANALYZE products;
ANALYZE orders;
ANALYZE wallet_transactions;
ANALYZE nokos_orders;
ANALYZE commissions;

COMMENT ON INDEX idx_kb_active_sort IS 'Optimizes knowledge base listing by sort order for FAQ and knowledge base pages';
COMMENT ON INDEX idx_products_has_ai_desc IS 'Speeds up AI content API queries for products with AI descriptions';
COMMENT ON INDEX idx_products_fts IS 'Full-text search index for product search with analytics tracking';
