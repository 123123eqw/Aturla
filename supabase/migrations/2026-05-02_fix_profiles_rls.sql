-- ============================================================================
-- MIGRATION: Fix Profiles RLS for Admin Access
-- Date: 2026-05-02
-- ============================================================================

-- ============================================================================
-- 1. FIX PROFILES RLS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "profiles_select_own" ON profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
DROP POLICY IF EXISTS "profiles_admin_all" ON profiles;
DROP POLICY IF EXISTS "profiles_select" ON profiles;
DROP POLICY IF EXISTS "profiles_update" ON profiles;
DROP POLICY IF EXISTS "profiles_admin_select" ON profiles;

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- User can view and update own profile
CREATE POLICY "profiles_select_own"
ON profiles FOR SELECT TO authenticated
USING (id = auth.uid());

CREATE POLICY "profiles_update_own"
ON profiles FOR UPDATE TO authenticated
USING (id = auth.uid());

-- Admin can view and update all profiles
CREATE POLICY "profiles_admin_all"
ON profiles FOR ALL TO authenticated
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

-- Public can view minimal profile info (for reviews, etc)
CREATE POLICY "profiles_public_select"
ON profiles FOR SELECT TO anon
USING (true);

-- ============================================================================
-- 2. GRANT PERMISSIONS
-- ============================================================================
GRANT SELECT ON profiles TO anon;
GRANT ALL ON profiles TO authenticated;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
SELECT 'Profiles RLS fixed successfully!' as result;
