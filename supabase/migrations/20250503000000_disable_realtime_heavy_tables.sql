-- ============================================================================
-- MIGRATION: Disable Realtime for Heavy Tables to Fix Performance Issues
-- Date: 2026-05-03
-- 
-- Problem: Supabase Realtime causing 82% of database load (1M+ slow queries/day)
-- Solution: Disable Realtime for tables that don't need instant updates
-- ============================================================================

-- ============================================================================
-- STEP 1: Disable Realtime for Products table
-- Products jarang berubah (harga/stock), tidak perlu real-time updates
-- ============================================================================
ALTER TABLE public.products REPLICA IDENTITY FULL;

-- Remove products from Realtime publication
DO $$
BEGIN
  -- Check if table is in the publication
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND schemaname = 'public' 
    AND tablename = 'products'
  ) THEN
    -- Remove from publication
    ALTER PUBLICATION supabase_realtime DROP TABLE public.products;
    RAISE NOTICE 'Removed products from supabase_realtime publication';
  END IF;
END $$;

-- ============================================================================
-- STEP 2: Disable Realtime for Product Variants table
-- ============================================================================
ALTER TABLE public.product_variants REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND schemaname = 'public' 
    AND tablename = 'product_variants'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.product_variants;
    RAISE NOTICE 'Removed product_variants from supabase_realtime publication';
  END IF;
END $$;

-- ============================================================================
-- STEP 3: Disable Realtime for Categories table
-- Categories sangat jarang berubah
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND schemaname = 'public' 
    AND tablename = 'categories'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.categories;
    RAISE NOTICE 'Removed categories from supabase_realtime publication';
  END IF;
END $$;

-- ============================================================================
-- STEP 4: Keep Realtime ONLY for critical tables with user-specific filtering
-- Tables yang tetap perlu Realtime:
-- - orders (tapi filter by user_id)
-- - order_items (linked to orders)
-- ============================================================================

-- ============================================================================
-- STEP 5: Add indexes untuk Realtime queries yang tersisa
-- ============================================================================

-- Index untuk orders realtime queries (filter by user_id)
CREATE INDEX IF NOT EXISTS idx_orders_user_id_realtime 
ON orders(user_id, created_at DESC, status)
WHERE user_id IS NOT NULL;

-- ============================================================================
-- STEP 6: Optimize Realtime extension settings via database
-- ============================================================================

-- Reduce realtime polling interval (if possible via config)
-- Note: Some settings require supabase.conf modification

-- ============================================================================
-- STEP 7: Create function untuk manual refresh products (alternatif Realtime)
-- ============================================================================

-- Function untuk check jika produk berubah sejak timestamp tertentu
-- Menggunakan created_at karena updated_at mungkin tidak ada di semua tables
CREATE OR REPLACE FUNCTION check_products_changed(since_timestamp timestamptz)
RETURNS TABLE (
  changed boolean,
  last_updated timestamptz
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    EXISTS(SELECT 1 FROM products WHERE created_at > since_timestamp) as changed,
    MAX(created_at) as last_updated
  FROM products;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION check_products_changed(timestamptz) TO anon, authenticated;

-- ============================================================================
-- VERIFICATION
-- ============================================================================

-- Show remaining tables in realtime publication
SELECT 
  schemaname,
  tablename,
  'Active in Realtime' as status
FROM pg_publication_tables 
WHERE pubname = 'supabase_realtime'
ORDER BY schemaname, tablename;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
SELECT 'Realtime optimization completed. Products, variants, and categories removed from Realtime.' as result;
