-- ============================================
-- SECURE WALLET SYSTEM
-- Protection against abuse and hacking
-- Run this in Supabase SQL Editor
-- ============================================

-- ============================================
-- 1. ADD UNIQUE CONSTRAINT TO PREVENT DUPLICATE COMMISSIONS
-- ============================================
-- Drop if exists first to avoid errors
ALTER TABLE commissions 
DROP CONSTRAINT IF EXISTS unique_order_commission;

ALTER TABLE commissions 
ADD CONSTRAINT unique_order_commission UNIQUE (order_id);

-- ============================================
-- 2. SECURE WALLET CREDIT FUNCTION (RPC)
-- Only callable via RPC, uses row-level locking
-- ============================================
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
BEGIN
  -- Validate amount
  IF p_amount <= 0 THEN
    RETURN json_build_object('success', false, 'error', 'Amount must be positive');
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

  RETURN json_build_object(
    'success', true, 
    'balance', v_balance_after,
    'credited', p_amount
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 3. SECURE WALLET DEBIT FUNCTION (RPC)
-- Validates balance before deduction
-- ============================================
CREATE OR REPLACE FUNCTION secure_wallet_debit(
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
BEGIN
  -- Validate amount
  IF p_amount <= 0 THEN
    RETURN json_build_object('success', false, 'error', 'Amount must be positive');
  END IF;

  -- Get wallet with row lock (prevent race conditions)
  SELECT id, balance INTO v_wallet_id, v_balance_before
  FROM wallets 
  WHERE user_id = p_user_id
  FOR UPDATE;

  -- Check wallet exists
  IF v_wallet_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Wallet not found');
  END IF;

  -- Validate sufficient balance (CRITICAL)
  IF v_balance_before < p_amount THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient balance');
  END IF;

  -- Calculate new balance
  v_balance_after := v_balance_before - p_amount;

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
    p_user_id, v_wallet_id, 'debit', p_amount,
    v_balance_before, v_balance_after,
    p_description, p_reference_type, p_reference_id
  );

  RETURN json_build_object(
    'success', true, 
    'balance', v_balance_after,
    'debited', p_amount
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 4. SECURE COMMISSION CREATION (RPC)
-- Validates order status and prevents duplicates
-- ============================================
CREATE OR REPLACE FUNCTION secure_create_commission(
  p_order_id UUID,
  p_voucher_code TEXT
)
RETURNS JSON AS $$
DECLARE
  v_order RECORD;
  v_voucher RECORD;
  v_affiliate_email TEXT;
  v_commission_amount NUMERIC;
  v_max_commission NUMERIC := 10000; -- Max commission cap
  v_existing_commission UUID;
BEGIN
  -- 1. Get order from database (not from client)
  SELECT id, status, final_amount, customer_email, voucher_code
  INTO v_order
  FROM orders
  WHERE id = p_order_id;

  IF v_order IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Order not found');
  END IF;

  -- 2. Verify order is actually paid (CRITICAL)
  IF v_order.status NOT IN ('paid', 'completed') THEN
    RETURN json_build_object('success', false, 'error', 'Order not paid');
  END IF;

  -- 3. Verify voucher code matches order
  IF v_order.voucher_code IS NULL OR v_order.voucher_code != p_voucher_code THEN
    RETURN json_build_object('success', false, 'error', 'Voucher mismatch');
  END IF;

  -- 4. Check for existing commission (prevent duplicates)
  SELECT id INTO v_existing_commission
  FROM commissions
  WHERE order_id = p_order_id;

  IF v_existing_commission IS NOT NULL THEN
    RETURN json_build_object('success', false, 'error', 'Commission already exists');
  END IF;

  -- 5. Get voucher details from database
  SELECT id, code, commission_percent, affiliate_user_id
  INTO v_voucher
  FROM vouchers
  WHERE code = p_voucher_code;

  -- If voucher not found or has no affiliate, return success with 0 commission
  IF v_voucher IS NULL OR v_voucher.commission_percent IS NULL OR v_voucher.affiliate_user_id IS NULL THEN
    RETURN json_build_object('success', true, 'commission', 0, 'message', 'No affiliate commission for this voucher');
  END IF;

  -- 6. Anti-abuse: Check self-referral
  SELECT email INTO v_affiliate_email
  FROM profiles
  WHERE id = v_voucher.affiliate_user_id;

  IF v_affiliate_email IS NOT NULL AND 
     LOWER(v_affiliate_email) = LOWER(v_order.customer_email) THEN
    RETURN json_build_object('success', false, 'error', 'Self-referral not allowed');
  END IF;

  -- 7. Calculate commission with cap
  v_commission_amount := v_order.final_amount * (v_voucher.commission_percent / 100);
  IF v_commission_amount > v_max_commission THEN
    v_commission_amount := v_max_commission;
  END IF;

  -- 8. Insert commission record
  INSERT INTO commissions (
    voucher_code, order_id, affiliate_user_id,
    order_amount, commission_percent, amount, status
  ) VALUES (
    p_voucher_code, p_order_id, v_voucher.affiliate_user_id,
    v_order.final_amount, v_voucher.commission_percent,
    v_commission_amount, 'pending'
  );

  -- 9. Credit affiliate wallet
  PERFORM secure_wallet_credit(
    v_voucher.affiliate_user_id,
    v_commission_amount,
    'Komisi dari order #' || LEFT(p_order_id::TEXT, 8),
    'commission',
    p_order_id
  );

  RETURN json_build_object(
    'success', true,
    'commission', v_commission_amount,
    'affiliate_id', v_voucher.affiliate_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 5. SECURE WITHDRAWAL APPROVAL (RPC)
-- Admin only, validates balance before deduction
-- ============================================
CREATE OR REPLACE FUNCTION secure_approve_withdrawal(
  p_withdrawal_id UUID,
  p_admin_notes TEXT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
  v_withdrawal RECORD;
  v_current_balance NUMERIC;
  v_is_admin BOOLEAN;
BEGIN
  -- 1. Verify caller is admin
  SELECT (role = 'admin') INTO v_is_admin
  FROM profiles
  WHERE id = auth.uid();

  IF NOT v_is_admin THEN
    RETURN json_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  -- 2. Get withdrawal details with lock
  SELECT id, user_id, amount, status
  INTO v_withdrawal
  FROM withdrawals
  WHERE id = p_withdrawal_id
  FOR UPDATE;

  IF v_withdrawal IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Withdrawal not found');
  END IF;

  -- 3. Verify withdrawal is pending
  IF v_withdrawal.status != 'pending' THEN
    RETURN json_build_object('success', false, 'error', 'Withdrawal already processed');
  END IF;

  -- 4. Get current wallet balance
  SELECT balance INTO v_current_balance
  FROM wallets
  WHERE user_id = v_withdrawal.user_id
  FOR UPDATE;

  -- 5. Validate sufficient balance (CRITICAL)
  IF v_current_balance IS NULL OR v_current_balance < v_withdrawal.amount THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient wallet balance');
  END IF;

  -- 6. Debit wallet
  PERFORM secure_wallet_debit(
    v_withdrawal.user_id,
    v_withdrawal.amount,
    'Withdrawal approved',
    'withdrawal',
    p_withdrawal_id
  );

  -- 7. Update withdrawal status
  UPDATE withdrawals
  SET 
    status = 'approved',
    admin_notes = p_admin_notes,
    processed_at = NOW()
  WHERE id = p_withdrawal_id;

  RETURN json_build_object(
    'success', true,
    'withdrawal_id', p_withdrawal_id,
    'amount', v_withdrawal.amount
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 6. SECURE WALLET PAYMENT (RPC)
-- For checkout - validates balance and creates order
-- ============================================
CREATE OR REPLACE FUNCTION secure_wallet_payment(
  p_user_id UUID,
  p_amount NUMERIC,
  p_order_data JSONB
)
RETURNS JSON AS $$
DECLARE
  v_wallet_balance NUMERIC;
  v_order_id UUID;
  v_invoice_code TEXT;
BEGIN
  -- 1. Validate user matches auth
  IF p_user_id != auth.uid() THEN
    RETURN json_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  -- 2. Get wallet balance with lock
  SELECT balance INTO v_wallet_balance
  FROM wallets
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF v_wallet_balance IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Wallet not found');
  END IF;

  -- 3. Validate sufficient balance
  IF v_wallet_balance < p_amount THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient balance');
  END IF;

  -- 4. Debit wallet first
  PERFORM secure_wallet_debit(
    p_user_id,
    p_amount,
    'Pembayaran order',
    'order',
    NULL
  );

  -- 5. Create order with paid status
  INSERT INTO orders (
    invoice_code, customer_name, customer_email, customer_whatsapp,
    total_amount, discount_amount, final_amount,
    status, payment_method, voucher_code, items,
    paid_at, user_id
  )
  SELECT 
    p_order_data->>'invoice_code',
    p_order_data->>'customer_name',
    p_order_data->>'customer_email',
    p_order_data->>'customer_whatsapp',
    (p_order_data->>'total_amount')::NUMERIC,
    COALESCE((p_order_data->>'discount_amount')::NUMERIC, 0),
    (p_order_data->>'final_amount')::NUMERIC,
    'paid',
    'wallet',
    p_order_data->>'voucher_code',
    (p_order_data->'items')::JSONB,
    NOW(),
    p_user_id
  RETURNING id, invoice_code INTO v_order_id, v_invoice_code;

  RETURN json_build_object(
    'success', true,
    'order_id', v_order_id,
    'invoice_code', v_invoice_code,
    'balance_remaining', v_wallet_balance - p_amount
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 7. RESTRICT DIRECT TABLE ACCESS
-- Only allow SELECT, block direct INSERT/UPDATE on sensitive tables
-- ============================================

-- Wallets: Users can only read their own wallet
DROP POLICY IF EXISTS "users_read_own_wallet" ON wallets;
CREATE POLICY "users_read_own_wallet"
ON wallets FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- Block direct wallet updates from frontend
DROP POLICY IF EXISTS "block_direct_wallet_updates" ON wallets;
CREATE POLICY "block_direct_wallet_updates"
ON wallets FOR UPDATE TO authenticated
USING (false); -- Always false = no direct updates allowed

DROP POLICY IF EXISTS "block_direct_wallet_insert" ON wallets;
CREATE POLICY "block_direct_wallet_insert"
ON wallets FOR INSERT TO authenticated
WITH CHECK (false); -- Block direct inserts

-- Wallet transactions: Read only
DROP POLICY IF EXISTS "users_read_own_transactions" ON wallet_transactions;
CREATE POLICY "users_read_own_transactions"
ON wallet_transactions FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "block_direct_transaction_insert" ON wallet_transactions;
CREATE POLICY "block_direct_transaction_insert"
ON wallet_transactions FOR INSERT TO authenticated
WITH CHECK (false); -- Block direct inserts

-- Commissions: Read only for users
DROP POLICY IF EXISTS "users_read_own_commissions" ON commissions;
CREATE POLICY "users_read_own_commissions"
ON commissions FOR SELECT TO authenticated
USING (affiliate_user_id = auth.uid());

DROP POLICY IF EXISTS "block_direct_commission_insert" ON commissions;
CREATE POLICY "block_direct_commission_insert"
ON commissions FOR INSERT TO authenticated
WITH CHECK (false); -- Block direct inserts

-- ============================================
-- 8. GRANT EXECUTE ON RPC FUNCTIONS
-- ============================================
GRANT EXECUTE ON FUNCTION secure_wallet_credit TO authenticated;
GRANT EXECUTE ON FUNCTION secure_wallet_debit TO authenticated;
GRANT EXECUTE ON FUNCTION secure_create_commission TO authenticated;
GRANT EXECUTE ON FUNCTION secure_approve_withdrawal TO authenticated;
GRANT EXECUTE ON FUNCTION secure_wallet_payment TO authenticated;

-- Done!
SELECT 'Wallet security applied successfully!' as result;
