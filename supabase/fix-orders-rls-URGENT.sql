-- ============================================
-- URGENT FIX: ORDERS TABLE RLS POLICY
-- Run this in Supabase SQL Editor immediately
-- ============================================

-- Step 1: Enable RLS on orders table
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Step 2: Drop ALL existing policies to avoid conflicts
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
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON orders;
DROP POLICY IF EXISTS "Enable read access for all users" ON orders;

-- Step 3: Create fresh policies that allow ALL operations
-- Policy for INSERT (required for checkout)
CREATE POLICY "allow_public_insert_orders"
ON orders
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Policy for SELECT (required for viewing invoice)
CREATE POLICY "allow_public_select_orders"
ON orders
FOR SELECT
TO anon, authenticated
USING (true);

-- Policy for UPDATE (required for payment updates)
CREATE POLICY "allow_public_update_orders"
ON orders
FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

-- Step 4: Force RLS refresh
ALTER TABLE orders FORCE ROW LEVEL SECURITY;

-- Step 5: Verify policies are created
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
