-- ============================================================================
-- MIGRATION: Fix Admin Panel Database Schema
-- Date: 2026-05-01
-- ============================================================================

-- ============================================================================
-- 1. VOUCHERS TABLE
-- ============================================================================
DROP TABLE IF EXISTS vouchers CASCADE;

CREATE TABLE vouchers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  description text,
  discount_type text NOT NULL CHECK (discount_type IN ('percentage', 'fixed_amount')),
  discount_value numeric(10,2) NOT NULL CHECK (discount_value >= 0),
  min_purchase_amount numeric(10,2) DEFAULT 0,
  max_discount_amount numeric(10,2),
  start_date timestamptz DEFAULT now(),
  end_date timestamptz,
  usage_limit integer DEFAULT NULL,
  usage_count integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE vouchers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow admin full access on vouchers" 
ON vouchers FOR ALL 
TO authenticated 
USING (
  EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_id = auth.uid() 
    AND role_id IN (SELECT id FROM roles WHERE name = 'admin')
  )
);

CREATE POLICY "Allow public read active vouchers" 
ON vouchers FOR SELECT 
TO anon, authenticated 
USING (is_active = true);

GRANT SELECT ON vouchers TO anon;
GRANT SELECT ON vouchers TO authenticated;
GRANT ALL ON vouchers TO authenticated;

-- ============================================================================
-- 2. AFFILIATE_EARNINGS TABLE
-- ============================================================================
DROP TABLE IF EXISTS affiliate_earnings CASCADE;

CREATE TABLE affiliate_earnings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL,
  order_id uuid,
  amount numeric(12,2) NOT NULL DEFAULT 0,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paid', 'rejected')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE affiliate_earnings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow users view own earnings" 
ON affiliate_earnings FOR SELECT 
TO authenticated 
USING (referrer_id = auth.uid());

CREATE POLICY "Allow admin full access on affiliate_earnings" 
ON affiliate_earnings FOR ALL 
TO authenticated 
USING (
  EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_id = auth.uid() 
    AND role_id IN (SELECT id FROM roles WHERE name = 'admin')
  )
);

GRANT SELECT ON affiliate_earnings TO authenticated;
GRANT ALL ON affiliate_earnings TO authenticated;

-- ============================================================================
-- 3. REFERRALS TABLE
-- ============================================================================
DROP TABLE IF EXISTS referrals CASCADE;

CREATE TABLE referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL,
  referred_id uuid,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'expired')),
  created_at timestamptz DEFAULT now(),
  completed_at timestamptz
);

ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow users view own referrals" 
ON referrals FOR SELECT 
TO authenticated 
USING (referrer_id = auth.uid());

CREATE POLICY "Allow admin full access on referrals" 
ON referrals FOR ALL 
TO authenticated 
USING (
  EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_id = auth.uid() 
    AND role_id IN (SELECT id FROM roles WHERE name = 'admin')
  )
);

GRANT SELECT ON referrals TO authenticated;
GRANT ALL ON referrals TO authenticated;

-- ============================================================================
-- 4. ORDER_ITEMS TABLE (if missing)
-- ============================================================================
DROP TABLE IF EXISTS order_items CASCADE;

CREATE TABLE order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  product_id uuid,
  product_name text NOT NULL,
  product_price numeric(12,2) NOT NULL,
  cost_price numeric(12,2) DEFAULT 0,
  quantity integer NOT NULL DEFAULT 1,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow admin full access on order_items" 
ON order_items FOR ALL 
TO authenticated 
USING (
  EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_id = auth.uid() 
    AND role_id IN (SELECT id FROM roles WHERE name = 'admin')
  )
);

GRANT SELECT ON order_items TO authenticated;
GRANT ALL ON order_items TO authenticated;

-- ============================================================================
-- 5. FIX USER_ROLES TABLE
-- ============================================================================
-- Ensure user_roles exists with correct structure
DROP TABLE IF EXISTS user_roles CASCADE;

CREATE TABLE user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role_id uuid NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, role_id)
);

ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow users view own roles" 
ON user_roles FOR SELECT 
TO authenticated 
USING (user_id = auth.uid());

CREATE POLICY "Allow admin full access on user_roles" 
ON user_roles FOR ALL 
TO authenticated 
USING (
  EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = auth.uid() 
    AND r.name = 'admin'
  )
);

GRANT SELECT ON user_roles TO authenticated;
GRANT ALL ON user_roles TO authenticated;

-- ============================================================================
-- 6. FIX NOKOS_ORDERS TABLE
-- ============================================================================
-- Add missing columns if not exists
ALTER TABLE nokos_orders 
ADD COLUMN IF NOT EXISTS user_id uuid,
ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

-- Ensure RLS exists
ALTER TABLE nokos_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow admin full access on nokos_orders" ON nokos_orders;

CREATE POLICY "Allow admin full access on nokos_orders" 
ON nokos_orders FOR ALL 
TO authenticated 
USING (
  EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = auth.uid() 
    AND r.name = 'admin'
  )
);

GRANT SELECT ON nokos_orders TO anon;
GRANT SELECT ON nokos_orders TO authenticated;
GRANT ALL ON nokos_orders TO authenticated;

-- ============================================================================
-- 7. ENSURE ROLES TABLE EXISTS
-- ============================================================================
DROP TABLE IF EXISTS roles CASCADE;

CREATE TABLE roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  description text,
  is_system_role boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read roles" 
ON roles FOR SELECT 
TO anon, authenticated 
USING (true);

GRANT SELECT ON roles TO anon;
GRANT SELECT ON roles TO authenticated;

-- Insert default roles
INSERT INTO roles (name, description, is_system_role) VALUES
  ('admin', 'Administrator with full access', true),
  ('user', 'Regular user', true),
  ('affiliate', 'Affiliate partner', false)
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- 8. ENABLE REALTIME FOR ALL TABLES
-- ============================================================================
ALTER PUBLICATION supabase_realtime ADD TABLE vouchers;
ALTER PUBLICATION supabase_realtime ADD TABLE affiliate_earnings;
ALTER PUBLICATION supabase_realtime ADD TABLE referrals;
ALTER PUBLICATION supabase_realtime ADD TABLE order_items;
ALTER PUBLICATION supabase_realtime ADD TABLE user_roles;
ALTER PUBLICATION supabase_realtime ADD TABLE roles;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
