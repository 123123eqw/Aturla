-- ============================================================================
-- MIGRATION: Fix Products Admin RLS Policy
-- Date: 2026-05-02
-- Problem: Admin cannot insert products due to missing RLS policy
-- Error: new row violates row-level security policy for table "products"
-- ============================================================================

-- ============================================================================
-- 1. ENABLE RLS ON PRODUCTS TABLE
-- ============================================================================
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2. DROP EXISTING POLICIES IF ANY
-- ============================================================================
DROP POLICY IF EXISTS "Products are viewable by everyone" ON products;
DROP POLICY IF EXISTS "allow_public_read_products" ON products;
DROP POLICY IF EXISTS "allow_admin_manage_products" ON products;
DROP POLICY IF EXISTS "products_public_select" ON products;
DROP POLICY IF EXISTS "products_admin_all" ON products;

-- ============================================================================
-- 3. CREATE PUBLIC SELECT POLICY (Allow anyone to view active products)
-- ============================================================================
CREATE POLICY "products_public_select"
ON products FOR SELECT
TO anon, authenticated
USING (is_active = true);

-- ============================================================================
-- 4. CREATE ADMIN ALL POLICY (Allow admin to INSERT, UPDATE, DELETE)
-- ============================================================================
CREATE POLICY "products_admin_all"
ON products FOR ALL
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
GRANT SELECT ON products TO anon;
GRANT ALL ON products TO authenticated;

-- ============================================================================
-- 6. VERIFY POLICIES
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
AND tablename = 'products';
