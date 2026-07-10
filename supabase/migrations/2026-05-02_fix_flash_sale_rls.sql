-- ============================================================================
-- MIGRATION: Fix Flash Sale RLS Policies
-- Date: 2026-05-02
-- ============================================================================
-- Problem: Flash sale RLS policies might not work correctly with new user_roles system
-- ============================================================================

-- ============================================================================
-- 1. DROP EXISTING POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "flash_sale_products_public_select" ON public.flash_sale_products;
DROP POLICY IF EXISTS "flash_sale_products_admin_all" ON public.flash_sale_products;

-- ============================================================================
-- 2. RECREATE POLICIES WITH CORRECT CHECK
-- ============================================================================

-- Public can view active flash sales (during active period)
CREATE POLICY "flash_sale_products_public_select"
ON public.flash_sale_products FOR SELECT
TO anon, authenticated
USING (
    is_active = true 
    AND start_time <= now() 
    AND end_time >= now()
);

-- Admin can do everything (using user_roles table)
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
-- 3. GRANT PERMISSIONS
-- ============================================================================

GRANT SELECT ON public.flash_sale_products TO anon;
GRANT ALL ON public.flash_sale_products TO authenticated;

-- ============================================================================
-- 4. ADD TO REALTIME IF NOT EXISTS
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' 
        AND schemaname = 'public'
        AND tablename = 'flash_sale_products'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE flash_sale_products;
    END IF;
END $$;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
SELECT 'Flash sale RLS policies fixed successfully!' as result;
