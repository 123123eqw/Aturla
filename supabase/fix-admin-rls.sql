-- ============================================
-- FIX ADMIN PANEL RLS POLICIES
-- Run this ENTIRE script in Supabase SQL Editor
-- ============================================

-- ============================================
-- PRODUCTS TABLE
-- ============================================
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_public_read_products" ON products;
DROP POLICY IF EXISTS "allow_admin_manage_products" ON products;

-- Allow anyone to read products (for storefront)
CREATE POLICY "allow_public_read_products"
ON products
FOR SELECT
TO anon, authenticated
USING (true);

-- Allow admin to insert/update/delete products
CREATE POLICY "allow_admin_manage_products"
ON products
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- ============================================
-- PRODUCT VARIANTS TABLE
-- ============================================

-- Create product_variants table if not exists
CREATE TABLE IF NOT EXISTS product_variants (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price NUMERIC(12,2) NOT NULL DEFAULT 0,
  stock INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for product_variants
CREATE INDEX IF NOT EXISTS idx_product_variants_product_id ON product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_product_variants_is_active ON product_variants(is_active);

ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_public_read_variants" ON product_variants;
DROP POLICY IF EXISTS "allow_admin_manage_variants" ON product_variants;

-- Allow anyone to read variants
CREATE POLICY "allow_public_read_variants"
ON product_variants
FOR SELECT
TO anon, authenticated
USING (true);

-- Allow admin to manage variants
CREATE POLICY "allow_admin_manage_variants"
ON product_variants
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- ============================================
-- ORDERS TABLE
-- ============================================
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_public_insert_orders" ON orders;
DROP POLICY IF EXISTS "allow_public_select_orders" ON orders;
DROP POLICY IF EXISTS "allow_public_update_orders" ON orders;

-- Allow anyone to insert orders (guest checkout)
CREATE POLICY "allow_public_insert_orders"
ON orders
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Allow anyone to read orders (invoice lookup)
CREATE POLICY "allow_public_select_orders"
ON orders
FOR SELECT
TO anon, authenticated
USING (true);

-- Allow anyone to update orders (payment status)
CREATE POLICY "allow_public_update_orders"
ON orders
FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

-- ============================================
-- VOUCHERS TABLE
-- ============================================

-- Add commission_percent column if not exists
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'vouchers' AND column_name = 'commission_percent'
  ) THEN
    ALTER TABLE vouchers ADD COLUMN commission_percent NUMERIC DEFAULT 0;
  END IF;
END $$;

ALTER TABLE vouchers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_public_read_vouchers" ON vouchers;
DROP POLICY IF EXISTS "allow_admin_manage_vouchers" ON vouchers;
DROP POLICY IF EXISTS "allow_public_update_voucher_usage" ON vouchers;

-- Allow anyone to read active vouchers (for validation)
CREATE POLICY "allow_public_read_vouchers"
ON vouchers
FOR SELECT
TO anon, authenticated
USING (true);

-- Allow admin to manage vouchers
CREATE POLICY "allow_admin_manage_vouchers"
ON vouchers
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- Allow anyone to update voucher usage count (when applying voucher)
CREATE POLICY "allow_public_update_voucher_usage"
ON vouchers
FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

-- Allow authenticated users to insert their own affiliate vouchers
DROP POLICY IF EXISTS "allow_user_insert_own_voucher" ON vouchers;
CREATE POLICY "allow_user_insert_own_voucher"
ON vouchers
FOR INSERT
TO authenticated
WITH CHECK (affiliate_user_id = auth.uid());

-- ============================================
-- PROFILES TABLE
-- ============================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_users_read_own_profile" ON profiles;
DROP POLICY IF EXISTS "allow_users_update_own_profile" ON profiles;
DROP POLICY IF EXISTS "allow_admin_read_all_profiles" ON profiles;
DROP POLICY IF EXISTS "allow_admin_update_profiles" ON profiles;

-- Allow users to read their own profile
CREATE POLICY "allow_users_read_own_profile"
ON profiles
FOR SELECT
TO authenticated
USING (auth.uid() = id);

-- Allow users to update their own profile
CREATE POLICY "allow_users_update_own_profile"
ON profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- Allow admin to read all profiles
CREATE POLICY "allow_admin_read_all_profiles"
ON profiles
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- Allow admin to update profiles (change roles)
CREATE POLICY "allow_admin_update_profiles"
ON profiles
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- ============================================
-- COMMISSIONS TABLE (Affiliate System)
-- ============================================

-- Create commissions table for tracking affiliate earnings
CREATE TABLE IF NOT EXISTS commissions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  voucher_code TEXT NOT NULL,
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  affiliate_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  order_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  commission_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paid', 'cancelled')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for commissions
CREATE INDEX IF NOT EXISTS idx_commissions_voucher_code ON commissions(voucher_code);
CREATE INDEX IF NOT EXISTS idx_commissions_order_id ON commissions(order_id);
CREATE INDEX IF NOT EXISTS idx_commissions_affiliate_user_id ON commissions(affiliate_user_id);
CREATE INDEX IF NOT EXISTS idx_commissions_status ON commissions(status);
CREATE INDEX IF NOT EXISTS idx_commissions_created_at ON commissions(created_at);

ALTER TABLE commissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_users_read_own_commissions" ON commissions;
DROP POLICY IF EXISTS "allow_admin_manage_commissions" ON commissions;
DROP POLICY IF EXISTS "allow_system_insert_commissions" ON commissions;

-- Allow users to read their own commissions
CREATE POLICY "allow_users_read_own_commissions"
ON commissions
FOR SELECT
TO authenticated
USING (
  affiliate_user_id = auth.uid() OR
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- Allow system/admin to insert commissions
CREATE POLICY "allow_system_insert_commissions"
ON commissions
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Allow admin to manage all commissions
CREATE POLICY "allow_admin_manage_commissions"
ON commissions
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- ============================================
-- AFFILIATE VOUCHERS TABLE (Link user to voucher)
-- ============================================

-- Add affiliate_user_id to vouchers if not exists
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'vouchers' AND column_name = 'affiliate_user_id'
  ) THEN
    ALTER TABLE vouchers ADD COLUMN affiliate_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Create index for affiliate lookups
CREATE INDEX IF NOT EXISTS idx_vouchers_affiliate_user_id ON vouchers(affiliate_user_id);

-- ============================================
-- WITHDRAWALS TABLE (Affiliate Withdrawal System)
-- ============================================

-- Create withdrawals table for affiliate withdrawal requests
CREATE TABLE IF NOT EXISTS withdrawals (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  bank_name TEXT,
  account_number TEXT,
  account_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes TEXT,
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for withdrawals
CREATE INDEX IF NOT EXISTS idx_withdrawals_user_id ON withdrawals(user_id);
CREATE INDEX IF NOT EXISTS idx_withdrawals_user_email ON withdrawals(user_email);
CREATE INDEX IF NOT EXISTS idx_withdrawals_status ON withdrawals(status);
CREATE INDEX IF NOT EXISTS idx_withdrawals_created_at ON withdrawals(created_at);

ALTER TABLE withdrawals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_users_read_own_withdrawals" ON withdrawals;
DROP POLICY IF EXISTS "allow_users_insert_withdrawals" ON withdrawals;
DROP POLICY IF EXISTS "allow_admin_manage_withdrawals" ON withdrawals;

-- Allow users to read their own withdrawals
CREATE POLICY "allow_users_read_own_withdrawals"
ON withdrawals
FOR SELECT
TO authenticated
USING (
  user_id = auth.uid() OR
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- Allow users to insert their own withdrawal requests
CREATE POLICY "allow_users_insert_withdrawals"
ON withdrawals
FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- Allow admin to manage all withdrawals
CREATE POLICY "allow_admin_manage_withdrawals"
ON withdrawals
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- ============================================
-- ANTI-FRAUD PROTECTION
-- ============================================

-- Add max_usage_per_user to vouchers (limit how many times one user can use a voucher)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'vouchers' AND column_name = 'max_usage_per_user'
  ) THEN
    ALTER TABLE vouchers ADD COLUMN max_usage_per_user INTEGER DEFAULT 1;
  END IF;
END $$;

-- Add fraud tracking columns to orders
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'orders' AND column_name = 'client_ip'
  ) THEN
    ALTER TABLE orders ADD COLUMN client_ip TEXT;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'orders' AND column_name = 'user_agent'
  ) THEN
    ALTER TABLE orders ADD COLUMN user_agent TEXT;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'orders' AND column_name = 'device_fingerprint'
  ) THEN
    ALTER TABLE orders ADD COLUMN device_fingerprint TEXT;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'orders' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE orders ADD COLUMN user_id UUID REFERENCES profiles(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Create voucher_usage table to track per-user voucher usage
CREATE TABLE IF NOT EXISTS voucher_usage (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  voucher_id UUID REFERENCES vouchers(id) ON DELETE CASCADE,
  voucher_code TEXT NOT NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  client_ip TEXT,
  used_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for voucher_usage
CREATE INDEX IF NOT EXISTS idx_voucher_usage_voucher_id ON voucher_usage(voucher_id);
CREATE INDEX IF NOT EXISTS idx_voucher_usage_voucher_code ON voucher_usage(voucher_code);
CREATE INDEX IF NOT EXISTS idx_voucher_usage_user_id ON voucher_usage(user_id);
CREATE INDEX IF NOT EXISTS idx_voucher_usage_user_email ON voucher_usage(user_email);
CREATE INDEX IF NOT EXISTS idx_voucher_usage_client_ip ON voucher_usage(client_ip);

ALTER TABLE voucher_usage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_insert_voucher_usage" ON voucher_usage;
DROP POLICY IF EXISTS "allow_admin_read_voucher_usage" ON voucher_usage;

-- Allow anyone to insert voucher usage (for tracking)
CREATE POLICY "allow_insert_voucher_usage"
ON voucher_usage
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Allow admin to read all voucher usage
CREATE POLICY "allow_admin_read_voucher_usage"
ON voucher_usage
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- Create index for orders user_id
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_client_ip ON orders(client_ip);

-- ============================================
-- VERIFY POLICIES
-- ============================================
-- Run these queries to verify:
-- SELECT tablename, policyname, cmd, roles FROM pg_policies WHERE schemaname = 'public';

-- ============================================
-- DONE!
-- ============================================
