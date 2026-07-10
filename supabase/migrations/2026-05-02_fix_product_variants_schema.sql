-- ============================================================================
-- MIGRATION: Fix Product Variants Schema
-- Date: 2026-05-02
-- ============================================================================
-- Problem: product_variants table missing cost_price and original_price columns
-- This causes errors when adding/editing variants in AdminProducts
-- ============================================================================

-- ============================================================================
-- 1. ADD MISSING COLUMNS TO PRODUCT_VARIANTS
-- ============================================================================

-- Add cost_price column (harga modal/pokok)
ALTER TABLE product_variants 
ADD COLUMN IF NOT EXISTS cost_price NUMERIC(12,2) DEFAULT 0;

-- Add original_price column (harga coret/display)
ALTER TABLE product_variants 
ADD COLUMN IF NOT EXISTS original_price NUMERIC(12,2) DEFAULT 0;

-- Update existing records to have default values
UPDATE product_variants 
SET cost_price = 0 
WHERE cost_price IS NULL;

UPDATE product_variants 
SET original_price = price 
WHERE original_price IS NULL OR original_price = 0;

-- ============================================================================
-- 2. ADD CASHBACK COLUMNS IF NOT EXISTS
-- ============================================================================

-- Add cashback_type column
ALTER TABLE product_variants 
ADD COLUMN IF NOT EXISTS cashback_type TEXT DEFAULT 'percentage' 
CHECK (cashback_type IN ('percentage', 'fixed'));

-- Add cashback_value column
ALTER TABLE product_variants 
ADD COLUMN IF NOT EXISTS cashback_value NUMERIC(12,2) DEFAULT 0;

-- Update existing records
UPDATE product_variants 
SET cashback_type = 'percentage' 
WHERE cashback_type IS NULL;

UPDATE product_variants 
SET cashback_value = 0 
WHERE cashback_value IS NULL;

-- ============================================================================
-- 3. ENSURE RLS POLICIES ARE CORRECT
-- ============================================================================

-- Make sure RLS is enabled
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to recreate them
DROP POLICY IF EXISTS "Variants viewable by everyone" ON product_variants;
DROP POLICY IF EXISTS "Admin full access variants" ON product_variants;

-- Public can view active variants
CREATE POLICY "Variants viewable by everyone" ON product_variants
  FOR SELECT USING (is_active = true);

-- Admin can do everything (using user_roles table check)
CREATE POLICY "Admin full access variants" ON product_variants
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_roles ur
      JOIN roles r ON ur.role_id = r.id
      WHERE ur.user_id = auth.uid() 
      AND r.name = 'admin'
    )
  );

-- ============================================================================
-- 4. GRANT PERMISSIONS
-- ============================================================================

GRANT SELECT ON product_variants TO anon;
GRANT SELECT ON product_variants TO authenticated;
GRANT ALL ON product_variants TO authenticated;

-- ============================================================================
-- 5. ADD TO REALTIME
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' 
        AND schemaname = 'public'
        AND tablename = 'product_variants'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE product_variants;
    END IF;
END $$;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
SELECT 'Product variants schema fixed successfully!' as result;
