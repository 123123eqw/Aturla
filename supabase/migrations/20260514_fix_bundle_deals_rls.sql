-- ============================================================================
-- MIGRATION: Fix Bundle Deals RLS Policy
-- Date: 2026-05-14
-- Problem: Admin cannot insert bundle_deals due to missing RLS policy
-- Error: new row violates row-level security policy for table "bundle_deals"
-- ============================================================================

-- ============================================================================
-- 1. DROP EXISTING POLICIES (safe - won't error if they don't exist)
-- ============================================================================
DROP POLICY IF EXISTS "bundle_deals_public_read" ON public.bundle_deals;
DROP POLICY IF EXISTS "bundle_deals_admin_insert" ON public.bundle_deals;
DROP POLICY IF EXISTS "bundle_deals_admin_update" ON public.bundle_deals;
DROP POLICY IF EXISTS "bundle_deals_admin_delete" ON public.bundle_deals;
DROP POLICY IF EXISTS "bundle_deals_admin_all" ON public.bundle_deals;

-- ============================================================================
-- 2. ENSURE RLS IS ENABLED
-- ============================================================================
ALTER TABLE public.bundle_deals ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. PUBLIC READ POLICY (anyone can see active bundles)
-- ============================================================================
CREATE POLICY "bundle_deals_public_read" ON public.bundle_deals
  FOR SELECT TO anon, authenticated
  USING (is_active = true OR EXISTS (
    SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'
  ));

-- ============================================================================
-- 4. ADMIN INSERT POLICY
-- ============================================================================
CREATE POLICY "bundle_deals_admin_insert" ON public.bundle_deals
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'
  ));

-- ============================================================================
-- 5. ADMIN UPDATE POLICY
-- ============================================================================
CREATE POLICY "bundle_deals_admin_update" ON public.bundle_deals
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'
  ));

-- ============================================================================
-- 6. ADMIN DELETE POLICY
-- ============================================================================
CREATE POLICY "bundle_deals_admin_delete" ON public.bundle_deals
  FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'admin'
  ));

-- ============================================================================
-- 7. GRANT PERMISSIONS TO ROLES
-- ============================================================================
GRANT SELECT ON public.bundle_deals TO anon;
GRANT SELECT ON public.bundle_deals TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bundle_deals TO service_role;
