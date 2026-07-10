-- ============================================================================
-- MIGRATION: Fix Flash Sale Auto-Refresh via Trigger
-- Date: 2026-05-11
-- 
-- Problem: Materialized view active_flash_sales_view tidak otomatis refresh
-- saat data flash_sale_products berubah (insert/update/delete)
--
-- Solution: Enable immediate refresh pada trigger function
-- ============================================================================

-- ============================================================================
-- STEP 1: Update trigger function untuk immediate refresh
-- ============================================================================

CREATE OR REPLACE FUNCTION trigger_refresh_flash_sales_view()
RETURNS TRIGGER AS $$
BEGIN
  -- Immediate refresh materialized view setelah setiap perubahan
  -- Menggunakan CONCURRENTLY untuk menghindari locking (memerlukan unique index)
  REFRESH MATERIALIZED VIEW CONCURRENTLY active_flash_sales_view;
  
  -- Log untuk debugging
  RAISE NOTICE 'Flash sale modified, materialized view refreshed at %', now();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- STEP 2: Verify trigger is attached (drop dan recreate untuk pastikan)
-- ============================================================================

-- Drop existing trigger if any
DROP TRIGGER IF EXISTS trg_refresh_flash_sales_view ON flash_sale_products;

-- Recreate trigger
CREATE TRIGGER trg_refresh_flash_sales_view
  AFTER INSERT OR UPDATE OR DELETE ON flash_sale_products
  FOR EACH STATEMENT
  EXECUTE FUNCTION trigger_refresh_flash_sales_view();

-- ============================================================================
-- STEP 3: Ensure materialized view has unique index (required for CONCURRENTLY)
-- ============================================================================

-- Check if unique index exists, create if not
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE indexname = 'idx_active_flash_sales_view_pk'
  ) THEN
    CREATE UNIQUE INDEX idx_active_flash_sales_view_pk 
    ON active_flash_sales_view(flash_sale_id);
  END IF;
END $$;

-- ============================================================================
-- STEP 4: Also refresh view on product_variants changes (cascade effect)
-- ============================================================================

-- Function untuk refresh saat product_variants berubah (affects flash sale visibility)
CREATE OR REPLACE FUNCTION trigger_refresh_flash_sales_view_from_variants()
RETURNS TRIGGER AS $$
BEGIN
  -- Only refresh if is_active changed (optimization)
  IF TG_OP = 'UPDATE' AND OLD.is_active IS DISTINCT FROM NEW.is_active THEN
    REFRESH MATERIALIZED VIEW CONCURRENTLY active_flash_sales_view;
    RAISE NOTICE 'Product variant active status changed, flash sale view refreshed';
  ELSIF TG_OP = 'DELETE' THEN
    REFRESH MATERIALIZED VIEW CONCURRENTLY active_flash_sales_view;
    RAISE NOTICE 'Product variant deleted, flash sale view refreshed';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop and recreate trigger for product_variants
DROP TRIGGER IF EXISTS trg_refresh_flash_sales_from_variants ON product_variants;

CREATE TRIGGER trg_refresh_flash_sales_from_variants
  AFTER UPDATE OR DELETE ON product_variants
  FOR EACH ROW
  EXECUTE FUNCTION trigger_refresh_flash_sales_view_from_variants();

-- ============================================================================
-- STEP 5: Also refresh view on products changes (cascade effect)
-- ============================================================================

-- Function untuk refresh saat products berubah
CREATE OR REPLACE FUNCTION trigger_refresh_flash_sales_view_from_products()
RETURNS TRIGGER AS $$
BEGIN
  -- Only refresh if is_active or slug changed (affects visibility)
  IF TG_OP = 'UPDATE' AND (
    OLD.is_active IS DISTINCT FROM NEW.is_active 
    OR OLD.slug IS DISTINCT FROM NEW.slug
    OR OLD.name IS DISTINCT FROM NEW.name
    OR OLD.image IS DISTINCT FROM NEW.image
  ) THEN
    REFRESH MATERIALIZED VIEW CONCURRENTLY active_flash_sales_view;
    RAISE NOTICE 'Product changed, flash sale view refreshed';
  ELSIF TG_OP = 'DELETE' THEN
    REFRESH MATERIALIZED VIEW CONCURRENTLY active_flash_sales_view;
    RAISE NOTICE 'Product deleted, flash sale view refreshed';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop and recreate trigger for products
DROP TRIGGER IF EXISTS trg_refresh_flash_sales_from_products ON products;

CREATE TRIGGER trg_refresh_flash_sales_from_products
  AFTER UPDATE OR DELETE ON products
  FOR EACH ROW
  EXECUTE FUNCTION trigger_refresh_flash_sales_view_from_products();

-- ============================================================================
-- STEP 6: Initial refresh to ensure view is up-to-date
-- ============================================================================

REFRESH MATERIALIZED VIEW CONCURRENTLY active_flash_sales_view;

-- ============================================================================
-- STEP 7: Verify setup
-- ============================================================================

SELECT 
  'Flash sale auto-refresh triggers installed successfully' as result,
  now() as installed_at;

-- Show trigger status
SELECT 
  tgname as trigger_name,
  tgrelid::regclass as table_name,
  proname as function_name,
  tgtype::int as trigger_type
FROM pg_trigger t
JOIN pg_proc p ON t.tgfoid = p.oid
WHERE tgrelid IN (
  'flash_sale_products'::regclass,
  'product_variants'::regclass,
  'products'::regclass
)
AND NOT tgisinternal
ORDER BY tgrelid::regclass::text;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
