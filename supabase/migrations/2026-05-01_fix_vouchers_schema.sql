-- ============================================================================
-- MIGRATION: Fix Vouchers Schema - Restore Compatibility
-- Date: 2026-05-01
-- ============================================================================
-- Problem: Migration 2026-05-01_fix_admin_database.sql broke vouchers schema
-- - Dropped all voucher data
-- - Changed column names incompatible with frontend
-- - Missing columns needed by AdminVouchers.tsx
-- ============================================================================

-- ============================================================================
-- 1. RECREATE VOUCHERS TABLE WITH CORRECT SCHEMA
-- ============================================================================

-- First, save any data if exists (will be empty due to DROP, but for safety)
-- Then fix the schema

-- Drop and recreate with CORRECT schema matching frontend
DROP TABLE IF EXISTS vouchers CASCADE;

CREATE TABLE vouchers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  discount_type text NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value numeric(10,2) NOT NULL CHECK (discount_value >= 0),
  min_purchase numeric(10,2) DEFAULT 0,
  max_discount numeric(10,2),
  max_usage integer DEFAULT 100,
  max_usage_per_user integer DEFAULT 1,
  used_count integer DEFAULT 0,
  is_active boolean DEFAULT true,
  affiliate_user_id uuid REFERENCES profiles(id),
  commission_percent numeric(5,2) DEFAULT 0,
  valid_from timestamptz,
  valid_until timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE vouchers ENABLE ROW LEVEL SECURITY;

-- Policy: Admin full access (check user_roles table)
CREATE POLICY "Allow admin full access on vouchers" 
ON vouchers FOR ALL 
TO authenticated 
USING (
  EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = auth.uid() 
    AND r.name = 'admin'
  )
);

-- Policy: Public read active vouchers only
CREATE POLICY "Allow public read active vouchers" 
ON vouchers FOR SELECT 
TO anon, authenticated 
USING (is_active = true);

-- Grants
GRANT SELECT ON vouchers TO anon;
GRANT SELECT ON vouchers TO authenticated;
GRANT ALL ON vouchers TO authenticated;

-- ============================================================================
-- 2. ADD TRIGGERS
-- ============================================================================

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_vouchers_updated_at ON vouchers;
CREATE TRIGGER update_vouchers_updated_at
  BEFORE UPDATE ON vouchers
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 3. ADD REALTIME
-- ============================================================================
ALTER PUBLICATION supabase_realtime ADD TABLE vouchers;

-- ============================================================================
-- 4. RPC FUNCTIONS FOR VOUCHER OPERATIONS
-- ============================================================================

-- Function to safely create voucher (handles conflicts)
CREATE OR REPLACE FUNCTION create_voucher(
  p_code text,
  p_discount_type text,
  p_discount_value numeric,
  p_min_purchase numeric DEFAULT 0,
  p_max_discount numeric DEFAULT NULL,
  p_max_usage integer DEFAULT 100,
  p_max_usage_per_user integer DEFAULT 1,
  p_is_active boolean DEFAULT true,
  p_affiliate_user_id uuid DEFAULT NULL,
  p_commission_percent numeric DEFAULT 0,
  p_valid_from timestamptz DEFAULT NULL,
  p_valid_until timestamptz DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_voucher RECORD;
BEGIN
  -- Check for duplicate code
  IF EXISTS (SELECT 1 FROM vouchers WHERE code = UPPER(p_code)) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Voucher code already exists');
  END IF;
  
  INSERT INTO vouchers (
    code, discount_type, discount_value, min_purchase, max_discount,
    max_usage, max_usage_per_user, used_count, is_active,
    affiliate_user_id, commission_percent, valid_from, valid_until
  ) VALUES (
    UPPER(p_code), p_discount_type, p_discount_value, p_min_purchase, p_max_discount,
    p_max_usage, p_max_usage_per_user, 0, p_is_active,
    p_affiliate_user_id, p_commission_percent, p_valid_from, p_valid_until
  )
  RETURNING * INTO v_voucher;
  
  RETURN jsonb_build_object('success', true, 'voucher', row_to_json(v_voucher));
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to validate and use voucher
CREATE OR REPLACE FUNCTION validate_voucher(
  p_code text,
  p_user_id uuid DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_voucher RECORD;
  v_user_usage integer;
BEGIN
  -- Find active voucher
  SELECT * INTO v_voucher
  FROM vouchers
  WHERE code = UPPER(p_code)
    AND is_active = true
    AND (valid_from IS NULL OR valid_from <= now())
    AND (valid_until IS NULL OR valid_until >= now());
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Voucher not found or expired');
  END IF;
  
  -- Check total usage limit
  IF v_voucher.max_usage IS NOT NULL AND v_voucher.used_count >= v_voucher.max_usage THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Voucher usage limit reached');
  END IF;
  
  -- Check per-user limit
  IF p_user_id IS NOT NULL AND v_voucher.max_usage_per_user IS NOT NULL THEN
    SELECT COUNT(*) INTO v_user_usage
    FROM orders
    WHERE user_id = p_user_id
      AND voucher_code = v_voucher.code
      AND status IN ('paid', 'completed');
    
    IF v_user_usage >= v_voucher.max_usage_per_user THEN
      RETURN jsonb_build_object('valid', false, 'error', 'You have already used this voucher');
    END IF;
  END IF;
  
  RETURN jsonb_build_object(
    'valid', true,
    'voucher_id', v_voucher.id,
    'code', v_voucher.code,
    'discount_type', v_voucher.discount_type,
    'discount_value', v_voucher.discount_value,
    'min_purchase', v_voucher.min_purchase,
    'max_discount', v_voucher.max_discount,
    'affiliate_user_id', v_voucher.affiliate_user_id,
    'commission_percent', v_voucher.commission_percent
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to increment voucher usage
CREATE OR REPLACE FUNCTION increment_voucher_usage(p_voucher_id uuid)
RETURNS JSONB AS $$
DECLARE
  v_voucher RECORD;
BEGIN
  UPDATE vouchers
  SET used_count = used_count + 1,
      updated_at = now()
  WHERE id = p_voucher_id
  RETURNING * INTO v_voucher;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Voucher not found');
  END IF;
  
  RETURN jsonb_build_object('success', true, 'used_count', v_voucher.used_count);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 5. HELPER: Setup Admin User
-- ============================================================================

-- Function to grant admin role to user
CREATE OR REPLACE FUNCTION grant_admin_role(p_email text)
RETURNS JSONB AS $$
DECLARE
  v_user_id uuid;
  v_admin_role_id uuid;
BEGIN
  -- Get user ID
  SELECT id INTO v_user_id FROM profiles WHERE email = p_email;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'User not found: ' || p_email);
  END IF;
  
  -- Get admin role ID
  SELECT id INTO v_admin_role_id FROM roles WHERE name = 'admin';
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Admin role not found');
  END IF;
  
  -- Insert user role
  INSERT INTO user_roles (user_id, role_id)
  VALUES (v_user_id, v_admin_role_id)
  ON CONFLICT (user_id, role_id) DO NOTHING;
  
  RETURN jsonb_build_object(
    'success', true, 
    'message', 'Admin role granted to ' || p_email,
    'user_id', v_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
SELECT 'Vouchers schema fixed successfully!' as result;

-- Usage:
-- SELECT grant_admin_role('your-email@example.com');
