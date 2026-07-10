-- ============================================
-- FIX: Prevent double orders from wallet payment
-- Problem: Race condition allows duplicate orders when user double-clicks
-- Solution: 
--   1. Update secure_wallet_payment to include all needed fields
--   2. Add idempotency check to prevent duplicate orders within short window
-- ============================================

-- Drop existing function first to avoid parameter conflict
DROP FUNCTION IF EXISTS secure_wallet_payment(UUID, NUMERIC, JSONB);

-- 1. Enhanced secure_wallet_payment with coin_used, payment_gateway support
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
  v_recent_duplicate UUID;
BEGIN
  -- 1. Validate user matches auth
  IF p_user_id != auth.uid() THEN
    RETURN json_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  -- 2. Check for duplicate order within last 30 seconds (same user, same amount)
  -- This prevents double-click creating two orders
  SELECT id INTO v_recent_duplicate
  FROM orders
  WHERE user_id = p_user_id
    AND final_amount = p_amount
    AND payment_method = 'wallet'
    AND created_at > NOW() - INTERVAL '30 seconds'
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_recent_duplicate IS NOT NULL THEN
    -- Return the existing order instead of creating a duplicate
    SELECT invoice_code INTO v_invoice_code FROM orders WHERE id = v_recent_duplicate;
    RETURN json_build_object(
      'success', true,
      'order_id', v_recent_duplicate,
      'invoice_code', v_invoice_code,
      'balance_remaining', (SELECT balance FROM wallets WHERE user_id = p_user_id),
      'deduplicated', true
    );
  END IF;

  -- 3. Get wallet balance with lock (FOR UPDATE prevents concurrent reads)
  SELECT balance INTO v_wallet_balance
  FROM wallets
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF v_wallet_balance IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Wallet not found');
  END IF;

  -- 4. Validate sufficient balance
  IF v_wallet_balance < p_amount THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient balance');
  END IF;

  -- 5. Debit wallet
  PERFORM secure_wallet_debit(
    p_user_id,
    p_amount,
    'Pembayaran order',
    'order',
    NULL
  );

  -- 6. Create order with paid status (atomic with debit)
  INSERT INTO orders (
    invoice_code, customer_name, customer_email, customer_whatsapp,
    total_amount, discount_amount, final_amount,
    coin_used, status, payment_method, payment_gateway, payment_status,
    voucher_code, items, paid_at, user_id
  )
  SELECT 
    p_order_data->>'invoice_code',
    p_order_data->>'customer_name',
    p_order_data->>'customer_email',
    p_order_data->>'customer_whatsapp',
    (p_order_data->>'total_amount')::NUMERIC,
    COALESCE((p_order_data->>'discount_amount')::NUMERIC, 0),
    (p_order_data->>'final_amount')::NUMERIC,
    COALESCE((p_order_data->>'coin_used')::BIGINT, 0),
    'paid',
    'wallet',
    'wallet',
    'paid',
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

-- 2. Add index to speed up duplicate detection query
CREATE INDEX IF NOT EXISTS idx_orders_user_wallet_dedup 
ON orders (user_id, final_amount, payment_method, created_at DESC)
WHERE payment_method = 'wallet';
