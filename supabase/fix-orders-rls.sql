-- ============================================
-- FIX ORDERS TABLE RLS POLICY FOR GUEST CHECKOUT
-- Run this ENTIRE script in Supabase SQL Editor
-- ============================================

-- ============================================
-- STEP 1: ENABLE RLS (if not already enabled)
-- ============================================
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- ============================================
-- STEP 2: DROP ALL EXISTING POLICIES
-- ============================================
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

-- ============================================
-- STEP 3: CREATE NEW POLICIES FOR GUEST CHECKOUT
-- ============================================

-- Policy 1: Allow anyone (including anonymous/guest) to INSERT orders
-- This is required for guest checkout without login
CREATE POLICY "allow_public_insert_orders"
ON orders
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Policy 2: Allow anyone to SELECT/READ orders (for invoice page)
-- This allows viewing order details by invoice_code
CREATE POLICY "allow_public_select_orders"
ON orders
FOR SELECT
TO anon, authenticated
USING (true);

-- Policy 3: Allow anyone to UPDATE orders (for status updates, payment proof)
-- This allows updating order status and uploading payment proof
CREATE POLICY "allow_public_update_orders"
ON orders
FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

-- ============================================
-- STEP 4: VERIFY POLICIES ARE CREATED
-- ============================================
-- Run this query to verify:
-- SELECT policyname, cmd, roles FROM pg_policies WHERE tablename = 'orders';

-- ============================================
-- EXPECTED OUTPUT:
-- ============================================
-- policyname                    | cmd    | roles
-- ------------------------------|--------|------------------
-- allow_public_insert_orders    | INSERT | {anon,authenticated}
-- allow_public_select_orders    | SELECT | {anon,authenticated}
-- allow_public_update_orders    | UPDATE | {anon,authenticated}

-- ============================================
-- SECURITY NOTES:
-- ============================================
-- 1. RLS is ENABLED (secure)
-- 2. Guest users (anon) can create orders (guest checkout)
-- 3. Anyone can view orders (for invoice lookup)
-- 4. Anyone can update orders (for payment status)
-- 5. For production, consider adding validation:
--    - Limit updates to specific fields
--    - Add rate limiting at application level
--    - Log suspicious activity

-- ============================================
-- DONE! Test your checkout now.
-- ============================================
