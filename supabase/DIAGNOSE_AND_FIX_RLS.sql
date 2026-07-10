-- ============================================================
-- DIAGNOSE & FIX RLS — Paste this in Supabase SQL Editor
-- ============================================================

-- STEP 1: See ALL current policies on pro_subscriptions
SELECT 
    policyname,
    cmd,
    roles,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'pro_subscriptions'
ORDER BY policyname;

-- STEP 2: Check if RLS is enabled
SELECT 
    relname as table_name,
    relrowsecurity as rls_enabled,
    relforcerowsecurity as rls_forced
FROM pg_class 
WHERE relname = 'pro_subscriptions';

-- STEP 3: Verify the row exists (as superuser, bypasses RLS)
SELECT user_id, plan, status, expires_at, expires_at > NOW() as valid
FROM pro_subscriptions;

-- STEP 4: NUCLEAR FIX — drop ALL policies and recreate the one that matters
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN 
        SELECT policyname FROM pg_policies WHERE tablename = 'pro_subscriptions'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON pro_subscriptions', pol.policyname);
    END LOOP;
END $$;

-- STEP 5: Recreate clean policies
-- Users can read their own row
CREATE POLICY "pro_sub_user_select"
    ON pro_subscriptions FOR SELECT TO authenticated
    USING (user_id = auth.uid());

-- Users can insert their own row  
CREATE POLICY "pro_sub_user_insert"
    ON pro_subscriptions FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid());

-- Users can update their own row
CREATE POLICY "pro_sub_user_update"
    ON pro_subscriptions FOR UPDATE TO authenticated
    USING (user_id = auth.uid());

-- Service role has full access
CREATE POLICY "pro_sub_service_all"
    ON pro_subscriptions FOR ALL TO service_role
    USING (true) WITH CHECK (true);

-- STEP 6: Also grant anon role read (needed for PostgREST)
GRANT SELECT ON pro_subscriptions TO authenticated;
GRANT INSERT, UPDATE ON pro_subscriptions TO authenticated;
GRANT ALL ON pro_subscriptions TO service_role;

-- STEP 7: Confirm policies are now correct
SELECT policyname, cmd, roles
FROM pg_policies 
WHERE tablename = 'pro_subscriptions'
ORDER BY policyname;

-- STEP 8: Test — simulate what the user query does
-- This should return the active row for user 3001fb4c-0636-4440-baca-210f6ffc375e
SELECT *
FROM pro_subscriptions
WHERE user_id = '3001fb4c-0636-4440-baca-210f6ffc375e'
  AND status = 'active'
  AND expires_at > NOW();
