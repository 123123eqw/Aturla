-- =============================================
-- BRUTE FORCE RLS FIX - April 29, 2026
-- =============================================

-- =============================================
-- 1. Drop ALL existing policies
-- =============================================
DO $$
DECLARE
  r RECORD;
BEGIN
  -- Drop all policies on warranties
  FOR r IN (SELECT policyname FROM pg_policies WHERE tablename = 'warranties') LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON warranties', r.policyname);
  END LOOP;
  
  -- Drop all policies on profiles
  FOR r IN (SELECT policyname FROM pg_policies WHERE tablename = 'profiles') LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON profiles', r.policyname);
  END LOOP;
  
  -- Drop all policies on orders
  FOR r IN (SELECT policyname FROM pg_policies WHERE tablename = 'orders') LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON orders', r.policyname);
  END LOOP;
  
  -- Drop all policies on wishlists
  FOR r IN (SELECT policyname FROM pg_policies WHERE tablename = 'wishlists') LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON wishlists', r.policyname);
  END LOOP;
END $$;

-- =============================================
-- 2. Ensure is_admin function works
-- =============================================
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
DECLARE
  v_role TEXT;
BEGIN
  SELECT role INTO v_role FROM profiles WHERE id = auth.uid();
  RETURN COALESCE(v_role = 'admin', false);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- 3. Create FRESH policies for PROFILES
-- =============================================
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Allow user to see own profile
CREATE POLICY "profiles_user_own"
ON profiles FOR SELECT TO authenticated
USING (auth.uid() = id);

-- Allow user to update own profile  
CREATE POLICY "profiles_user_update"
ON profiles FOR UPDATE TO authenticated
USING (auth.uid() = id);

-- Allow admin to see ALL profiles (MOST IMPORTANT!)
CREATE POLICY "profiles_admin_all"
ON profiles FOR ALL TO authenticated
USING (is_admin());

-- Allow public insert during signup
CREATE POLICY "profiles_public_insert"
ON profiles FOR INSERT TO public, anon, authenticated
WITH CHECK (true);

-- =============================================
-- 4. Create FRESH policies for WARRANTIES
-- =============================================
ALTER TABLE warranties DISABLE ROW LEVEL SECURITY;
ALTER TABLE warranties ENABLE ROW LEVEL SECURITY;

-- User see own warranties
CREATE POLICY "warranties_user_select"
ON warranties FOR SELECT TO authenticated
USING (auth.uid() = user_id);

-- Admin see ALL warranties
CREATE POLICY "warranties_admin_all"
ON warranties FOR ALL TO authenticated
USING (is_admin());

-- =============================================
-- 5. Create FRESH policies for ORDERS
-- =============================================
ALTER TABLE orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Allow public insert (guest checkout)
CREATE POLICY "orders_public_insert"
ON orders FOR INSERT TO anon, authenticated
WITH CHECK (true);

-- User see own orders
CREATE POLICY "orders_user_select"
ON orders FOR SELECT TO authenticated
USING (auth.uid() = user_id OR 
       customer_email = (SELECT email FROM profiles WHERE id = auth.uid()));

-- Admin see ALL orders
CREATE POLICY "orders_admin_all"
ON orders FOR ALL TO authenticated
USING (is_admin());

-- =============================================
-- 6. Create FRESH policies for WISHLISTS
-- =============================================
ALTER TABLE wishlists DISABLE ROW LEVEL SECURITY;
ALTER TABLE wishlists ENABLE ROW LEVEL SECURITY;

-- User own wishlists
CREATE POLICY "wishlists_user_all"
ON wishlists FOR ALL TO authenticated
USING (auth.uid() = user_id);

-- Admin see all
CREATE POLICY "wishlists_admin_all"
ON wishlists FOR ALL TO authenticated
USING (is_admin());

-- =============================================
-- 7. Fix handle_new_user trigger
-- =============================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, role)
  VALUES (
    NEW.id, 
    NEW.email, 
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    'user'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- =============================================
-- 8. Ensure admin user exists and has admin role
-- =============================================
-- Check if current user is admin
DO $$
DECLARE
  v_current_user UUID;
BEGIN
  v_current_user := auth.uid();
  
  -- Update current user to admin if not already
  UPDATE profiles SET role = 'admin' WHERE id = v_current_user AND role != 'admin';
  
  -- If no rows updated, maybe profile doesn't exist
  IF NOT FOUND THEN
    -- Create profile for current user as admin
    INSERT INTO profiles (id, email, name, role)
    SELECT id, email, COALESCE(raw_user_meta_data->>'name', split_part(email, '@', 1)), 'admin'
    FROM auth.users WHERE id = v_current_user
    ON CONFLICT (id) DO UPDATE SET role = 'admin';
  END IF;
END $$;

-- =============================================
-- 9. Create missing profiles for all users
-- =============================================
INSERT INTO profiles (id, email, name, role)
SELECT au.id, au.email, COALESCE(au.raw_user_meta_data->>'name', split_part(au.email, '@', 1)), 'user'
FROM auth.users au
LEFT JOIN profiles p ON au.id = p.id
WHERE p.id IS NULL
ON CONFLICT (id) DO NOTHING;

-- =============================================
-- DONE - Test queries:
-- SELECT * FROM profiles; -- Should show all users
-- SELECT * FROM warranties; -- Should show all warranties
-- =============================================
SELECT 'RLS policies completely reset and recreated!' as status;
