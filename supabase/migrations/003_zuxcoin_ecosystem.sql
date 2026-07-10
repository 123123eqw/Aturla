-- ============================================
-- ZUXOP ECOSYSTEM: ZUX Coin + Payment Gateway + Cashback
-- Run this in Supabase SQL Editor
-- ============================================

-- ============================================
-- 1. EXTEND ORDERS TABLE
-- ============================================
ALTER TABLE orders 
  ADD COLUMN IF NOT EXISTS coin_used BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS coin_earned BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_gateway TEXT DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS payment_url TEXT,
  ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'pending' 
    CHECK (payment_status IN ('pending', 'paid', 'expired', 'failed', 'refunded')),
  ADD COLUMN IF NOT EXISTS gateway_ref TEXT,
  ADD COLUMN IF NOT EXISTS gateway_payload JSONB DEFAULT '{}';

-- Index for payment lookups
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON orders(payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_gateway_ref ON orders(gateway_ref);
CREATE INDEX IF NOT EXISTS idx_orders_expires_at ON orders(expires_at);

-- ============================================
-- 2. EXTEND PRODUCT VARIANTS (Cashback)
-- ============================================
ALTER TABLE product_variants
  ADD COLUMN IF NOT EXISTS cashback_type TEXT DEFAULT 'percentage' 
    CHECK (cashback_type IN ('percentage', 'fixed')),
  ADD COLUMN IF NOT EXISTS cashback_value INTEGER DEFAULT 0;

-- ============================================
-- 3. ZUX COIN BALANCE TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS user_coins (
  user_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  balance BIGINT NOT NULL DEFAULT 0 CHECK (balance >= 0),
  reserved BIGINT NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  total_earned BIGINT NOT NULL DEFAULT 0,
  total_spent BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_coins_balance ON user_coins(balance);

-- ============================================
-- 4. COIN TRANSACTIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS coin_transactions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('earn', 'reserve', 'spend', 'release', 'expire', 'bonus', 'refund')),
  amount BIGINT NOT NULL CHECK (amount > 0),
  balance_before BIGINT NOT NULL DEFAULT 0,
  balance_after BIGINT NOT NULL DEFAULT 0,
  reference_id UUID,
  reference_type TEXT,
  description TEXT,
  expired_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coin_tx_user_id ON coin_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_coin_tx_type ON coin_transactions(type);
CREATE INDEX IF NOT EXISTS idx_coin_tx_reference ON coin_transactions(user_id, type, expired_at) 
  WHERE type = 'earn' AND expired_at IS NOT NULL;

-- ============================================
-- 5. RLS POLICIES
-- ============================================
ALTER TABLE user_coins ENABLE ROW LEVEL SECURITY;
ALTER TABLE coin_transactions ENABLE ROW LEVEL SECURITY;

-- User can view own coin balance
DROP POLICY IF EXISTS "users_view_own_coins" ON user_coins;
CREATE POLICY "users_view_own_coins" ON user_coins
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Admin can view all
DROP POLICY IF EXISTS "admin_manage_coins" ON user_coins;
CREATE POLICY "admin_manage_coins" ON user_coins
  FOR ALL TO authenticated
  USING (is_admin());

-- User can view own coin transactions
DROP POLICY IF EXISTS "users_view_own_coin_tx" ON coin_transactions;
CREATE POLICY "users_view_own_coin_tx" ON coin_transactions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Admin can view all coin transactions
DROP POLICY IF EXISTS "admin_manage_coin_tx" ON coin_transactions;
CREATE POLICY "admin_manage_coin_tx" ON coin_transactions
  FOR ALL TO authenticated
  USING (is_admin());

-- System can insert coin transactions (for RPC functions)
DROP POLICY IF EXISTS "system_insert_coin_tx" ON coin_transactions;
CREATE POLICY "system_insert_coin_tx" ON coin_transactions
  FOR INSERT TO authenticated
  WITH CHECK (true);

-- System can manage user_coins (for RPC functions)
DROP POLICY IF EXISTS "system_manage_user_coins" ON user_coins;
CREATE POLICY "system_manage_user_coins" ON user_coins
  FOR ALL TO authenticated
  USING (true)
  WITH CHECK (true);

-- ============================================
-- 6. TRIGGERS
-- ============================================
DROP TRIGGER IF EXISTS update_user_coins_updated_at ON user_coins;
CREATE TRIGGER update_user_coins_updated_at
  BEFORE UPDATE ON user_coins
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- 7. AUTO-CREATE COIN WALLET ON SIGNUP
-- Update the existing handle_new_user function
-- ============================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, role, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    'user',
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture')
  );
  
  -- Create ZUXPay wallet
  INSERT INTO public.wallets (user_id, balance)
  VALUES (NEW.id, 0)
  ON CONFLICT (user_id) DO NOTHING;
  
  -- Create ZUX Coin balance
  INSERT INTO public.user_coins (user_id, balance, reserved)
  VALUES (NEW.id, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 8. GET OR CREATE COIN BALANCE
-- ============================================
CREATE OR REPLACE FUNCTION get_or_create_coin_balance(p_user_id UUID)
RETURNS TABLE(balance BIGINT, reserved BIGINT, total_earned BIGINT, total_spent BIGINT) AS $$
BEGIN
  -- Try insert first (idempotent)
  INSERT INTO user_coins (user_id, balance, reserved, total_earned, total_spent)
  VALUES (p_user_id, 0, 0, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;
  
  RETURN QUERY
  SELECT uc.balance, uc.reserved, uc.total_earned, uc.total_spent
  FROM user_coins uc
  WHERE uc.user_id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 9. GET COIN BALANCE WITH DETAILS
-- Returns usable balance, reserved, expiring soon
-- ============================================
CREATE OR REPLACE FUNCTION get_coin_details(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_balance BIGINT;
  v_reserved BIGINT;
  v_total_earned BIGINT;
  v_total_spent BIGINT;
  v_expiring_7d BIGINT;
  v_expiry_breakdown JSONB;
BEGIN
  -- Ensure balance exists
  PERFORM get_or_create_coin_balance(p_user_id);
  
  -- Get current balance
  SELECT uc.balance, uc.reserved, uc.total_earned, uc.total_spent
  INTO v_balance, v_reserved, v_total_earned, v_total_spent
  FROM user_coins uc
  WHERE uc.user_id = p_user_id;
  
  -- Calculate coins expiring in 7 days
  -- Sum of earn transactions that expire within 7 days minus already spent
  SELECT COALESCE(SUM(ct.amount), 0)
  INTO v_expiring_7d
  FROM coin_transactions ct
  WHERE ct.user_id = p_user_id
    AND ct.type = 'earn'
    AND ct.expired_at IS NOT NULL
    AND ct.expired_at > NOW()
    AND ct.expired_at <= NOW() + INTERVAL '7 days';
  
  -- Expiry breakdown (next 30 days, grouped by week)
  SELECT COALESCE(jsonb_agg(row_to_json(breakdown)), '[]'::jsonb)
  INTO v_expiry_breakdown
  FROM (
    SELECT 
      date_trunc('week', ct.expired_at)::date as week_start,
      SUM(ct.amount) as amount
    FROM coin_transactions ct
    WHERE ct.user_id = p_user_id
      AND ct.type = 'earn'
      AND ct.expired_at IS NOT NULL
      AND ct.expired_at > NOW()
      AND ct.expired_at <= NOW() + INTERVAL '30 days'
    GROUP BY date_trunc('week', ct.expired_at)
    ORDER BY week_start
  ) breakdown;
  
  RETURN jsonb_build_object(
    'balance', v_balance,
    'usable', v_balance - v_reserved,
    'reserved', v_reserved,
    'total_earned', v_total_earned,
    'total_spent', v_total_spent,
    'expiring_7d', v_expiring_7d,
    'expiry_breakdown', v_expiry_breakdown
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 10. RESERVE COINS (at checkout)
-- Atomically reserves coins, prevents double-spend
-- ============================================
CREATE OR REPLACE FUNCTION reserve_coins(
  p_user_id UUID,
  p_amount BIGINT,
  p_order_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_balance BIGINT;
  v_reserved BIGINT;
  v_usable BIGINT;
BEGIN
  -- Lock the row to prevent race conditions
  SELECT uc.balance, uc.reserved
  INTO v_balance, v_reserved
  FROM user_coins uc
  WHERE uc.user_id = p_user_id
  FOR UPDATE;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Coin balance not found');
  END IF;
  
  v_usable := v_balance - v_reserved;
  
  -- Validate
  IF p_amount <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid amount');
  END IF;
  
  IF p_amount > v_usable THEN
    RETURN jsonb_build_object('success', false, 'error', 'Insufficient usable coin balance');
  END IF;
  
  -- Check for duplicate reservation
  IF EXISTS (
    SELECT 1 FROM coin_transactions
    WHERE reference_id = p_order_id AND type = 'reserve'
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Coins already reserved for this order');
  END IF;
  
  -- Update reserved amount
  UPDATE user_coins
  SET reserved = reserved + p_amount, updated_at = NOW()
  WHERE user_id = p_user_id;
  
  -- Insert reserve transaction
  INSERT INTO coin_transactions (user_id, type, amount, balance_before, balance_after, reference_id, reference_type, description)
  VALUES (p_user_id, 'reserve', p_amount, v_balance, v_balance, p_order_id, 'order', 'Coin reserved for order');
  
  RETURN jsonb_build_object('success', true, 'reserved', p_amount, 'remaining_usable', v_usable - p_amount);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 11. CONFIRM COIN SPEND (after payment success)
-- Converts reserved coins to spent
-- ============================================
CREATE OR REPLACE FUNCTION confirm_coin_spend(
  p_user_id UUID,
  p_order_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_reserve_amount BIGINT;
  v_balance BIGINT;
BEGIN
  -- Find the reserve transaction
  SELECT ct.amount INTO v_reserve_amount
  FROM coin_transactions ct
  WHERE ct.user_id = p_user_id
    AND ct.reference_id = p_order_id
    AND ct.type = 'reserve'
  LIMIT 1;
  
  IF v_reserve_amount IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No reservation found for this order');
  END IF;
  
  -- Check not already spent
  IF EXISTS (
    SELECT 1 FROM coin_transactions
    WHERE reference_id = p_order_id AND type = 'spend'
  ) THEN
    RETURN jsonb_build_object('success', true, 'message', 'Already confirmed');
  END IF;
  
  -- Lock and update balance
  SELECT uc.balance INTO v_balance
  FROM user_coins uc
  WHERE uc.user_id = p_user_id
  FOR UPDATE;
  
  -- Deduct from balance and reserved
  UPDATE user_coins
  SET 
    balance = balance - v_reserve_amount,
    reserved = reserved - v_reserve_amount,
    total_spent = total_spent + v_reserve_amount,
    updated_at = NOW()
  WHERE user_id = p_user_id;
  
  -- Insert spend transaction
  INSERT INTO coin_transactions (user_id, type, amount, balance_before, balance_after, reference_id, reference_type, description)
  VALUES (p_user_id, 'spend', v_reserve_amount, v_balance, v_balance - v_reserve_amount, p_order_id, 'order', 'Coin spent for order payment');
  
  RETURN jsonb_build_object('success', true, 'spent', v_reserve_amount);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 12. RELEASE RESERVED COINS (on order expire/cancel)
-- ============================================
CREATE OR REPLACE FUNCTION release_reserved_coins(
  p_user_id UUID,
  p_order_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_reserve_amount BIGINT;
  v_balance BIGINT;
BEGIN
  -- Find the reserve transaction
  SELECT ct.amount INTO v_reserve_amount
  FROM coin_transactions ct
  WHERE ct.user_id = p_user_id
    AND ct.reference_id = p_order_id
    AND ct.type = 'reserve'
  LIMIT 1;
  
  IF v_reserve_amount IS NULL THEN
    RETURN jsonb_build_object('success', true, 'message', 'No reservation to release');
  END IF;
  
  -- Check not already released or spent
  IF EXISTS (
    SELECT 1 FROM coin_transactions
    WHERE reference_id = p_order_id AND type IN ('release', 'spend')
  ) THEN
    RETURN jsonb_build_object('success', true, 'message', 'Already released or spent');
  END IF;
  
  -- Lock and update
  SELECT uc.balance INTO v_balance
  FROM user_coins uc
  WHERE uc.user_id = p_user_id
  FOR UPDATE;
  
  -- Release reserved amount
  UPDATE user_coins
  SET reserved = GREATEST(reserved - v_reserve_amount, 0), updated_at = NOW()
  WHERE user_id = p_user_id;
  
  -- Insert release transaction
  INSERT INTO coin_transactions (user_id, type, amount, balance_before, balance_after, reference_id, reference_type, description)
  VALUES (p_user_id, 'release', v_reserve_amount, v_balance, v_balance, p_order_id, 'order', 'Coin reservation released');
  
  RETURN jsonb_build_object('success', true, 'released', v_reserve_amount);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 13. EARN COINS (cashback after payment)
-- ============================================
CREATE OR REPLACE FUNCTION earn_coins(
  p_user_id UUID,
  p_amount BIGINT,
  p_order_id UUID,
  p_description TEXT DEFAULT 'Cashback reward'
)
RETURNS JSONB AS $$
DECLARE
  v_balance BIGINT;
  v_expired_at TIMESTAMP WITH TIME ZONE;
BEGIN
  IF p_amount <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid amount');
  END IF;
  
  -- Check not already earned for this order
  IF EXISTS (
    SELECT 1 FROM coin_transactions
    WHERE reference_id = p_order_id AND type = 'earn' AND user_id = p_user_id
  ) THEN
    RETURN jsonb_build_object('success', true, 'message', 'Already earned for this order');
  END IF;
  
  -- Coin expires in 90 days
  v_expired_at := NOW() + INTERVAL '90 days';
  
  -- Lock and update
  SELECT uc.balance INTO v_balance
  FROM user_coins uc
  WHERE uc.user_id = p_user_id
  FOR UPDATE;
  
  IF NOT FOUND THEN
    -- Auto-create
    INSERT INTO user_coins (user_id, balance, reserved, total_earned)
    VALUES (p_user_id, p_amount, 0, p_amount);
    v_balance := 0;
  ELSE
    UPDATE user_coins
    SET 
      balance = balance + p_amount,
      total_earned = total_earned + p_amount,
      updated_at = NOW()
    WHERE user_id = p_user_id;
  END IF;
  
  -- Insert earn transaction with expiry
  INSERT INTO coin_transactions (user_id, type, amount, balance_before, balance_after, reference_id, reference_type, description, expired_at)
  VALUES (p_user_id, 'earn', p_amount, v_balance, v_balance + p_amount, p_order_id, 'order', p_description, v_expired_at);
  
  -- Update order with coin earned
  UPDATE orders SET coin_earned = p_amount WHERE id = p_order_id;
  
  RETURN jsonb_build_object('success', true, 'earned', p_amount, 'expires_at', v_expired_at);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 14. CALCULATE CASHBACK FOR ORDER
-- Called after successful payment
-- ============================================
CREATE OR REPLACE FUNCTION calculate_and_earn_cashback(p_order_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_item JSONB;
  v_total_cashback BIGINT := 0;
  v_variant RECORD;
  v_item_cashback BIGINT;
BEGIN
  -- Get order
  SELECT * INTO v_order FROM orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;
  
  IF v_order.user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Guest order - no coin reward');
  END IF;
  
  -- Calculate cashback from each item's variant
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_order.items)
  LOOP
    -- Get variant cashback info
    IF v_item->>'variant_id' IS NOT NULL AND v_item->>'variant_id' != '' THEN
      SELECT pv.cashback_type, pv.cashback_value, pv.price
      INTO v_variant
      FROM product_variants pv
      WHERE pv.id = (v_item->>'variant_id')::UUID
        AND pv.cashback_value > 0;
      
      IF FOUND THEN
        IF v_variant.cashback_type = 'percentage' THEN
          v_item_cashback := FLOOR((v_item->>'price')::NUMERIC * v_variant.cashback_value / 100);
        ELSE
          v_item_cashback := v_variant.cashback_value;
        END IF;
        
        v_total_cashback := v_total_cashback + (v_item_cashback * COALESCE((v_item->>'quantity')::INTEGER, 1));
      END IF;
    END IF;
  END LOOP;
  
  -- Earn the cashback
  IF v_total_cashback > 0 THEN
    RETURN earn_coins(v_order.user_id, v_total_cashback, p_order_id, 'Cashback from order #' || v_order.invoice_code);
  END IF;
  
  RETURN jsonb_build_object('success', true, 'earned', 0, 'message', 'No cashback for this order');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 15. EXPIRE COINS (cron job - daily)
-- Expires coins past their expired_at date
-- ============================================
CREATE OR REPLACE FUNCTION expire_coins()
RETURNS JSONB AS $$
DECLARE
  v_expired_rec RECORD;
  v_total_expired BIGINT := 0;
  v_count INTEGER := 0;
BEGIN
  -- Find all expired earn transactions that haven't been expired yet
  FOR v_expired_rec IN
    SELECT 
      ct.user_id,
      SUM(ct.amount) as total_amount
    FROM coin_transactions ct
    WHERE ct.type = 'earn'
      AND ct.expired_at IS NOT NULL
      AND ct.expired_at <= NOW()
      -- Not already processed (no matching expire transaction)
      AND NOT EXISTS (
        SELECT 1 FROM coin_transactions ct2
        WHERE ct2.reference_id = ct.id
          AND ct2.type = 'expire'
      )
    GROUP BY ct.user_id
  LOOP
    -- Deduct expired coins from balance
    UPDATE user_coins
    SET 
      balance = GREATEST(balance - v_expired_rec.total_amount, 0),
      updated_at = NOW()
    WHERE user_id = v_expired_rec.user_id;
    
    -- Record expire transactions
    INSERT INTO coin_transactions (user_id, type, amount, description)
    SELECT 
      ct.user_id, 'expire', ct.amount,
      'Coin expired (earned on ' || ct.created_at::date || ')'
    FROM coin_transactions ct
    WHERE ct.user_id = v_expired_rec.user_id
      AND ct.type = 'earn'
      AND ct.expired_at IS NOT NULL
      AND ct.expired_at <= NOW()
      AND NOT EXISTS (
        SELECT 1 FROM coin_transactions ct2
        WHERE ct2.reference_id = ct.id AND ct2.type = 'expire'
      );
    
    v_total_expired := v_total_expired + v_expired_rec.total_amount;
    v_count := v_count + 1;
  END LOOP;
  
  RETURN jsonb_build_object(
    'success', true,
    'users_affected', v_count,
    'total_expired', v_total_expired
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 16. EXPIRE ORDERS + RELEASE COINS (cron job)
-- ============================================
CREATE OR REPLACE FUNCTION cleanup_expired_orders_with_coins()
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_count INTEGER := 0;
BEGIN
  FOR v_order IN
    SELECT id, user_id, coin_used, invoice_code
    FROM orders
    WHERE status = 'pending'
      AND expires_at IS NOT NULL
      AND expires_at < NOW()
  LOOP
    -- Mark order as expired
    UPDATE orders
    SET status = 'expired', payment_status = 'expired', updated_at = NOW()
    WHERE id = v_order.id;
    
    -- Release reserved coins if any
    IF v_order.user_id IS NOT NULL AND v_order.coin_used > 0 THEN
      PERFORM release_reserved_coins(v_order.user_id, v_order.id);
    END IF;
    
    v_count := v_count + 1;
  END LOOP;
  
  RETURN jsonb_build_object('success', true, 'expired_orders', v_count);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 17. PROCESS PAYMENT SUCCESS (webhook handler)
-- Idempotent - safe to call multiple times
-- ============================================
CREATE OR REPLACE FUNCTION process_payment_success(
  p_order_id UUID,
  p_gateway_ref TEXT DEFAULT NULL,
  p_gateway_payload JSONB DEFAULT '{}'
)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
BEGIN
  -- Get order with lock
  SELECT * INTO v_order
  FROM orders
  WHERE id = p_order_id
  FOR UPDATE;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;
  
  -- Idempotent check - already paid
  IF v_order.status = 'paid' OR v_order.status = 'completed' THEN
    RETURN jsonb_build_object('success', true, 'message', 'Already processed');
  END IF;
  
  -- Must be pending
  IF v_order.status != 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order is not pending, current status: ' || v_order.status);
  END IF;
  
  -- Update order to paid
  UPDATE orders
  SET 
    status = 'paid',
    payment_status = 'paid',
    paid_at = NOW(),
    gateway_ref = COALESCE(p_gateway_ref, gateway_ref),
    gateway_payload = CASE WHEN p_gateway_payload != '{}'::jsonb THEN p_gateway_payload ELSE gateway_payload END,
    updated_at = NOW()
  WHERE id = p_order_id;
  
  -- Confirm coin spend (convert reserve -> spend)
  IF v_order.user_id IS NOT NULL AND v_order.coin_used > 0 THEN
    PERFORM confirm_coin_spend(v_order.user_id, p_order_id);
  END IF;
  
  -- Calculate and earn cashback
  PERFORM calculate_and_earn_cashback(p_order_id);
  
  RETURN jsonb_build_object('success', true, 'order_id', p_order_id, 'invoice_code', v_order.invoice_code);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 18. PROCESS PAYMENT FAILED/EXPIRED
-- ============================================
CREATE OR REPLACE FUNCTION process_payment_failed(
  p_order_id UUID,
  p_status TEXT DEFAULT 'expired'
)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
BEGIN
  SELECT * INTO v_order
  FROM orders
  WHERE id = p_order_id
  FOR UPDATE;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;
  
  -- Idempotent
  IF v_order.status IN ('expired', 'cancelled', 'failed') THEN
    RETURN jsonb_build_object('success', true, 'message', 'Already processed');
  END IF;
  
  -- Can't fail a paid order
  IF v_order.status IN ('paid', 'completed') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Cannot fail a paid order');
  END IF;
  
  -- Update order
  UPDATE orders
  SET 
    status = p_status,
    payment_status = p_status,
    updated_at = NOW()
  WHERE id = p_order_id;
  
  -- Release reserved coins
  IF v_order.user_id IS NOT NULL AND v_order.coin_used > 0 THEN
    PERFORM release_reserved_coins(v_order.user_id, p_order_id);
  END IF;
  
  RETURN jsonb_build_object('success', true, 'order_id', p_order_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 19. CHECKOUT WITH COINS (creates order + reserves coins)
-- Single atomic operation for checkout
-- ============================================
CREATE OR REPLACE FUNCTION checkout_with_coins(
  p_user_id UUID,
  p_invoice_code TEXT,
  p_customer_name TEXT,
  p_customer_email TEXT,
  p_customer_whatsapp TEXT,
  p_total_amount NUMERIC,
  p_discount_amount NUMERIC DEFAULT 0,
  p_coin_used BIGINT DEFAULT 0,
  p_payment_method TEXT DEFAULT 'bank_transfer',
  p_payment_gateway TEXT DEFAULT 'manual',
  p_voucher_code TEXT DEFAULT NULL,
  p_items JSONB DEFAULT '[]',
  p_notes TEXT DEFAULT NULL,
  p_expires_minutes INTEGER DEFAULT 30
)
RETURNS JSONB AS $$
DECLARE
  v_final_amount NUMERIC;
  v_order_id UUID;
  v_expires_at TIMESTAMP WITH TIME ZONE;
  v_coin_result JSONB;
  v_max_coin BIGINT;
BEGIN
  -- Calculate final amount
  v_final_amount := p_total_amount - p_discount_amount - p_coin_used;
  
  IF v_final_amount < 0 THEN
    v_final_amount := 0;
  END IF;
  
  -- Validate coin usage
  IF p_coin_used > 0 THEN
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('success', false, 'error', 'Must be logged in to use coins');
    END IF;
    
    -- Max 20% of total after discount
    v_max_coin := FLOOR((p_total_amount - p_discount_amount) * 0.20);
    
    IF p_coin_used > v_max_coin THEN
      RETURN jsonb_build_object('success', false, 'error', 'Coin usage exceeds 20% limit. Max: ' || v_max_coin);
    END IF;
  END IF;
  
  -- Set expiry
  v_expires_at := NOW() + (p_expires_minutes || ' minutes')::INTERVAL;
  
  -- Create order
  INSERT INTO orders (
    invoice_code, user_id, customer_name, customer_email, customer_whatsapp,
    total_amount, discount_amount, final_amount, coin_used,
    status, payment_method, payment_gateway, payment_status,
    voucher_code, items, notes, expires_at
  ) VALUES (
    p_invoice_code, p_user_id, p_customer_name, p_customer_email, p_customer_whatsapp,
    p_total_amount, p_discount_amount, v_final_amount, p_coin_used,
    'pending', p_payment_method, p_payment_gateway, 'pending',
    p_voucher_code, p_items, p_notes, v_expires_at
  )
  RETURNING id INTO v_order_id;
  
  -- Reserve coins if used
  IF p_coin_used > 0 AND p_user_id IS NOT NULL THEN
    v_coin_result := reserve_coins(p_user_id, p_coin_used, v_order_id);
    
    IF NOT (v_coin_result->>'success')::boolean THEN
      -- Rollback: delete the order
      DELETE FROM orders WHERE id = v_order_id;
      RETURN jsonb_build_object('success', false, 'error', 'Failed to reserve coins: ' || (v_coin_result->>'error'));
    END IF;
  END IF;
  
  RETURN jsonb_build_object(
    'success', true,
    'order_id', v_order_id,
    'invoice_code', p_invoice_code,
    'final_amount', v_final_amount,
    'coin_used', p_coin_used,
    'expires_at', v_expires_at
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 20. GET COIN HISTORY (paginated)
-- ============================================
CREATE OR REPLACE FUNCTION get_coin_history(
  p_user_id UUID,
  p_limit INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0
)
RETURNS JSONB AS $$
DECLARE
  v_transactions JSONB;
  v_total BIGINT;
BEGIN
  SELECT COUNT(*) INTO v_total
  FROM coin_transactions
  WHERE user_id = p_user_id;
  
  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  INTO v_transactions
  FROM (
    SELECT 
      ct.id,
      ct.type,
      ct.amount,
      ct.balance_before,
      ct.balance_after,
      ct.reference_id,
      ct.reference_type,
      ct.description,
      ct.expired_at,
      ct.created_at
    FROM coin_transactions ct
    WHERE ct.user_id = p_user_id
    ORDER BY ct.created_at DESC
    LIMIT p_limit OFFSET p_offset
  ) t;
  
  RETURN jsonb_build_object(
    'transactions', v_transactions,
    'total', v_total,
    'limit', p_limit,
    'offset', p_offset
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 21. ENABLE REALTIME FOR NEW TABLES
-- ============================================
-- Add user_coins to realtime publication (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'user_coins'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE user_coins;
  END IF;
END $$;

-- ============================================
-- 22. CRON JOBS (set up via Supabase Dashboard > pg_cron)
-- ============================================
-- Expire coins daily at 2 AM UTC
-- SELECT cron.schedule('expire-coins', '0 2 * * *', 'SELECT expire_coins()');

-- Cleanup expired orders every 15 minutes
-- SELECT cron.schedule('cleanup-expired-orders', '*/15 * * * *', 'SELECT cleanup_expired_orders_with_coins()');

-- ============================================
-- DONE!
-- ============================================
SELECT 'ZUX Coin ecosystem schema created successfully!' as result;
