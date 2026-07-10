-- ============================================================================
-- MIGRATION: Fix All RLS Issues
-- Date: 2026-05-02
-- ============================================================================

-- ============================================================================
-- 1. FIX FLASH SALE RLS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "flash_sale_products_public_select" ON public.flash_sale_products;
DROP POLICY IF EXISTS "flash_sale_products_admin_all" ON public.flash_sale_products;
DROP POLICY IF EXISTS "flash_sale_products_select" ON public.flash_sale_products;
DROP POLICY IF EXISTS "flash_sale_products_insert" ON public.flash_sale_products;
DROP POLICY IF EXISTS "flash_sale_products_update" ON public.flash_sale_products;
DROP POLICY IF EXISTS "flash_sale_products_delete" ON public.flash_sale_products;

-- Enable RLS
ALTER TABLE public.flash_sale_products ENABLE ROW LEVEL SECURITY;

-- Public can view active flash sales
CREATE POLICY "flash_sale_products_select"
ON public.flash_sale_products FOR SELECT
TO anon, authenticated
USING (
    is_active = true 
    AND start_time <= now() 
    AND end_time >= now()
);

-- Admin can do everything
CREATE POLICY "flash_sale_products_admin_all"
ON public.flash_sale_products FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = auth.uid() 
        AND r.name = 'admin'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = auth.uid() 
        AND r.name = 'admin'
    )
);

-- ============================================================================
-- 2. FIX WARRANTIES RLS POLICIES (jika belum)
-- ============================================================================
DROP POLICY IF EXISTS "Users can view own warranties" ON warranties;
DROP POLICY IF EXISTS "Admin can manage all warranties" ON warranties;
DROP POLICY IF EXISTS "warranties_user_select" ON warranties;
DROP POLICY IF EXISTS "warranties_admin_all" ON warranties;

-- Enable RLS
ALTER TABLE warranties ENABLE ROW LEVEL SECURITY;

-- User can view own warranties
CREATE POLICY "warranties_user_select"
ON warranties FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- Admin can manage all warranties
CREATE POLICY "warranties_admin_all"
ON warranties FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = auth.uid() 
        AND r.name = 'admin'
    )
);

-- ============================================================================
-- 3. FIX BANNERS RLS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "banners_select" ON banners;
DROP POLICY IF EXISTS "banners_admin_all" ON banners;

-- Enable RLS
ALTER TABLE banners ENABLE ROW LEVEL SECURITY;

-- Public can view active banners
CREATE POLICY "banners_select"
ON banners FOR SELECT
TO anon, authenticated
USING (is_active = true);

-- Admin can manage all
CREATE POLICY "banners_admin_all"
ON banners FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = auth.uid() 
        AND r.name = 'admin'
    )
)
WITH CHECK (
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
GRANT SELECT ON flash_sale_products TO anon;
GRANT ALL ON flash_sale_products TO authenticated;
GRANT SELECT ON warranties TO anon;
GRANT ALL ON warranties TO authenticated;
GRANT SELECT ON banners TO anon;
GRANT ALL ON banners TO authenticated;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
SELECT 'All RLS policies fixed successfully!' as result;
