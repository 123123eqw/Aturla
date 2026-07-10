-- =============================================
-- FIX: RLS Orders untuk Guest Checkout
-- Created: April 30, 2026
-- 
-- Problem: Guest order gagal dengan error 401
--          "new row violates row-level security policy"
-- =============================================

-- =============================================
-- STEP 1: Disable then Re-enable RLS (reset)
-- =============================================
ALTER TABLE orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- =============================================
-- STEP 2: Drop ALL existing policies on orders
-- =============================================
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

-- =============================================
-- STEP 3: Create FRESH policies for guest support
-- =============================================

-- Policy: Allow ANYONE (anon + authenticated) to INSERT orders
CREATE POLICY "orders_allow_public_insert"
ON orders
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Policy: Allow ANYONE to SELECT orders (for invoice viewing)
CREATE POLICY "orders_allow_public_select"
ON orders
FOR SELECT
TO anon, authenticated
USING (true);

-- Policy: Allow ANYONE to UPDATE orders (for payment status updates)
CREATE POLICY "orders_allow_public_update"
ON orders
FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

-- =============================================
-- STEP 4: Grant permissions
-- =============================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE orders TO anon, authenticated;
-- Note: orders table uses UUID (gen_random_uuid()), no sequence needed

-- =============================================
-- STEP 5: Verify policies created
-- =============================================
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies 
WHERE tablename = 'orders';
