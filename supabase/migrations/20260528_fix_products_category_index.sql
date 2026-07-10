-- ============================================
-- FIX: Slow product loading for category pages (e.g., "Apps Premium")
-- Problem: No composite index for category + is_active filtering
-- Date: 2026-05-28
-- ============================================

-- Index for category page queries: WHERE category = X AND is_active = true ORDER BY created_at DESC
-- Note: Using regular CREATE INDEX (not CONCURRENTLY) because Supabase SQL Editor runs in transaction
CREATE INDEX IF NOT EXISTS idx_products_category_active_created
  ON public.products (category, is_active, created_at DESC)
  WHERE is_active = true;

-- Index for product_variants batch lookup (used in N+1 pattern: fetch variants by product_ids)
CREATE INDEX IF NOT EXISTS idx_product_variants_product_active
  ON public.product_variants (product_id, is_active)
  WHERE is_active = true;

-- Analyze tables so query planner picks up new indexes immediately
ANALYZE public.products;
ANALYZE public.product_variants;

SELECT 'Products category index optimization complete' AS result;
