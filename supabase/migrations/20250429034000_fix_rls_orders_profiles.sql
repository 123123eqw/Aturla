-- =============================================
-- CRITICAL FIX: RLS Policy for Orders & Profiles
-- Created: April 29, 2026
-- 
-- Problem: User login tapi tetap 403 Forbidden
--          - Orders: violates RLS policy
--          - Profiles: 403/406 errors
--          - handle_new_user() trigger tidak berjalan
-- =============================================

-- =============================================
-- STEP 1: FIX ORDERS RLS - Allow public insert
-- =============================================

-- Enable RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Drop all existing policies
DROP POLICY IF EXISTS "Anyone can create orders" ON orders;
DROP POLICY IF EXISTS "Anyone can view orders by invoice code" ON orders;
DROP POLICY IF EXISTS "Anyone can update orders" ON orders;
DROP POLICY IF EXISTS "Users can view own orders" ON orders;
DROP POLICY IF EXISTS "Users can create orders" ON orders;
DROP POLICY IF EXISTS "Admin can manage orders" ON orders;
DROP POLICY IF EXISTS "allow insert" ON orders;
DROP POLICY IF EXISTS "allow public insert orders" ON orders;
DROP POLICY IF EXISTS "allow public read orders" ON orders;
DROP POLICY IF EXISTS "allow public update orders" ON orders;
DROP POLICY IF EXISTS "allow_public_insert_orders" ON orders;
DROP POLICY IF EXISTS "allow_public_select_orders" ON orders;
DROP POLICY IF EXISTS "allow_public_update_orders" ON orders;

-- Policy 1: Allow anyone to INSERT orders (guest checkout support)
CREATE POLICY "allow_public_insert_orders"
ON orders
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Policy 2: Allow anyone to SELECT orders (for invoice viewing)
CREATE POLICY "allow_public_select_orders"
ON orders
FOR SELECT
TO anon, authenticated
USING (true);

-- Policy 3: Allow anyone to UPDATE orders (payment updates)
CREATE POLICY "allow_public_update_orders"
ON orders
FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

-- =============================================
-- STEP 2: FIX PROFILES RLS & Auto-create
-- =============================================

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
DROP POLICY IF EXISTS "Admin can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Admin can update all profiles" ON profiles;
DROP POLICY IF EXISTS "Allow public insert profiles" ON profiles;
DROP POLICY IF EXISTS "Allow public select profiles" ON profiles;
DROP POLICY IF EXISTS "Allow public update profiles" ON profiles;

-- Helper function untuk cek admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Policy 1: Anyone can INSERT profile (auto-create on signup)
CREATE POLICY "allow_public_insert_profiles"
ON profiles
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Policy 2: Users can view own profile
CREATE POLICY "users_view_own_profile"
ON profiles
FOR SELECT
TO authenticated
USING (id = auth.uid() OR is_admin());

-- Policy 3: Users can update own profile
CREATE POLICY "users_update_own_profile"
ON profiles
FOR UPDATE
TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- Policy 4: Admin full access
CREATE POLICY "admin_full_access_profiles"
ON profiles
FOR ALL
TO authenticated
USING (is_admin());

-- =============================================
-- STEP 3: FIX handle_new_user() Trigger
-- =============================================

-- Fix trigger function untuk auto-create profile
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  -- Insert profile dengan error handling
  BEGIN
    INSERT INTO public.profiles (id, email, name, role, avatar_url)
    VALUES (
      NEW.id,
      NEW.email,
      COALESCE(
        NEW.raw_user_meta_data->>'name', 
        NEW.raw_user_meta_data->>'full_name', 
        split_part(NEW.email, '@', 1)
      ),
      'user',
      COALESCE(
        NEW.raw_user_meta_data->>'avatar_url', 
        NEW.raw_user_meta_data->>'picture'
      )
    )
    ON CONFLICT (id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Error creating profile for user %: %', NEW.id, SQLERRM;
  END;
  
  -- Create wallet (jika tabel ada)
  BEGIN
    INSERT INTO public.wallets (user_id, balance)
    VALUES (NEW.id, 0)
    ON CONFLICT (user_id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    NULL; -- Ignore if wallets table doesn't exist
  END;
  
  -- Create coin balance (jika tabel ada)
  BEGIN
    INSERT INTO public.user_coins (user_id, balance, reserved)
    VALUES (NEW.id, 0, 0)
    ON CONFLICT (user_id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    NULL; -- Ignore if user_coins table doesn't exist
  END;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- =============================================
-- STEP 4: Create missing profiles for existing users
-- =============================================

INSERT INTO profiles (id, email, name, role)
SELECT 
  au.id,
  au.email,
  COALESCE(
    au.raw_user_meta_data->>'name', 
    au.raw_user_meta_data->>'full_name', 
    split_part(au.email, '@', 1)
  ),
  'user'
FROM auth.users au
LEFT JOIN profiles p ON au.id = p.id
WHERE p.id IS NULL
ON CONFLICT (id) DO NOTHING;

-- =============================================
-- STEP 5: Grant necessary permissions
-- =============================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE orders TO anon, authenticated;
GRANT ALL ON TABLE profiles TO anon, authenticated;

-- =============================================
-- STEP 6: Verify
-- =============================================
SELECT 
  'Orders policies:' as check_type,
  COUNT(*) as policy_count
FROM pg_policies WHERE tablename = 'orders'
UNION ALL
SELECT 
  'Profiles policies:',
  COUNT(*)
FROM pg_policies WHERE tablename = 'profiles';
