-- =============================================
-- FIX ALL 406 ERRORS - April 30, 2026
-- Cara pakai: Copy semua isi file ini ke SQL Editor di Supabase Dashboard
-- =============================================

-- =============================================
-- 1. FIX WISHLISTS TABLE & RLS
-- =============================================

-- Create wishlists table if not exists
CREATE TABLE IF NOT EXISTS wishlists (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, product_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_wishlists_user_id ON wishlists(user_id);
CREATE INDEX IF NOT EXISTS idx_wishlists_product_id ON wishlists(product_id);
CREATE INDEX IF NOT EXISTS idx_wishlists_created_at ON wishlists(created_at DESC);

-- Enable RLS
ALTER TABLE wishlists ENABLE ROW LEVEL SECURITY;

-- Drop all existing policies
DROP POLICY IF EXISTS "wishlists_user_select" ON wishlists;
DROP POLICY IF EXISTS "wishlists_user_insert" ON wishlists;
DROP POLICY IF EXISTS "wishlists_user_delete" ON wishlists;
DROP POLICY IF EXISTS "wishlists_user_all" ON wishlists;
DROP POLICY IF EXISTS "wishlists_admin_all" ON wishlists;
DROP POLICY IF EXISTS "wishlist_select" ON wishlists;
DROP POLICY IF EXISTS "wishlist_insert" ON wishlists;
DROP POLICY IF EXISTS "wishlist_delete" ON wishlists;
DROP POLICY IF EXISTS "Users can view own wishlist" ON wishlists;
DROP POLICY IF EXISTS "Users can add to wishlist" ON wishlists;
DROP POLICY IF EXISTS "Users can remove from wishlist" ON wishlists;
DROP POLICY IF EXISTS "Users can view their own wishlist" ON wishlists;
DROP POLICY IF EXISTS "Users can add items to their wishlist" ON wishlists;

-- Create FRESH policies (simplified)
CREATE POLICY "wishlists_user_all"
ON wishlists FOR ALL TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "wishlists_admin_all"
ON wishlists FOR ALL TO authenticated
USING (is_admin());

-- Grant permissions
GRANT ALL ON TABLE wishlists TO authenticated;
GRANT ALL ON TABLE wishlists TO anon;

-- =============================================
-- 2. FIX VOUCHERS TABLE & RLS (if exists)
-- =============================================

-- Fix vouchers RLS if table exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'vouchers') THEN
    ALTER TABLE vouchers ENABLE ROW LEVEL SECURITY;
    
    DROP POLICY IF EXISTS "vouchers_select" ON vouchers;
    DROP POLICY IF EXISTS "vouchers_insert" ON vouchers;
    DROP POLICY IF EXISTS "vouchers_update" ON vouchers;
    DROP POLICY IF EXISTS "vouchers_delete" ON vouchers;
    
    CREATE POLICY "vouchers_select" ON vouchers FOR SELECT TO authenticated USING (true);
    CREATE POLICY "vouchers_admin" ON vouchers FOR ALL TO authenticated USING (is_admin());
    
    GRANT ALL ON TABLE vouchers TO authenticated;
  END IF;
END $$;

-- =============================================
-- 3. FIX USER_ROLES TABLE & RLS
-- =============================================

-- Create user_roles table if not exists
CREATE TABLE IF NOT EXISTS user_roles (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, role_id)
);

-- Enable RLS
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "user_roles_select" ON user_roles;
DROP POLICY IF EXISTS "user_roles_admin" ON user_roles;

-- Create policies
CREATE POLICY "user_roles_select"
ON user_roles FOR SELECT TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "user_roles_admin"
ON user_roles FOR ALL TO authenticated
USING (is_admin());

-- Grant permissions
GRANT ALL ON TABLE user_roles TO authenticated;

-- =============================================
-- 4. ADD WISHLISTS TO REALTIME
-- =============================================

-- Add wishlists to realtime publication
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND schemaname = 'public' 
    AND tablename = 'wishlists'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.wishlists;
  END IF;
END $$;

-- =============================================
-- 5. CREATE/UPDATE HELPER FUNCTION is_admin()
-- =============================================

-- Create is_admin function if not exists
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = auth.uid()
    AND r.name = 'admin'
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- 6. FIX ORDERS RLS FOR GUEST ACCESS
-- =============================================

-- Disable then re-enable RLS (reset)
ALTER TABLE orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Drop ALL existing policies on orders
DROP POLICY IF EXISTS "allow_public_insert_orders" ON orders;
DROP POLICY IF EXISTS "allow_public_select_orders" ON orders;
DROP POLICY IF EXISTS "allow_public_update_orders" ON orders;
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
DROP POLICY IF EXISTS "orders_user_select" ON orders;
DROP POLICY IF EXISTS "orders_guest_select" ON orders;
DROP POLICY IF EXISTS "orders_user_insert" ON orders;
DROP POLICY IF EXISTS "orders_admin_all" ON orders;

-- Create FRESH policies for guest support (simplified)
DROP POLICY IF EXISTS "orders_allow_public_insert" ON orders;
CREATE POLICY "orders_allow_public_insert"
ON orders
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "orders_allow_public_select" ON orders;
CREATE POLICY "orders_allow_public_select"
ON orders
FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "orders_allow_public_update" ON orders;
CREATE POLICY "orders_allow_public_update"
ON orders
FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

-- Grant permissions
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE orders TO anon, authenticated;

-- =============================================
-- VERIFICATION
-- =============================================
SELECT 
  'Fix Complete!' as status,
  (SELECT COUNT(*) FROM pg_policies WHERE tablename = 'wishlists') as wishlist_policies,
  (SELECT COUNT(*) FROM pg_policies WHERE tablename = 'orders') as order_policies,
  (SELECT COUNT(*) FROM pg_policies WHERE tablename = 'user_roles') as user_roles_policies;
