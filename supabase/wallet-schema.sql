-- ============================================
-- WALLET SYSTEM FOR AFFILIATE EARNINGS
-- Run this in Supabase SQL Editor
-- ============================================

-- ============================================
-- WALLETS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS wallets (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  balance NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (balance >= 0),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id)
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_wallets_user_id ON wallets(user_id);

-- ============================================
-- WALLET TRANSACTIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS wallet_transactions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  wallet_id UUID REFERENCES wallets(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('topup', 'payment', 'refund', 'bonus')),
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  balance_before NUMERIC(12,2) NOT NULL DEFAULT 0,
  balance_after NUMERIC(12,2) NOT NULL DEFAULT 0,
  description TEXT,
  reference_type TEXT, -- 'commission', 'withdrawal', 'adjustment'
  reference_id UUID, -- order_id, withdrawal_id, etc.
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_user_id ON wallet_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_wallet_id ON wallet_transactions(wallet_id);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_type ON wallet_transactions(type);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_created_at ON wallet_transactions(created_at DESC);

-- ============================================
-- RLS POLICIES
-- ============================================
ALTER TABLE wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_transactions ENABLE ROW LEVEL SECURITY;

-- Wallets policies
DROP POLICY IF EXISTS "users_read_own_wallet" ON wallets;
CREATE POLICY "users_read_own_wallet"
ON wallets FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "system_manage_wallets" ON wallets;
CREATE POLICY "system_manage_wallets"
ON wallets FOR ALL TO authenticated
USING (true)
WITH CHECK (true);

-- Wallet transactions policies
DROP POLICY IF EXISTS "users_read_own_transactions" ON wallet_transactions;
CREATE POLICY "users_read_own_transactions"
ON wallet_transactions FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "system_insert_transactions" ON wallet_transactions;
CREATE POLICY "system_insert_transactions"
ON wallet_transactions FOR INSERT TO authenticated
WITH CHECK (true);

-- Admin can read all
DROP POLICY IF EXISTS "admin_read_all_wallets" ON wallets;
CREATE POLICY "admin_read_all_wallets"
ON wallets FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role = 'admin'
  )
);

DROP POLICY IF EXISTS "admin_read_all_transactions" ON wallet_transactions;
CREATE POLICY "admin_read_all_transactions"
ON wallet_transactions FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role = 'admin'
  )
);

-- ============================================
-- HELPER FUNCTION: Get or Create Wallet
-- ============================================
CREATE OR REPLACE FUNCTION get_or_create_wallet(p_user_id UUID)
RETURNS UUID AS $$
DECLARE
  v_wallet_id UUID;
BEGIN
  -- Try to get existing wallet
  SELECT id INTO v_wallet_id FROM wallets WHERE user_id = p_user_id;
  
  -- Create if not exists
  IF v_wallet_id IS NULL THEN
    INSERT INTO wallets (user_id, balance)
    VALUES (p_user_id, 0)
    RETURNING id INTO v_wallet_id;
  END IF;
  
  RETURN v_wallet_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- FUNCTION: Credit Wallet (Add Money)
-- ============================================
CREATE OR REPLACE FUNCTION credit_wallet(
  p_user_id UUID,
  p_amount NUMERIC,
  p_description TEXT DEFAULT NULL,
  p_reference_type TEXT DEFAULT NULL,
  p_reference_id UUID DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
  v_wallet_id UUID;
  v_balance_before NUMERIC;
  v_balance_after NUMERIC;
BEGIN
  -- Get or create wallet
  v_wallet_id := get_or_create_wallet(p_user_id);
  
  -- Get current balance
  SELECT balance INTO v_balance_before FROM wallets WHERE id = v_wallet_id FOR UPDATE;
  
  -- Calculate new balance
  v_balance_after := v_balance_before + p_amount;
  
  -- Update wallet balance
  UPDATE wallets 
  SET balance = v_balance_after, updated_at = NOW()
  WHERE id = v_wallet_id;
  
  -- Insert transaction record
  INSERT INTO wallet_transactions (
    user_id, wallet_id, type, amount, 
    balance_before, balance_after, 
    description, reference_type, reference_id
  ) VALUES (
    p_user_id, v_wallet_id, 'topup', p_amount,
    v_balance_before, v_balance_after,
    p_description, p_reference_type, p_reference_id
  );
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- FUNCTION: Debit Wallet (Remove Money)
-- ============================================
CREATE OR REPLACE FUNCTION debit_wallet(
  p_user_id UUID,
  p_amount NUMERIC,
  p_description TEXT DEFAULT NULL,
  p_reference_type TEXT DEFAULT NULL,
  p_reference_id UUID DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
  v_wallet_id UUID;
  v_balance_before NUMERIC;
  v_balance_after NUMERIC;
BEGIN
  -- Get wallet
  SELECT id, balance INTO v_wallet_id, v_balance_before 
  FROM wallets WHERE user_id = p_user_id FOR UPDATE;
  
  -- Check if wallet exists
  IF v_wallet_id IS NULL THEN
    RAISE EXCEPTION 'Wallet not found';
  END IF;
  
  -- Check sufficient balance
  IF v_balance_before < p_amount THEN
    RAISE EXCEPTION 'Insufficient balance';
  END IF;
  
  -- Calculate new balance
  v_balance_after := v_balance_before - p_amount;
  
  -- Update wallet balance
  UPDATE wallets 
  SET balance = v_balance_after, updated_at = NOW()
  WHERE id = v_wallet_id;
  
  -- Insert transaction record
  INSERT INTO wallet_transactions (
    user_id, wallet_id, type, amount,
    balance_before, balance_after,
    description, reference_type, reference_id
  ) VALUES (
    p_user_id, v_wallet_id, 'payment', p_amount,
    v_balance_before, v_balance_after,
    p_description, p_reference_type, p_reference_id
  );
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Done!
SELECT 'Wallet system schema created successfully!' as result;
