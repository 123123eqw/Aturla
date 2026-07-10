-- ============================================
-- WALLET TOPUP SYSTEM WITH ADMIN APPROVAL
-- Run this in Supabase SQL Editor
-- ============================================

-- ============================================
-- 1. CREATE WALLET_TOPUPS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS wallet_topups (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL CHECK (method IN ('qris', 'manual', 'bank_transfer', 'ewallet')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes TEXT,
  processed_by UUID REFERENCES profiles(id),
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_wallet_topups_user_id ON wallet_topups(user_id);
CREATE INDEX IF NOT EXISTS idx_wallet_topups_status ON wallet_topups(status);
CREATE INDEX IF NOT EXISTS idx_wallet_topups_created_at ON wallet_topups(created_at DESC);

-- ============================================
-- 2. RLS POLICIES FOR WALLET_TOPUPS
-- ============================================
ALTER TABLE wallet_topups ENABLE ROW LEVEL SECURITY;

-- Users can read their own topups
DROP POLICY IF EXISTS "users_read_own_topups" ON wallet_topups;
CREATE POLICY "users_read_own_topups"
ON wallet_topups FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- Users can insert their own topup requests
DROP POLICY IF EXISTS "users_insert_own_topups" ON wallet_topups;
CREATE POLICY "users_insert_own_topups"
ON wallet_topups FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid() AND status = 'pending');

-- Admin can read all topups
DROP POLICY IF EXISTS "admin_read_all_topups" ON wallet_topups;
CREATE POLICY "admin_read_all_topups"
ON wallet_topups FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role = 'admin'
  )
);

-- Admin can update topups
DROP POLICY IF EXISTS "admin_update_topups" ON wallet_topups;
CREATE POLICY "admin_update_topups"
ON wallet_topups FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role = 'admin'
  )
);

-- ============================================
-- 3. SECURE TOPUP APPROVAL FUNCTION (RPC)
-- Admin only, validates and credits wallet
-- ============================================
CREATE OR REPLACE FUNCTION secure_approve_topup(
  p_topup_id UUID,
  p_admin_notes TEXT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
  v_topup RECORD;
  v_is_admin BOOLEAN;
  v_wallet_result JSON;
BEGIN
  -- 1. Verify caller is admin
  SELECT (role = 'admin') INTO v_is_admin
  FROM profiles
  WHERE id = auth.uid();

  IF NOT v_is_admin THEN
    RETURN json_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  -- 2. Get topup details with lock
  SELECT id, user_id, amount, status
  INTO v_topup
  FROM wallet_topups
  WHERE id = p_topup_id
  FOR UPDATE;

  IF v_topup IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Topup not found');
  END IF;

  -- 3. Verify topup is pending
  IF v_topup.status != 'pending' THEN
    RETURN json_build_object('success', false, 'error', 'Topup already processed');
  END IF;

  -- 4. Credit wallet using secure function
  SELECT secure_wallet_credit(
    v_topup.user_id,
    v_topup.amount,
    'Top up wallet',
    'topup',
    p_topup_id
  ) INTO v_wallet_result;

  IF NOT (v_wallet_result->>'success')::BOOLEAN THEN
    RETURN json_build_object('success', false, 'error', v_wallet_result->>'error');
  END IF;

  -- 5. Update topup status
  UPDATE wallet_topups
  SET 
    status = 'approved',
    admin_notes = p_admin_notes,
    processed_by = auth.uid(),
    processed_at = NOW(),
    updated_at = NOW()
  WHERE id = p_topup_id;

  RETURN json_build_object(
    'success', true,
    'topup_id', p_topup_id,
    'amount', v_topup.amount,
    'new_balance', (v_wallet_result->>'balance')::NUMERIC
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 4. SECURE TOPUP REJECTION FUNCTION (RPC)
-- ============================================
CREATE OR REPLACE FUNCTION secure_reject_topup(
  p_topup_id UUID,
  p_admin_notes TEXT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
  v_topup RECORD;
  v_is_admin BOOLEAN;
BEGIN
  -- 1. Verify caller is admin
  SELECT (role = 'admin') INTO v_is_admin
  FROM profiles
  WHERE id = auth.uid();

  IF NOT v_is_admin THEN
    RETURN json_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  -- 2. Get topup details
  SELECT id, status
  INTO v_topup
  FROM wallet_topups
  WHERE id = p_topup_id
  FOR UPDATE;

  IF v_topup IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Topup not found');
  END IF;

  -- 3. Verify topup is pending
  IF v_topup.status != 'pending' THEN
    RETURN json_build_object('success', false, 'error', 'Topup already processed');
  END IF;

  -- 4. Update topup status to rejected
  UPDATE wallet_topups
  SET 
    status = 'rejected',
    admin_notes = p_admin_notes,
    processed_by = auth.uid(),
    processed_at = NOW(),
    updated_at = NOW()
  WHERE id = p_topup_id;

  RETURN json_build_object(
    'success', true,
    'topup_id', p_topup_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 5. GRANT EXECUTE ON RPC FUNCTIONS
-- ============================================
GRANT EXECUTE ON FUNCTION secure_approve_topup TO authenticated;
GRANT EXECUTE ON FUNCTION secure_reject_topup TO authenticated;

-- Done!
SELECT 'Wallet topup system with admin approval created!' as result;
