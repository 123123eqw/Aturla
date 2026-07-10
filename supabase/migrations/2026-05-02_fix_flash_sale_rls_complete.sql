-- ============================================================================
-- MIGRATION: Fix Flash Sale RLS (Complete Fix)
-- Date: 2026-05-02
-- Problem: Admin cannot insert flash_sale_products due to missing RLS policy
-- ============================================================================

-- ============================================================================
-- 1. DROP ALL EXISTING POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "flash_sale_products_public_select" ON public.flash_sale_products;
DROP POLICY IF EXISTS "flash_sale_products_admin_all" ON public.flash_sale_products;
DROP POLICY IF EXISTS "flash_sale_products_select" ON public.flash_sale_products;
DROP POLICY IF EXISTS "flash_sale_products_insert" ON public.flash_sale_products;
DROP POLICY IF EXISTS "flash_sale_products_update" ON public.flash_sale_products;
DROP POLICY IF EXISTS "flash_sale_products_delete" ON public.flash_sale_products;

-- ============================================================================
-- 2. ENABLE RLS
-- ============================================================================
ALTER TABLE public.flash_sale_products ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. PUBLIC SELECT POLICY (Active flash sales only)
-- ============================================================================
CREATE POLICY "flash_sale_products_select"
ON public.flash_sale_products FOR SELECT
TO anon, authenticated
USING (
    is_active = true 
    AND start_time <= now() 
    AND end_time >= now()
);

-- ============================================================================
-- 4. ADMIN ALL POLICY (Support both role systems)
-- ============================================================================
CREATE POLICY "flash_sale_products_admin_all"
ON public.flash_sale_products FOR ALL
TO authenticated
USING (
    -- Check new role system (user_roles table)
    EXISTS (
        SELECT 1 FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = auth.uid() 
        AND r.name IN ('admin', 'superadmin')
    )
    OR
    -- Check old role system (profiles table)
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
)
WITH CHECK (
    -- Check new role system (user_roles table)
    EXISTS (
        SELECT 1 FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = auth.uid() 
        AND r.name IN ('admin', 'superadmin')
    )
    OR
    -- Check old role system (profiles table)
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
);

-- ============================================================================
-- 5. GRANT PERMISSIONS
-- ============================================================================
GRANT SELECT ON public.flash_sale_products TO anon;
GRANT ALL ON public.flash_sale_products TO authenticated;

-- ============================================================================
-- 6. VERIFY
-- ============================================================================
SELECT 
    tablename, 
    policyname, 
    cmd, 
    roles::text
FROM pg_policies 
WHERE schemaname = 'public' 
AND tablename = 'flash_sale_products';
