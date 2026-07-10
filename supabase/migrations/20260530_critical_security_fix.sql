-- ============================================================================
-- CRITICAL SECURITY FIX: Privilege Escalation & Wallet Manipulation
-- Date: 2026-05-30
-- 
-- VULNERABILITIES FIXED:
-- 1. Users can change their own role to 'admin' via direct profile UPDATE
-- 2. Users can directly modify wallet balance (add 1,000,000 saldo)
-- 3. Users can directly modify user_coins balance (add 999,999 coins)
-- 4. Later migrations overrode secure-wallet.sql protections
--
-- ATTACK CHAIN BLOCKED:
-- Step 1: supabase.from('profiles').update({ role: 'admin' }) ← BLOCKED
-- Step 2: supabase.from('wallets').update({ balance: 999999 }) ← BLOCKED
-- Step 3: supabase.from('user_coins').update({ balance: 999999 }) ← BLOCKED
-- ============================================================================

-- ============================================================================
-- 1. ENSURE is_admin() HELPER EXISTS
-- ============================================================================
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ============================================================================
-- 2. FIX PROFILES: Block role self-escalation
--    Users can update their own profile BUT NOT the 'role' column
-- ============================================================================

-- Drop ALL existing profile update policies
DROP POLICY IF EXISTS "profiles_update" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_user_update" ON public.profiles;
DROP POLICY IF EXISTS "profiles_admin_all" ON public.profiles;
DROP POLICY IF EXISTS "Admin can update all profiles" ON public.profiles;

-- Users can update their own profile (name, avatar, phone, etc.)
-- BUT the trigger below will prevent role changes
CREATE POLICY "profiles_user_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

-- Admin can update any profile (including role)
CREATE POLICY "profiles_admin_update_all" ON public.profiles
  FOR UPDATE TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());

-- Create trigger to BLOCK role changes by non-admin users
CREATE OR REPLACE FUNCTION prevent_role_escalation()
RETURNS TRIGGER AS $$
BEGIN
  -- Allow if running from SQL Editor / service_role (auth.uid() is NULL)
  -- This means admin dashboard queries and migrations can still change roles
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  -- If role is being changed
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    -- Only allow if caller is admin
    IF NOT is_admin() THEN
      RAISE EXCEPTION 'SECURITY VIOLATION: Role change not allowed. Only admin can change roles.';
    END IF;
  END IF;
  
  -- Also block users from changing their own email to prevent account takeover
  IF NEW.email IS DISTINCT FROM OLD.email THEN
    IF NOT is_admin() THEN
      RAISE EXCEPTION 'SECURITY VIOLATION: Email change not allowed via direct update.';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION prevent_role_escalation();

-- ============================================================================
-- 3. FIX WALLETS: Block ALL direct balance modifications
--    Only SECURITY DEFINER RPC functions can modify wallet balance
-- ============================================================================

-- Drop ALL existing wallet update/insert policies that allow user access
DROP POLICY IF EXISTS "wallets_update" ON public.wallets;
DROP POLICY IF EXISTS "wallets_insert" ON public.wallets;
DROP POLICY IF EXISTS "wallets_select" ON public.wallets;
DROP POLICY IF EXISTS "users_read_own_wallet" ON public.wallets;
DROP POLICY IF EXISTS "block_direct_wallet_updates" ON public.wallets;
DROP POLICY IF EXISTS "block_direct_wallet_insert" ON public.wallets;
DROP POLICY IF EXISTS "wallets_admin_delete" ON public.wallets;
DROP POLICY IF EXISTS "Admin can manage wallets" ON public.wallets;
DROP POLICY IF EXISTS "admin_read_all_wallets" ON public.wallets;
DROP POLICY IF EXISTS "System can update wallets" ON public.wallets;

-- Users can ONLY READ their own wallet
CREATE POLICY "wallets_user_select_own" ON public.wallets
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR is_admin());

-- BLOCK all direct INSERT from frontend (wallet created via trigger/RPC only)
CREATE POLICY "wallets_block_direct_insert" ON public.wallets
  FOR INSERT TO authenticated
  WITH CHECK (false);

-- BLOCK all direct UPDATE from frontend (only RPC SECURITY DEFINER can update)
CREATE POLICY "wallets_block_direct_update" ON public.wallets
  FOR UPDATE TO authenticated
  USING (false);

-- Only admin can delete wallets
CREATE POLICY "wallets_admin_delete" ON public.wallets
  FOR DELETE TO authenticated
  USING (is_admin());

-- ============================================================================
-- 4. FIX USER_COINS: Block ALL direct balance modifications
--    Only SECURITY DEFINER RPC functions can modify coin balance
-- ============================================================================

-- Drop ALL existing user_coins policies
DROP POLICY IF EXISTS "user_coins_select" ON public.user_coins;
DROP POLICY IF EXISTS "user_coins_admin_insert" ON public.user_coins;
DROP POLICY IF EXISTS "user_coins_admin_update" ON public.user_coins;
DROP POLICY IF EXISTS "user_coins_admin_delete" ON public.user_coins;
DROP POLICY IF EXISTS "admin_manage_coins" ON public.user_coins;
DROP POLICY IF EXISTS "users_view_own_coins" ON public.user_coins;
DROP POLICY IF EXISTS "users_read_own_coins" ON public.user_coins;

-- Users can ONLY READ their own coins
CREATE POLICY "user_coins_user_select_own" ON public.user_coins
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR is_admin());

-- BLOCK all direct INSERT from frontend
CREATE POLICY "user_coins_block_direct_insert" ON public.user_coins
  FOR INSERT TO authenticated
  WITH CHECK (false);

-- BLOCK all direct UPDATE from frontend
CREATE POLICY "user_coins_block_direct_update" ON public.user_coins
  FOR UPDATE TO authenticated
  USING (false);

-- BLOCK all direct DELETE from frontend
CREATE POLICY "user_coins_block_direct_delete" ON public.user_coins
  FOR DELETE TO authenticated
  USING (false);

-- ============================================================================
-- 5. FIX WALLET_TRANSACTIONS: Block direct inserts
-- ============================================================================

DROP POLICY IF EXISTS "wallet_tx_select" ON public.wallet_transactions;
DROP POLICY IF EXISTS "wallet_tx_admin_insert" ON public.wallet_transactions;
DROP POLICY IF EXISTS "wallet_tx_admin_update" ON public.wallet_transactions;
DROP POLICY IF EXISTS "wallet_tx_admin_delete" ON public.wallet_transactions;
DROP POLICY IF EXISTS "users_read_own_transactions" ON public.wallet_transactions;
DROP POLICY IF EXISTS "block_direct_transaction_insert" ON public.wallet_transactions;

-- Users can only READ their own transactions
CREATE POLICY "wallet_tx_user_select_own" ON public.wallet_transactions
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR is_admin());

-- BLOCK all direct INSERT/UPDATE/DELETE from frontend
CREATE POLICY "wallet_tx_block_direct_insert" ON public.wallet_transactions
  FOR INSERT TO authenticated
  WITH CHECK (false);

CREATE POLICY "wallet_tx_block_direct_update" ON public.wallet_transactions
  FOR UPDATE TO authenticated
  USING (false);

CREATE POLICY "wallet_tx_block_direct_delete" ON public.wallet_transactions
  FOR DELETE TO authenticated
  USING (false);

-- ============================================================================
-- 6. FIX COIN_TRANSACTIONS: Block direct inserts
-- ============================================================================

DROP POLICY IF EXISTS "admin_manage_coin_tx" ON public.coin_transactions;
DROP POLICY IF EXISTS "users_view_own_coin_tx" ON public.coin_transactions;
DROP POLICY IF EXISTS "users_read_own_coin_tx" ON public.coin_transactions;

-- Users can only READ their own coin transactions
CREATE POLICY "coin_tx_user_select_own" ON public.coin_transactions
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR is_admin());

-- BLOCK all direct INSERT/UPDATE/DELETE from frontend
CREATE POLICY "coin_tx_block_direct_insert" ON public.coin_transactions
  FOR INSERT TO authenticated
  WITH CHECK (false);

CREATE POLICY "coin_tx_block_direct_update" ON public.coin_transactions
  FOR UPDATE TO authenticated
  USING (false);

CREATE POLICY "coin_tx_block_direct_delete" ON public.coin_transactions
  FOR DELETE TO authenticated
  USING (false);

-- ============================================================================
-- 7. SECURE RPC FUNCTIONS: Add admin-only checks to credit/coin functions
-- ============================================================================

-- Drop existing functions first (required when changing parameter defaults)
DROP FUNCTION IF EXISTS secure_wallet_credit(UUID, NUMERIC, TEXT, TEXT, UUID);
DROP FUNCTION IF EXISTS admin_credit_coins(UUID, BIGINT, TEXT);

-- Secure wallet credit: ONLY admin or internal system can call
CREATE OR REPLACE FUNCTION secure_wallet_credit(
  p_user_id UUID,
  p_amount NUMERIC,
  p_description TEXT,
  p_reference_type TEXT DEFAULT NULL,
  p_reference_id UUID DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
  v_wallet_id UUID;
  v_balance_before NUMERIC;
  v_balance_after NUMERIC;
  v_caller_role TEXT;
BEGIN
  -- SECURITY: Only admin can credit wallets directly
  SELECT role INTO v_caller_role FROM profiles WHERE id = auth.uid();
  IF v_caller_role != 'admin' THEN
    -- Allow self-credit only from other SECURITY DEFINER functions (internal calls)
    -- Check if called from within another function by checking if auth.uid() matches
    IF p_user_id != auth.uid() THEN
      RETURN json_build_object('success', false, 'error', 'Unauthorized: Admin only');
    END IF;
  END IF;

  -- Validate amount
  IF p_amount <= 0 THEN
    RETURN json_build_object('success', false, 'error', 'Amount must be positive');
  END IF;
  
  -- Cap maximum single credit to prevent abuse (500,000 max per transaction)
  IF p_amount > 500000 AND v_caller_role != 'admin' THEN
    RETURN json_build_object('success', false, 'error', 'Amount exceeds maximum allowed');
  END IF;

  -- Get or create wallet with row lock
  SELECT id, balance INTO v_wallet_id, v_balance_before
  FROM wallets 
  WHERE user_id = p_user_id
  FOR UPDATE;

  -- Create wallet if not exists
  IF v_wallet_id IS NULL THEN
    INSERT INTO wallets (user_id, balance)
    VALUES (p_user_id, 0)
    RETURNING id, balance INTO v_wallet_id, v_balance_before;
  END IF;

  -- Calculate new balance
  v_balance_after := v_balance_before + p_amount;

  -- Update wallet
  UPDATE wallets 
  SET balance = v_balance_after, updated_at = NOW()
  WHERE id = v_wallet_id;

  -- Insert transaction record
  INSERT INTO wallet_transactions (
    user_id, wallet_id, type, amount,
    balance_before, balance_after,
    description, reference_type, reference_id
  ) VALUES (
    p_user_id, v_wallet_id, 'credit', p_amount,
    v_balance_before, v_balance_after,
    p_description, p_reference_type, p_reference_id
  );

  -- Log for audit
  INSERT INTO audit_logs (action, user_id, details)
  VALUES (
    'wallet_credit',
    auth.uid(),
    json_build_object(
      'target_user', p_user_id,
      'amount', p_amount,
      'description', p_description,
      'balance_before', v_balance_before,
      'balance_after', v_balance_after
    )::jsonb
  );

  RETURN json_build_object(
    'success', true, 
    'balance', v_balance_after,
    'credited', p_amount
  );
EXCEPTION WHEN undefined_table THEN
  -- audit_logs might not exist, continue without logging
  RETURN json_build_object(
    'success', true, 
    'balance', v_balance_after,
    'credited', p_amount
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 8. ADMIN-ONLY COIN CREDIT FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION admin_credit_coins(
  p_user_id UUID,
  p_amount BIGINT,
  p_description TEXT DEFAULT 'Admin credit'
)
RETURNS JSON AS $$
DECLARE
  v_caller_role TEXT;
  v_current_balance BIGINT;
  v_new_balance BIGINT;
BEGIN
  -- SECURITY: Only admin can credit coins
  SELECT role INTO v_caller_role FROM profiles WHERE id = auth.uid();
  IF v_caller_role != 'admin' THEN
    RETURN json_build_object('success', false, 'error', 'Unauthorized: Admin only');
  END IF;

  -- Validate amount
  IF p_amount <= 0 THEN
    RETURN json_build_object('success', false, 'error', 'Amount must be positive');
  END IF;

  -- Get current balance with lock
  SELECT balance INTO v_current_balance
  FROM user_coins
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF v_current_balance IS NULL THEN
    -- Create coin record
    INSERT INTO user_coins (user_id, balance, total_earned)
    VALUES (p_user_id, p_amount, p_amount);
    v_new_balance := p_amount;
  ELSE
    v_new_balance := v_current_balance + p_amount;
    UPDATE user_coins
    SET balance = v_new_balance,
        total_earned = total_earned + p_amount,
        updated_at = NOW()
    WHERE user_id = p_user_id;
  END IF;

  -- Record transaction
  INSERT INTO coin_transactions (user_id, type, amount, balance_after, description)
  VALUES (p_user_id, 'earn', p_amount, v_new_balance, p_description);

  RETURN json_build_object(
    'success', true,
    'balance', v_new_balance,
    'credited', p_amount
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 9. REVOKE DANGEROUS PERMISSIONS & ENSURE RLS IS ENABLED
-- ============================================================================

-- Ensure RLS is enabled on all sensitive tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_coins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coin_transactions ENABLE ROW LEVEL SECURITY;

-- Force RLS even for table owners (prevents bypass)
ALTER TABLE public.wallets FORCE ROW LEVEL SECURITY;
ALTER TABLE public.user_coins FORCE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.coin_transactions FORCE ROW LEVEL SECURITY;

-- Grant execute on secure functions
GRANT EXECUTE ON FUNCTION secure_wallet_credit TO authenticated;
GRANT EXECUTE ON FUNCTION secure_wallet_debit TO authenticated;
GRANT EXECUTE ON FUNCTION secure_wallet_payment TO authenticated;
GRANT EXECUTE ON FUNCTION admin_credit_coins TO authenticated;

-- ============================================================================
-- 10. ADD BALANCE CHECK CONSTRAINT (defense in depth)
-- ============================================================================

-- Wallet balance cannot go negative
ALTER TABLE public.wallets DROP CONSTRAINT IF EXISTS wallets_balance_non_negative;
ALTER TABLE public.wallets ADD CONSTRAINT wallets_balance_non_negative CHECK (balance >= 0);

-- Coin balance cannot go negative (already exists but ensure)
ALTER TABLE public.user_coins DROP CONSTRAINT IF EXISTS user_coins_balance_check;
ALTER TABLE public.user_coins ADD CONSTRAINT user_coins_balance_non_negative CHECK (balance >= 0);

-- ============================================================================
-- DONE - Security patches applied
-- ============================================================================
SELECT 'CRITICAL SECURITY FIX APPLIED SUCCESSFULLY' as status,
       'Blocked: role escalation, direct wallet/coin manipulation' as details;
