-- ============================================================================
-- MIGRATION: Fix Flash Sale Performance Issues
-- Date: 2026-05-03
-- 
-- Problem: 
-- 1. Nested 3-level JOIN query (flash_sale_products → product_variants → products)
--    causing slow load times (5-10 seconds)
-- 2. Missing composite indexes for time-based queries
-- 3. No materialized view for frequently accessed active flash sales
--
-- Solution:
-- 1. Create materialized view for active flash sales with pre-joined data
-- 2. Add optimized composite indexes
-- 3. Create function to refresh view efficiently
-- ============================================================================

-- ============================================================================
-- STEP 1: Drop existing objects if any (clean slate)
-- ============================================================================
DROP MATERIALIZED VIEW IF EXISTS active_flash_sales_view CASCADE;
DROP INDEX IF EXISTS idx_flash_sale_products_complete CASCADE;
DROP INDEX IF EXISTS idx_product_variants_lookup CASCADE;

-- ============================================================================
-- STEP 2: Create optimized composite indexes
-- ============================================================================

-- Composite index untuk flash sale time-based queries dengan stock check
-- Covering index untuk RLS policy: is_active + time range + stock check
CREATE INDEX idx_flash_sale_products_complete 
ON flash_sale_products(is_active, start_time, end_time, stock_limit, sold_count, product_variant_id)
WHERE is_active = true;

-- Index untuk product variant lookups dengan semua kolom yang dibutuhkan
-- INCLUDE untuk covering index (tidak perlu visit heap table)
CREATE INDEX idx_product_variants_lookup 
ON product_variants(product_id, is_active)
INCLUDE (name, price, original_price, stock, cashback_type, cashback_value);

-- Index untuk slug lookups (product detail pages)
CREATE INDEX idx_products_slug_active 
ON products(slug, is_active)
INCLUDE (name, image, category, description, terms, warranty);

-- ============================================================================
-- STEP 3: Create Materialized View for Active Flash Sales
-- ============================================================================

-- View ini berisi HANYA flash sale yang aktif dan valid
-- Data sudah "flattened" - tidak perlu nested JOIN di aplikasi
CREATE MATERIALIZED VIEW active_flash_sales_view AS
SELECT 
  fsp.id as flash_sale_id,
  fsp.sale_price,
  fsp.original_price,
  fsp.stock_limit,
  fsp.sold_count,
  fsp.end_time,
  fsp.start_time,
  fsp.max_buy_per_user,
  fsp.created_at as flash_sale_created_at,
  
  -- Variant info (flattened)
  pv.id as variant_id,
  pv.name as variant_name,
  pv.price as variant_original_price,
  pv.stock as variant_stock,
  pv.cashback_type as variant_cashback_type,
  pv.cashback_value as variant_cashback_value,
  
  -- Product info (flattened)
  p.id as product_id,
  p.name as product_name,
  p.slug as product_slug,
  p.image as product_image,
  p.category as product_category
  
FROM flash_sale_products fsp
INNER JOIN product_variants pv ON fsp.product_variant_id = pv.id
INNER JOIN products p ON pv.product_id = p.id
WHERE fsp.is_active = true
  AND pv.is_active = true
  AND p.is_active = true
  AND fsp.sold_count < fsp.stock_limit;

-- ============================================================================
-- STEP 4: Create indexes on materialized view
-- ============================================================================

-- Primary key untuk materialized view (required for CONCURRENT refresh)
CREATE UNIQUE INDEX idx_active_flash_sales_view_pk 
ON active_flash_sales_view(flash_sale_id);

-- Index untuk time-based queries (paling sering digunakan)
CREATE INDEX idx_active_flash_sales_view_time 
ON active_flash_sales_view(end_time ASC, start_time DESC);

-- Index untuk product slug lookups
CREATE INDEX idx_active_flash_sales_view_slug 
ON active_flash_sales_view(product_slug);

-- Index untuk category filtering
CREATE INDEX idx_active_flash_sales_view_category 
ON active_flash_sales_view(product_category);

-- ============================================================================
-- STEP 5: Enable RLS on materialized view (read-only untuk public)
-- ============================================================================

-- Materialized views don't support RLS directly, but we can create a security definer view
CREATE OR REPLACE VIEW flash_sales_public_view AS
SELECT 
  flash_sale_id,
  sale_price,
  original_price,
  stock_limit,
  sold_count,
  end_time,
  max_buy_per_user,
  variant_id,
  variant_name,
  product_id,
  product_name,
  product_slug,
  product_image,
  product_category,
  -- Calculate remaining stock
  (stock_limit - sold_count) as remaining_stock,
  -- Calculate discount percentage
  ROUND(((original_price - sale_price) / original_price * 100))::integer as discount_percent
FROM active_flash_sales_view
WHERE end_time >= now()
  AND start_time <= now();

-- Grant access
GRANT SELECT ON flash_sales_public_view TO anon, authenticated;

-- ============================================================================
-- STEP 6: Create refresh function dengan CONCURRENT option
-- ============================================================================

-- Function untuk refresh materialized view tanpa locking
CREATE OR REPLACE FUNCTION refresh_flash_sales_view()
RETURNS void AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY active_flash_sales_view;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION refresh_flash_sales_view() TO service_role;

-- ============================================================================
-- STEP 7: Create trigger untuk auto-refresh (optional - bisa juga pakai cron)
-- ============================================================================

-- Trigger function untuk refresh setelah INSERT/UPDATE/DELETE pada flash_sale_products
CREATE OR REPLACE FUNCTION trigger_refresh_flash_sales_view()
RETURNS TRIGGER AS $$
BEGIN
  -- Schedule refresh (actual refresh happens asynchronously or via cron)
  -- For immediate refresh (beware of performance impact):
  -- PERFORM refresh_flash_sales_view();
  
  -- Log untuk debugging
  RAISE NOTICE 'Flash sale modified, consider refreshing materialized view';
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Attach trigger
DROP TRIGGER IF EXISTS trg_refresh_flash_sales_view ON flash_sale_products;
CREATE TRIGGER trg_refresh_flash_sales_view
  AFTER INSERT OR UPDATE OR DELETE ON flash_sale_products
  FOR EACH STATEMENT
  EXECUTE FUNCTION trigger_refresh_flash_sales_view();

-- ============================================================================
-- STEP 8: Create RPC function untuk fetch flash sales (alternatif untuk client)
-- ============================================================================

-- RPC function yang mengembalikan active flash sales langsung dari tabel
-- (tanpa materialized view, tapi dengan query yang dioptimasi)
CREATE OR REPLACE FUNCTION get_active_flash_sales_optimized(limit_count integer DEFAULT 8)
RETURNS TABLE (
  id uuid,
  sale_price decimal,
  original_price decimal,
  discount_percent integer,
  stock_limit integer,
  sold_count integer,
  remaining_stock integer,
  end_time timestamptz,
  max_buy_per_user integer,
  variant_id uuid,
  variant_name text,
  product_id uuid,
  product_name text,
  product_slug text,
  product_image text,
  product_category text
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    fsp.id,
    fsp.sale_price,
    fsp.original_price,
    ROUND(((fsp.original_price - fsp.sale_price) / fsp.original_price * 100))::integer,
    fsp.stock_limit,
    fsp.sold_count,
    (fsp.stock_limit - fsp.sold_count),
    fsp.end_time,
    fsp.max_buy_per_user,
    pv.id,
    pv.name::text,
    p.id,
    p.name::text,
    p.slug::text,
    p.image::text,
    p.category::text
  FROM flash_sale_products fsp
  INNER JOIN product_variants pv ON fsp.product_variant_id = pv.id
  INNER JOIN products p ON pv.product_id = p.id
  WHERE fsp.is_active = true
    AND fsp.start_time <= now()
    AND fsp.end_time >= now()
    AND fsp.sold_count < fsp.stock_limit
    AND pv.is_active = true
    AND p.is_active = true
  ORDER BY fsp.end_time ASC
  LIMIT limit_count;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION get_active_flash_sales_optimized(integer) TO anon, authenticated;

-- ============================================================================
-- STEP 9: Analyze tables for query planner
-- ============================================================================
ANALYZE flash_sale_products;
ANALYZE product_variants;
ANALYZE products;
ANALYZE active_flash_sales_view;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
SELECT 'Flash sale performance optimization completed successfully!' as result;
