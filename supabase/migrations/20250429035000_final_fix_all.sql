-- =============================================
-- FINAL FIX: Wishlists + Admin RLS + All Issues
-- Created: April 29, 2026
-- =============================================

-- =============================================
-- STEP 1: Create Wishlists Table (if not exists)
-- =============================================
CREATE TABLE IF NOT EXISTS wishlists (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, product_id)
);

-- Drop indexes if exist, then recreate
DROP INDEX IF EXISTS idx_wishlists_user_id;
DROP INDEX IF EXISTS idx_wishlists_product_id;
CREATE INDEX idx_wishlists_user_id ON wishlists(user_id);
CREATE INDEX idx_wishlists_product_id ON wishlists(product_id);

-- Enable RLS
ALTER TABLE wishlists ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "wishlist_select" ON wishlists;
DROP POLICY IF EXISTS "wishlist_insert" ON wishlists;
DROP POLICY IF EXISTS "wishlist_delete" ON wishlists;
DROP POLICY IF EXISTS "Users can view own wishlist" ON wishlists;
DROP POLICY IF EXISTS "Users can add to wishlist" ON wishlists;
DROP POLICY IF EXISTS "Users can remove from wishlist" ON wishlists;

-- Create policies
CREATE POLICY "wishlist_select" ON wishlists FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "wishlist_insert" ON wishlists FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "wishlist_delete" ON wishlists FOR DELETE TO authenticated USING (user_id = auth.uid());

-- =============================================
-- STEP 2: Fix Admin RLS for Profiles
-- =============================================

-- Helper function
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop conflicting policies
DROP POLICY IF EXISTS "admin_view_all_profiles" ON profiles;
DROP POLICY IF EXISTS "admin_profiles_all" ON profiles;

-- Admin can view ALL profiles
CREATE POLICY "admin_view_all_profiles"
ON profiles FOR SELECT
TO authenticated
USING (is_admin());

-- =============================================
-- STEP 3: Fix Admin RLS for Orders
-- =============================================
DROP POLICY IF EXISTS "admin_view_all_orders" ON orders;
DROP POLICY IF EXISTS "admin_orders_all" ON orders;

CREATE POLICY "admin_view_all_orders"
ON orders FOR SELECT
TO authenticated
USING (is_admin());

-- =============================================
-- STEP 4: Ensure Public can create orders
-- =============================================
DROP POLICY IF EXISTS "allow_public_insert_orders" ON orders;
CREATE POLICY "allow_public_insert_orders"
ON orders FOR INSERT TO anon, authenticated WITH CHECK (true);

-- =============================================
-- STEP 5: Fix handle_new_user trigger
-- =============================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, role)
  VALUES (
    NEW.id, NEW.email,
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
  AFTER INSERT ON auth.users FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- =============================================
-- STEP 6: Create missing profiles for existing users
-- =============================================
INSERT INTO profiles (id, email, name, role)
SELECT 
  au.id, au.email,
  COALESCE(au.raw_user_meta_data->>'name', split_part(au.email, '@', 1)),
  'user'
FROM auth.users au
LEFT JOIN profiles p ON au.id = p.id
WHERE p.id IS NULL
ON CONFLICT (id) DO NOTHING;

-- =============================================
-- STEP 7: Grant Permissions
-- =============================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE wishlists TO authenticated;
GRANT ALL ON TABLE profiles TO anon, authenticated;
GRANT ALL ON TABLE orders TO anon, authenticated;

-- =============================================
-- DONE!
-- =============================================
SELECT 
  'Fix complete!' as status,
  (SELECT COUNT(*) FROM profiles) as total_profiles,
  (SELECT COUNT(*) FROM wishlists) as total_wishlists;
