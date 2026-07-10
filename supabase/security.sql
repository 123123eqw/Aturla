-- ============================================
-- ZUXOP STORE - PRODUCTION SECURITY HARDENING
-- Run this AFTER schema.sql
-- ============================================

-- ============================================
-- 1. AUDIT LOG TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  table_name TEXT,
  record_id UUID,
  old_data JSONB,
  new_data JSONB,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);

-- Enable RLS on audit_logs
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Only admin can view audit logs
DROP POLICY IF EXISTS "Admin can view audit logs" ON audit_logs;
CREATE POLICY "Admin can view audit logs" ON audit_logs
  FOR SELECT USING (is_admin());

-- System can insert audit logs
DROP POLICY IF EXISTS "System can insert audit logs" ON audit_logs;
CREATE POLICY "System can insert audit logs" ON audit_logs
  FOR INSERT WITH CHECK (true);

-- ============================================
-- 2. COMMISSIONS TABLE (if not exists)
-- ============================================
CREATE TABLE IF NOT EXISTS commissions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE UNIQUE, -- UNIQUE prevents duplicate commissions
  voucher_code TEXT NOT NULL,
  affiliate_user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  order_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  commission_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paid', 'cancelled')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_commissions_order_id ON commissions(order_id);
CREATE INDEX IF NOT EXISTS idx_commissions_affiliate_user_id ON commissions(affiliate_user_id);
CREATE INDEX IF NOT EXISTS idx_commissions_voucher_code ON commissions(voucher_code);
CREATE INDEX IF NOT EXISTS idx_commissions_status ON commissions(status);

-- Enable RLS
ALTER TABLE commissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own commissions" ON commissions;
CREATE POLICY "Users can view own commissions" ON commissions
  FOR SELECT USING (affiliate_user_id = auth.uid());

DROP POLICY IF EXISTS "Admin can manage commissions" ON commissions;
CREATE POLICY "Admin can manage commissions" ON commissions
  FOR ALL USING (is_admin());

-- ============================================
-- 3. WITHDRAWALS TABLE (if not exists)
-- ============================================
CREATE TABLE IF NOT EXISTS withdrawals (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  bank_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  account_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes TEXT,
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_withdrawals_user_id ON withdrawals(user_id);
CREATE INDEX IF NOT EXISTS idx_withdrawals_status ON withdrawals(status);

-- Enable RLS
ALTER TABLE withdrawals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own withdrawals" ON withdrawals;
CREATE POLICY "Users can view own withdrawals" ON withdrawals
  FOR SELECT USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can create withdrawals" ON withdrawals;
CREATE POLICY "Users can create withdrawals" ON withdrawals
  FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Admin can manage withdrawals" ON withdrawals;
CREATE POLICY "Admin can manage withdrawals" ON withdrawals
  FOR ALL USING (is_admin());

-- ============================================
-- 4. WALLET TOPUPS RLS
-- ============================================
ALTER TABLE wallet_topups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own topups" ON wallet_topups;
CREATE POLICY "Users can view own topups" ON wallet_topups
  FOR SELECT USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can create topups" ON wallet_topups;
CREATE POLICY "Users can create topups" ON wallet_topups
  FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Admin can manage topups" ON wallet_topups;
CREATE POLICY "Admin can manage topups" ON wallet_topups
  FOR ALL USING (is_admin());

-- ============================================
-- 5. SECURE RPC: PAY WITH WALLET
-- Prevents double-spend with row locking
-- ============================================
CREATE OR REPLACE FUNCTION secure_pay_with_wallet(
  p_user_id UUID,
  p_order_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wallet RECORD;
  v_order RECORD;
  v_new_balance NUMERIC(12,2);
BEGIN
  -- Validate user is the caller
  IF auth.uid() != p_user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  -- Lock and get order
  SELECT * INTO v_order
  FROM orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;

  -- Check order belongs to user
  IF v_order.user_id != p_user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order does not belong to user');
  END IF;

  -- Check order is pending
  IF v_order.status != 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order is not pending');
  END IF;

  -- Lock and get wallet
  SELECT * INTO v_wallet
  FROM wallets
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Wallet not found');
  END IF;

  -- Check sufficient balance
  IF v_wallet.balance < v_order.final_amount THEN
    RETURN jsonb_build_object('success', false, 'error', 'Insufficient balance');
  END IF;

  -- Calculate new balance
  v_new_balance := v_wallet.balance - v_order.final_amount;

  -- Deduct from wallet
  UPDATE wallets
  SET balance = v_new_balance, updated_at = NOW()
  WHERE id = v_wallet.id;

  -- Update order to paid
  UPDATE orders
  SET status = 'paid', paid_at = NOW(), payment_method = 'wallet', updated_at = NOW()
  WHERE id = p_order_id;

  -- Insert wallet transaction
  INSERT INTO wallet_transactions (
    wallet_id, user_id, type, amount, balance_before, balance_after,
    reference_type, reference_id, description, status
  ) VALUES (
    v_wallet.id, p_user_id, 'debit', v_order.final_amount,
    v_wallet.balance, v_new_balance, 'order', p_order_id,
    'Payment for order ' || v_order.invoice_code, 'success'
  );

  -- Insert audit log
  INSERT INTO audit_logs (user_id, action, table_name, record_id, new_data)
  VALUES (p_user_id, 'wallet_payment', 'orders', p_order_id, 
    jsonb_build_object('amount', v_order.final_amount, 'new_balance', v_new_balance));

  RETURN jsonb_build_object(
    'success', true,
    'new_balance', v_new_balance,
    'order_id', p_order_id
  );
END;
$$;

-- ============================================
-- 6. SECURE RPC: APPROVE TOPUP (Admin only)
-- ============================================
CREATE OR REPLACE FUNCTION secure_approve_topup(
  p_topup_id UUID,
  p_admin_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_topup RECORD;
  v_wallet RECORD;
  v_new_balance NUMERIC(12,2);
  v_admin_id UUID;
BEGIN
  -- Get admin ID
  v_admin_id := auth.uid();

  -- Check if caller is admin
  IF NOT is_admin() THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized - Admin only');
  END IF;

  -- Lock and get topup
  SELECT * INTO v_topup
  FROM wallet_topups
  WHERE id = p_topup_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Topup request not found');
  END IF;

  -- Check topup is pending (idempotency check)
  IF v_topup.status != 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Topup already processed');
  END IF;

  -- Lock and get/create wallet
  SELECT * INTO v_wallet
  FROM wallets
  WHERE user_id = v_topup.user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    -- Create wallet if not exists
    INSERT INTO wallets (user_id, balance)
    VALUES (v_topup.user_id, 0)
    RETURNING * INTO v_wallet;
  END IF;

  -- Calculate new balance
  v_new_balance := v_wallet.balance + v_topup.amount;

  -- Update wallet balance
  UPDATE wallets
  SET balance = v_new_balance, updated_at = NOW()
  WHERE id = v_wallet.id;

  -- Update topup status
  UPDATE wallet_topups
  SET status = 'approved', admin_notes = p_admin_notes, processed_at = NOW(), updated_at = NOW()
  WHERE id = p_topup_id;

  -- Insert wallet transaction
  INSERT INTO wallet_transactions (
    wallet_id, user_id, type, amount, balance_before, balance_after,
    reference_type, reference_id, description, status
  ) VALUES (
    v_wallet.id, v_topup.user_id, 'credit', v_topup.amount,
    v_wallet.balance, v_new_balance, 'topup', p_topup_id,
    'Top up via ' || UPPER(v_topup.method), 'success'
  );

  -- Insert audit log
  INSERT INTO audit_logs (user_id, action, table_name, record_id, new_data)
  VALUES (v_admin_id, 'approve_topup', 'wallet_topups', p_topup_id,
    jsonb_build_object('amount', v_topup.amount, 'user_id', v_topup.user_id, 'new_balance', v_new_balance));

  RETURN jsonb_build_object(
    'success', true,
    'topup_id', p_topup_id,
    'amount', v_topup.amount,
    'new_balance', v_new_balance
  );
END;
$$;

-- ============================================
-- 7. SECURE RPC: REJECT TOPUP (Admin only)
-- ============================================
CREATE OR REPLACE FUNCTION secure_reject_topup(
  p_topup_id UUID,
  p_admin_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_topup RECORD;
  v_admin_id UUID;
BEGIN
  v_admin_id := auth.uid();

  IF NOT is_admin() THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized - Admin only');
  END IF;

  SELECT * INTO v_topup
  FROM wallet_topups
  WHERE id = p_topup_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Topup request not found');
  END IF;

  IF v_topup.status != 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Topup already processed');
  END IF;

  UPDATE wallet_topups
  SET status = 'rejected', admin_notes = p_admin_notes, processed_at = NOW(), updated_at = NOW()
  WHERE id = p_topup_id;

  INSERT INTO audit_logs (user_id, action, table_name, record_id, new_data)
  VALUES (v_admin_id, 'reject_topup', 'wallet_topups', p_topup_id,
    jsonb_build_object('user_id', v_topup.user_id, 'amount', v_topup.amount));

  RETURN jsonb_build_object('success', true, 'topup_id', p_topup_id);
END;
$$;

-- ============================================
-- 8. SECURE RPC: APPROVE WITHDRAWAL (Admin only)
-- ============================================
CREATE OR REPLACE FUNCTION secure_approve_withdrawal(
  p_withdrawal_id UUID,
  p_admin_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_withdrawal RECORD;
  v_wallet RECORD;
  v_new_balance NUMERIC(12,2);
  v_admin_id UUID;
BEGIN
  v_admin_id := auth.uid();

  IF NOT is_admin() THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized - Admin only');
  END IF;

  -- Lock and get withdrawal
  SELECT * INTO v_withdrawal
  FROM withdrawals
  WHERE id = p_withdrawal_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Withdrawal not found');
  END IF;

  IF v_withdrawal.status != 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Withdrawal already processed');
  END IF;

  -- Lock and get wallet
  SELECT * INTO v_wallet
  FROM wallets
  WHERE user_id = v_withdrawal.user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Wallet not found');
  END IF;

  -- Validate balance (double-check server side)
  IF v_wallet.balance < v_withdrawal.amount THEN
    RETURN jsonb_build_object('success', false, 'error', 'Insufficient balance');
  END IF;

  -- Calculate new balance
  v_new_balance := v_wallet.balance - v_withdrawal.amount;

  -- Deduct from wallet
  UPDATE wallets
  SET balance = v_new_balance, updated_at = NOW()
  WHERE id = v_wallet.id;

  -- Update withdrawal status
  UPDATE withdrawals
  SET status = 'approved', admin_notes = p_admin_notes, processed_at = NOW(), updated_at = NOW()
  WHERE id = p_withdrawal_id;

  -- Insert wallet transaction
  INSERT INTO wallet_transactions (
    wallet_id, user_id, type, amount, balance_before, balance_after,
    reference_type, reference_id, description, status
  ) VALUES (
    v_wallet.id, v_withdrawal.user_id, 'debit', v_withdrawal.amount,
    v_wallet.balance, v_new_balance, 'withdrawal', p_withdrawal_id,
    'Withdrawal to ' || v_withdrawal.bank_name, 'success'
  );

  -- Insert audit log
  INSERT INTO audit_logs (user_id, action, table_name, record_id, new_data)
  VALUES (v_admin_id, 'approve_withdrawal', 'withdrawals', p_withdrawal_id,
    jsonb_build_object('amount', v_withdrawal.amount, 'user_id', v_withdrawal.user_id, 'new_balance', v_new_balance));

  RETURN jsonb_build_object(
    'success', true,
    'withdrawal_id', p_withdrawal_id,
    'amount', v_withdrawal.amount,
    'new_balance', v_new_balance
  );
END;
$$;

-- ============================================
-- 9. SECURE RPC: CREATE WITHDRAWAL REQUEST
-- ============================================
CREATE OR REPLACE FUNCTION secure_create_withdrawal(
  p_amount NUMERIC(12,2),
  p_bank_name TEXT,
  p_account_number TEXT,
  p_account_name TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_user_email TEXT;
  v_wallet RECORD;
  v_min_withdrawal NUMERIC(12,2) := 50000; -- Minimum Rp 50,000
  v_withdrawal_id UUID;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  -- Get user email
  SELECT email INTO v_user_email FROM profiles WHERE id = v_user_id;

  -- Validate minimum amount
  IF p_amount < v_min_withdrawal THEN
    RETURN jsonb_build_object('success', false, 'error', 'Minimum withdrawal is Rp 50,000');
  END IF;

  -- Lock and get wallet
  SELECT * INTO v_wallet
  FROM wallets
  WHERE user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Wallet not found');
  END IF;

  -- Validate balance
  IF v_wallet.balance < p_amount THEN
    RETURN jsonb_build_object('success', false, 'error', 'Insufficient balance');
  END IF;

  -- Check for pending withdrawals (rate limiting)
  IF EXISTS (
    SELECT 1 FROM withdrawals 
    WHERE user_id = v_user_id AND status = 'pending'
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'You have a pending withdrawal request');
  END IF;

  -- Create withdrawal request
  INSERT INTO withdrawals (user_id, user_email, amount, bank_name, account_number, account_name, status)
  VALUES (v_user_id, v_user_email, p_amount, p_bank_name, p_account_number, p_account_name, 'pending')
  RETURNING id INTO v_withdrawal_id;

  -- Insert audit log
  INSERT INTO audit_logs (user_id, action, table_name, record_id, new_data)
  VALUES (v_user_id, 'create_withdrawal', 'withdrawals', v_withdrawal_id,
    jsonb_build_object('amount', p_amount, 'bank', p_bank_name));

  RETURN jsonb_build_object(
    'success', true,
    'withdrawal_id', v_withdrawal_id,
    'amount', p_amount
  );
END;
$$;

-- ============================================
-- 10. SECURE RPC: CALCULATE COMMISSION
-- Only triggers when order is paid
-- ============================================
CREATE OR REPLACE FUNCTION secure_calculate_commission(
  p_order_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_voucher RECORD;
  v_commission_rate NUMERIC(5,2);
  v_commission_amount NUMERIC(12,2);
  v_affiliate_earnings NUMERIC(12,2);
BEGIN
  -- Get order
  SELECT * INTO v_order
  FROM orders
  WHERE id = p_order_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;

  -- Only process paid orders
  IF v_order.status != 'paid' AND v_order.status != 'completed' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not paid');
  END IF;

  -- Check if voucher was used
  IF v_order.voucher_code IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No voucher used');
  END IF;

  -- Get voucher and affiliate info
  SELECT * INTO v_voucher
  FROM vouchers
  WHERE code = v_order.voucher_code AND affiliate_user_id IS NOT NULL;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not an affiliate voucher');
  END IF;

  -- Prevent self-referral
  IF v_voucher.affiliate_user_id = v_order.user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Self-referral not allowed');
  END IF;

  -- Check if commission already exists (idempotency)
  IF EXISTS (SELECT 1 FROM commissions WHERE order_id = p_order_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Commission already calculated');
  END IF;

  -- Calculate affiliate's total earnings to determine tier
  SELECT COALESCE(SUM(amount), 0) INTO v_affiliate_earnings
  FROM commissions
  WHERE affiliate_user_id = v_voucher.affiliate_user_id
    AND status IN ('approved', 'paid');

  -- Determine commission rate based on tier
  IF v_affiliate_earnings >= 5000000 THEN
    v_commission_rate := 15.00; -- 15% for 5M+
  ELSIF v_affiliate_earnings >= 2000000 THEN
    v_commission_rate := 10.00; -- 10% for 2M+
  ELSIF v_affiliate_earnings >= 500000 THEN
    v_commission_rate := 7.00;  -- 7% for 500K+
  ELSE
    v_commission_rate := 5.00;  -- 5% base rate
  END IF;

  -- Calculate commission amount
  v_commission_amount := v_order.final_amount * (v_commission_rate / 100);

  -- Insert commission
  INSERT INTO commissions (
    order_id, voucher_code, affiliate_user_id, order_amount,
    commission_rate, amount, status
  ) VALUES (
    p_order_id, v_order.voucher_code, v_voucher.affiliate_user_id,
    v_order.final_amount, v_commission_rate, v_commission_amount, 'pending'
  );

  RETURN jsonb_build_object(
    'success', true,
    'commission_amount', v_commission_amount,
    'commission_rate', v_commission_rate,
    'affiliate_user_id', v_voucher.affiliate_user_id
  );
END;
$$;

-- ============================================
-- 11. TRIGGER: Auto-calculate commission on order paid
-- ============================================
CREATE OR REPLACE FUNCTION trigger_calculate_commission()
RETURNS TRIGGER AS $$
BEGIN
  -- Only trigger when status changes to 'paid'
  IF NEW.status = 'paid' AND (OLD.status IS NULL OR OLD.status != 'paid') THEN
    PERFORM secure_calculate_commission(NEW.id);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_order_paid_calculate_commission ON orders;
CREATE TRIGGER on_order_paid_calculate_commission
  AFTER UPDATE OF status ON orders
  FOR EACH ROW
  EXECUTE FUNCTION trigger_calculate_commission();

-- ============================================
-- 12. SECURE RPC: VALIDATE ORDER (Server-side price validation)
-- ============================================
CREATE OR REPLACE FUNCTION secure_validate_order(
  p_items JSONB,
  p_voucher_code TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item JSONB;
  v_product RECORD;
  v_variant RECORD;
  v_total NUMERIC(12,2) := 0;
  v_discount NUMERIC(12,2) := 0;
  v_voucher RECORD;
  v_validated_items JSONB := '[]'::JSONB;
BEGIN
  -- Validate each item
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    -- Get product from database
    SELECT * INTO v_product
    FROM products
    WHERE id = (v_item->>'product_id')::UUID AND is_active = true;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'error', 'Product not found: ' || (v_item->>'product_id'));
    END IF;

    -- Check if variant is specified
    IF v_item->>'variant_id' IS NOT NULL THEN
      SELECT * INTO v_variant
      FROM product_variants
      WHERE id = (v_item->>'variant_id')::UUID AND product_id = v_product.id;

      IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Variant not found');
      END IF;

      -- Use variant price
      v_total := v_total + (v_variant.price * COALESCE((v_item->>'quantity')::INT, 1));
    ELSE
      -- Use product price
      v_total := v_total + (v_product.price * COALESCE((v_item->>'quantity')::INT, 1));
    END IF;

    -- Add to validated items
    v_validated_items := v_validated_items || jsonb_build_object(
      'product_id', v_product.id,
      'product_name', v_product.name,
      'price', COALESCE(v_variant.price, v_product.price),
      'quantity', COALESCE((v_item->>'quantity')::INT, 1)
    );
  END LOOP;

  -- Validate voucher if provided
  IF p_voucher_code IS NOT NULL AND p_voucher_code != '' THEN
    SELECT * INTO v_voucher
    FROM vouchers
    WHERE code = UPPER(p_voucher_code)
      AND is_active = true
      AND (valid_until IS NULL OR valid_until > NOW())
      AND (max_usage = 0 OR used_count < max_usage);

    IF FOUND THEN
      IF v_total >= v_voucher.min_purchase THEN
        IF v_voucher.discount_type = 'percent' THEN
          v_discount := v_total * (v_voucher.discount_value / 100);
          IF v_voucher.max_discount IS NOT NULL AND v_discount > v_voucher.max_discount THEN
            v_discount := v_voucher.max_discount;
          END IF;
        ELSE
          v_discount := v_voucher.discount_value;
        END IF;
      END IF;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'items', v_validated_items,
    'subtotal', v_total,
    'discount', v_discount,
    'total', v_total - v_discount,
    'voucher_valid', v_voucher IS NOT NULL
  );
END;
$$;

-- ============================================
-- 13. RATE LIMITING TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS rate_limits (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  count INT DEFAULT 1,
  window_start TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, action)
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_user_action ON rate_limits(user_id, action);

-- ============================================
-- 14. RATE LIMIT CHECK FUNCTION
-- ============================================
CREATE OR REPLACE FUNCTION check_rate_limit(
  p_action TEXT,
  p_max_count INT DEFAULT 10,
  p_window_minutes INT DEFAULT 60
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_rate_limit RECORD;
BEGIN
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT * INTO v_rate_limit
  FROM rate_limits
  WHERE user_id = v_user_id AND action = p_action
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO rate_limits (user_id, action, count, window_start)
    VALUES (v_user_id, p_action, 1, NOW());
    RETURN true;
  END IF;

  -- Reset if window expired
  IF v_rate_limit.window_start < NOW() - (p_window_minutes || ' minutes')::INTERVAL THEN
    UPDATE rate_limits
    SET count = 1, window_start = NOW()
    WHERE id = v_rate_limit.id;
    RETURN true;
  END IF;

  -- Check limit
  IF v_rate_limit.count >= p_max_count THEN
    RETURN false;
  END IF;

  -- Increment count
  UPDATE rate_limits
  SET count = count + 1
  WHERE id = v_rate_limit.id;

  RETURN true;
END;
$$;

-- ============================================
-- 15. SECURE RPC: CREATE TOPUP REQUEST (with rate limiting)
-- ============================================
CREATE OR REPLACE FUNCTION secure_create_topup(
  p_amount NUMERIC(12,2),
  p_method TEXT DEFAULT 'qris'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_topup_id UUID;
  v_min_amount NUMERIC(12,2) := 10000;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  -- Rate limit: max 5 topup requests per hour
  IF NOT check_rate_limit('topup', 5, 60) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Too many requests. Please wait.');
  END IF;

  -- Validate minimum amount
  IF p_amount < v_min_amount THEN
    RETURN jsonb_build_object('success', false, 'error', 'Minimum topup is Rp 10,000');
  END IF;

  -- Create topup request
  INSERT INTO wallet_topups (user_id, amount, method, status)
  VALUES (v_user_id, p_amount, p_method, 'pending')
  RETURNING id INTO v_topup_id;

  -- Audit log
  INSERT INTO audit_logs (user_id, action, table_name, record_id, new_data)
  VALUES (v_user_id, 'create_topup', 'wallet_topups', v_topup_id,
    jsonb_build_object('amount', p_amount, 'method', p_method));

  RETURN jsonb_build_object(
    'success', true,
    'topup_id', v_topup_id,
    'amount', p_amount
  );
END;
$$;

-- ============================================
-- 16. PREVENT DIRECT WALLET UPDATES (except via RPC)
-- ============================================
-- Revoke direct update on wallets from authenticated users
-- Only SECURITY DEFINER functions can update

-- Remove any existing policies that allow direct updates
DROP POLICY IF EXISTS "Users can update own wallet" ON wallets;

-- Ensure only admin or system functions can update wallets
DROP POLICY IF EXISTS "System can update wallets" ON wallets;
CREATE POLICY "System can update wallets" ON wallets
  FOR UPDATE USING (is_admin());

-- ============================================
-- 17. GRANT EXECUTE ON RPC FUNCTIONS
-- ============================================
GRANT EXECUTE ON FUNCTION secure_pay_with_wallet(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION secure_approve_topup(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION secure_reject_topup(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION secure_approve_withdrawal(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION secure_create_withdrawal(NUMERIC, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION secure_calculate_commission(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION secure_validate_order(JSONB, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION secure_create_topup(NUMERIC, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION check_rate_limit(TEXT, INT, INT) TO authenticated;

-- ============================================
-- SECURITY HARDENING COMPLETE
-- ============================================
-- Summary of protections:
-- 1. Row Level Security on all sensitive tables
-- 2. Secure RPC functions with row locking for financial operations
-- 3. Idempotency checks to prevent duplicate processing
-- 4. Server-side validation for prices and vouchers
-- 5. Rate limiting to prevent abuse
-- 6. Audit logging for all sensitive operations
-- 7. Self-referral prevention for affiliates
-- 8. Minimum amount validation for withdrawals and topups
-- 9. Balance validation before any deduction
-- 10. Admin-only approval for topups and withdrawals
