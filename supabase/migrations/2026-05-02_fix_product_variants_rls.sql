-- ============================================================================
-- MIGRATION: Fix Product Variants RLS Policy
-- Date: 2026-05-02
-- Problem: Admin cannot insert/update product_variants due to missing RLS policy
-- Error: new row violates row-level security policy for table "product_variants"
-- ============================================================================

-- ============================================================================
-- 1. ENABLE RLS ON PRODUCT_VARIANTS TABLE
-- ============================================================================
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2. DROP EXISTING POLICIES IF ANY
-- ============================================================================
DROP POLICY IF EXISTS "product_variants_public_select" ON product_variants;
DROP POLICY IF EXISTS "product_variants_admin_all" ON product_variants;
DROP POLICY IF EXISTS "allow_public_read_variants" ON product_variants;
DROP POLICY IF EXISTS "allow_admin_manage_variants" ON product_variants;

-- ============================================================================
-- 3. CREATE PUBLIC SELECT POLICY (Allow anyone to view active variants)
-- ============================================================================
CREATE POLICY "product_variants_public_select"
ON product_variants FOR SELECT
TO anon, authenticated
USING (
    is_active = true 
    AND EXISTS (
        SELECT 1 FROM products 
        WHERE products.id = product_variants.product_id 
        AND products.is_active = true
    )
);

-- ============================================================================
-- 4. CREATE ADMIN ALL POLICY (Allow admin to INSERT, UPDATE, DELETE)
-- ============================================================================
CREATE POLICY "product_variants_admin_all"
ON product_variants FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
);

-- ============================================================================
-- 5. GRANT PERMISSIONS
-- ============================================================================
GRANT SELECT ON product_variants TO anon;
GRANT ALL ON product_variants TO authenticated;

-- ============================================================================
-- 6. ADD COST PRICE COLUMN IF NOT EXISTS (for profit calculation)
-- ============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'product_variants' 
        AND column_name = 'cost_price'
    ) THEN
        ALTER TABLE product_variants ADD COLUMN cost_price NUMERIC DEFAULT 0;
        COMMENT ON COLUMN product_variants.cost_price IS 'Harga modal/beli untuk kalkulasi profit';
    END IF;
END $$;

-- ============================================================================
-- 7. VERIFY POLICIES
-- ============================================================================
SELECT 
    tablename, 
    policyname, 
    cmd, 
    roles::text,
    qual::text as using_expression,
    with_check::text as with_check_expression
FROM pg_policies 
WHERE schemaname = 'public' 
AND tablename = 'product_variants';
