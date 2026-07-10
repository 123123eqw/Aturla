-- ============================================
-- ZUXOP ECOSYSTEM: COMPLETE PRODUCTION SCHEMA
-- Part 3: Payment Processing & Order Integration
-- ============================================

-- ============================================
-- ENHANCED PAYMENT SUCCESS FLOW
-- ============================================

-- 1. Complete Payment Success Handler (Idempotent)
CREATE OR REPLACE FUNCTION process_payment_success_complete(
  p_order_id UUID,
  p_gateway_ref TEXT DEFAULT NULL,
  p_gateway_payload JSONB DEFAULT '{}',
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_result JSONB;
  v_coin_result JSONB;
  v_cashback_result JSONB;
  v_affiliate_result JSONB;
BEGIN
  -- Idempotency check via webhook_logs
  IF p_idempotency_key IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM webhook_logs 
      WHERE idempotency_key = p_idempotency_key 
        AND status IN ('processed', 'received')
    ) THEN
      RETURN jsonb_build_object(
        'success', true, 
        'message', 'Already processed (idempotency)',
        'order_id', p_order_id
      );
    END IF;
  END IF;
  
  -- Get order with lock
  SELECT * INTO v_order
  FROM orders
  WHERE id = p_order_id
  FOR UPDATE;
  
  IF v_order IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;
  
  -- Idempotent check - already paid
  IF v_order.status IN ('paid', 'completed') THEN
    RETURN jsonb_build_object(
      'success', true, 
      'message', 'Already processed',
      'order_id', p_order_id,
      'invoice_code', v_order.invoice_code
    );
  END IF;
  
  -- Must be pending
  IF v_order.status != 'pending' THEN
    RETURN jsonb_build_object(
      'success', false, 
      'error', 'Order is not pending, current status: ' || v_order.status
    );
  END IF;
  
  -- Update order to paid
  UPDATE orders
  SET 
    status = 'paid',
    payment_status = 'paid',
    paid_at = NOW(),
    gateway_ref = COALESCE(p_gateway_ref, gateway_ref),
    gateway_payload = CASE 
      WHEN p_gateway_payload != '{}'::jsonb THEN p_gateway_payload 
      ELSE gateway_payload 
    END,
    updated_at = NOW()
  WHERE id = p_order_id;
  
  -- 1. Confirm coin spend (convert reserve -> spend)
  IF v_order.user_id IS NOT NULL AND v_order.coin_used > 0 THEN
    v_coin_result := confirm_coin_spend(v_order.user_id, p_order_id);
    
    IF NOT (v_coin_result->>'success')::boolean THEN
      -- Log but don't fail - coins can be handled manually
      RAISE WARNING 'Coin spend confirmation failed: %', v_coin_result->>'error';
    END IF;
  END IF;
  
  -- 2. Calculate and earn cashback
  v_cashback_result := calculate_and_earn_cashback(p_order_id);
  
  -- 3. Process affiliate commission
  v_affiliate_result := calculate_affiliate_commission(p_order_id);
  
  -- 4. Decrease product stock for auto-delivery items
  PERFORM process_auto_delivery(p_order_id);
  
  -- 5. Log webhook
  INSERT INTO webhook_logs (
    source, event_type, order_id, status, 
    payload, idempotency_key, processed_at, processed_by
  ) VALUES (
    v_order.payment_gateway, 'payment_success', p_order_id, 'processed',
    p_gateway_payload, p_idempotency_key, NOW(), 'process_payment_success_complete'
  );
  
  -- 6. Track user event
  IF v_order.user_id IS NOT NULL THEN
    PERFORM log_security_event(
      v_order.user_id, 'payment_success', NULL, NULL, NULL,
      jsonb_build_object(
        'order_id', p_order_id,
        'amount', v_order.final_amount,
        'coin_used', v_order.coin_used,
        'coin_earned', COALESCE((v_cashback_result->>'earned')::BIGINT, 0)
      )
    );
  END IF;
  
  RETURN jsonb_build_object(
    'success', true,
    'order_id', p_order_id,
    'invoice_code', v_order.invoice_code,
    'coin_processed', v_coin_result,
    'cashback', v_cashback_result,
    'affiliate', v_affiliate_result
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Process Auto Delivery for Digital Accounts
CREATE OR REPLACE FUNCTION process_auto_delivery(p_order_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_item JSONB;
  v_account RECORD;
  v_delivered INTEGER := 0;
  v_failed INTEGER := 0;
BEGIN
  SELECT * INTO v_order FROM orders WHERE id = p_order_id;
  
  IF v_order IS NULL OR v_order.status != 'paid' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid order');
  END IF;
  
  -- For each item in order
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_order.items)
  LOOP
    -- Find available account for this product
    SELECT * INTO v_account
    FROM accounts
    WHERE product_id = (v_item->>'product_id')::UUID
      AND status = 'available'
    LIMIT 1;
    
    IF v_account IS NOT NULL THEN
      -- Mark account as sold
      UPDATE accounts
      SET status = 'sold',
          sold_to_order_id = p_order_id,
          sold_at = NOW(),
          updated_at = NOW()
      WHERE id = v_account.id;
      
      v_delivered := v_delivered + 1;
    ELSE
      v_failed := v_failed + 1;
    END IF;
  END LOOP;
  
  -- If all delivered, mark order as processing
  IF v_failed = 0 AND v_delivered > 0 THEN
    UPDATE orders
    SET status = 'processing',
        updated_at = NOW()
    WHERE id = p_order_id;
  END IF;
  
  RETURN jsonb_build_object(
    'success', true,
    'delivered', v_delivered,
    'failed', v_failed
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Complete Order (Mark as completed)
CREATE OR REPLACE FUNCTION complete_order(
  p_order_id UUID,
  p_admin_id UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
BEGIN
  SELECT * INTO v_order FROM orders WHERE id = p_order_id;
  
  IF v_order IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;
  
  IF v_order.status NOT IN ('paid', 'processing') THEN
    RETURN jsonb_build_object(
      'success', false, 
      'error', 'Can only complete paid or processing orders'
    );
  END IF;
  
  UPDATE orders
  SET status = 'completed',
      updated_at = NOW()
  WHERE id = p_order_id;
  
  -- Log admin action if applicable
  IF p_admin_id IS NOT NULL THEN
    INSERT INTO admin_logs (admin_id, action, target_table, target_id, reason)
    VALUES (p_admin_id, 'complete_order', 'orders', p_order_id, 'Order marked as completed');
  END IF;
  
  RETURN jsonb_build_object(
    'success', true,
    'order_id', p_order_id,
    'invoice_code', v_order.invoice_code
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- REFUND & CANCELLATION
-- ============================================

-- 4. Process Refund (Full or Partial)
CREATE OR REPLACE FUNCTION process_refund(
  p_order_id UUID,
  p_refund_amount NUMERIC DEFAULT NULL, -- NULL = full refund
  p_reason TEXT DEFAULT 'Customer request',
  p_admin_id UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_refund_amount NUMERIC;
  v_coin_refund BIGINT;
  v_wallet_id UUID;
BEGIN
  SELECT * INTO v_order FROM orders WHERE id = p_order_id;
  
  IF v_order IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;
  
  IF v_order.status NOT IN ('paid', 'completed') THEN
    RETURN jsonb_build_object(
      'success', false, 
      'error', 'Can only refund paid or completed orders'
    );
  END IF;
  
  -- Determine refund amount
  v_refund_amount := COALESCE(p_refund_amount, v_order.final_amount);
  
  IF v_refund_amount > v_order.final_amount THEN
    RETURN jsonb_build_object(
      'success', false, 
      'error', 'Refund amount exceeds order total'
    );
  END IF;
  
  -- Calculate coin refund proportionally
  IF v_order.coin_used > 0 THEN
    v_coin_refund := FLOOR(v_order.coin_used * (v_refund_amount / v_order.final_amount));
    
    IF v_coin_refund > 0 AND v_order.user_id IS NOT NULL THEN
      -- Refund coins to user
      PERFORM admin_add_coins(
        COALESCE(p_admin_id, v_order.user_id),
        v_order.user_id,
        v_coin_refund,
        'Refund for order #' || v_order.invoice_code || ': ' || p_reason
      );
    END IF;
  END IF;
  
  -- Credit wallet with cash refund if applicable
  IF v_refund_amount > 0 AND v_order.user_id IS NOT NULL THEN
    PERFORM credit_wallet(
      v_order.user_id,
      v_refund_amount,
      'Refund for order #' || v_order.invoice_code || ': ' || p_reason,
      'refund',
      p_order_id
    );
  END IF;
  
  -- Update order
  UPDATE orders
  SET status = 'refunded',
      payment_status = 'refunded',
      updated_at = NOW()
  WHERE id = p_order_id;
  
  -- Create transaction record
  INSERT INTO transactions (
    order_id, user_id, type, amount, status, 
    description, metadata
  ) VALUES (
    p_order_id, v_order.user_id, 'refund', v_refund_amount, 'success',
    p_reason,
    jsonb_build_object(
      'coin_refunded', v_coin_refund,
      'original_amount', v_order.final_amount,
      'refunded_by', p_admin_id
    )
  );
  
  -- Revert affiliate commission
  UPDATE affiliate_earnings
  SET status = 'rejected',
      admin_notes = COALESCE(admin_notes || '; ', '') || 'Order refunded - commission cancelled',
      updated_at = NOW()
  WHERE order_id = p_order_id AND status = 'pending';
  
  -- Log admin action
  IF p_admin_id IS NOT NULL THEN
    INSERT INTO admin_logs (
      admin_id, action, target_table, target_id, 
      old_values, new_values, reason
    ) VALUES (
      p_admin_id, 'refund_order', 'orders', p_order_id,
      jsonb_build_object('status', v_order.status),
      jsonb_build_object('status', 'refunded', 'refund_amount', v_refund_amount),
      p_reason
    );
  END IF;
  
  RETURN jsonb_build_object(
    'success', true,
    'order_id', p_order_id,
    'refund_amount', v_refund_amount,
    'coin_refunded', v_coin_refund
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- USER DASHBOARD FUNCTIONS
-- ============================================

-- 5. Get User Complete Dashboard
CREATE OR REPLACE FUNCTION get_user_dashboard(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_orders_count BIGINT;
  v_total_spent NUMERIC;
  v_total_saved NUMERIC;
  v_coin_stats JSONB;
  v_affiliate_stats JSONB;
  v_wallet_balance NUMERIC;
  v_recent_orders JSONB;
BEGIN
  -- Order stats
  SELECT 
    COUNT(*),
    COALESCE(SUM(final_amount), 0),
    COALESCE(SUM(discount_amount + coin_used), 0)
  INTO v_orders_count, v_total_spent, v_total_saved
  FROM orders
  WHERE user_id = p_user_id AND status IN ('paid', 'completed');
  
  -- Coin stats
  SELECT get_coin_details(p_user_id) INTO v_coin_stats;
  
  -- Affiliate stats
  SELECT get_affiliate_stats(p_user_id) INTO v_affiliate_stats;
  
  -- Wallet balance
  SELECT COALESCE(balance, 0) INTO v_wallet_balance
  FROM wallets WHERE user_id = p_user_id;
  
  -- Recent orders
  SELECT COALESCE(jsonb_agg(row_to_json(o)), '[]'::jsonb)
  INTO v_recent_orders
  FROM (
    SELECT 
      id, invoice_code, status, final_amount, 
      coin_used, coin_earned, created_at
    FROM orders
    WHERE user_id = p_user_id
    ORDER BY created_at DESC
    LIMIT 5
  ) o;
  
  RETURN jsonb_build_object(
    'orders', jsonb_build_object(
      'total_count', v_orders_count,
      'total_spent', v_total_spent,
      'total_saved', v_total_saved
    ),
    'wallet', jsonb_build_object(
      'balance', v_wallet_balance
    ),
    'coins', v_coin_stats,
    'affiliate', v_affiliate_stats,
    'recent_orders', v_recent_orders
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Get User Order History with Full Details
CREATE OR REPLACE FUNCTION get_user_order_history(
  p_user_id UUID,
  p_limit INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0
)
RETURNS JSONB AS $$
DECLARE
  v_orders JSONB;
  v_total BIGINT;
BEGIN
  SELECT COUNT(*) INTO v_total
  FROM orders WHERE user_id = p_user_id;
  
  SELECT COALESCE(jsonb_agg(row_to_json(o)), '[]'::jsonb)
  INTO v_orders
  FROM (
    SELECT 
      o.id,
      o.invoice_code,
      o.status,
      o.total_amount,
      o.discount_amount,
      o.final_amount,
      o.coin_used,
      o.coin_earned,
      o.payment_method,
      o.payment_status,
      o.items,
      o.voucher_code,
      o.created_at,
      o.paid_at,
      o.expires_at,
      -- Get delivered accounts
      COALESCE(
        (SELECT jsonb_agg(row_to_json(a))
         FROM accounts a
         WHERE a.sold_to_order_id = o.id
        ), '[]'::jsonb
      ) as delivered_accounts
    FROM orders o
    WHERE o.user_id = p_user_id
    ORDER BY o.created_at DESC
    LIMIT p_limit OFFSET p_offset
  ) o;
  
  RETURN jsonb_build_object(
    'orders', v_orders,
    'total', v_total,
    'limit', p_limit,
    'offset', p_offset
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- ENHANCED ADMIN FUNCTIONS
-- ============================================

-- 7. Get All Users with Financial Summary (Admin)
CREATE OR REPLACE FUNCTION get_admin_users_list(
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0,
  p_search TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_users JSONB;
  v_total BIGINT;
BEGIN
  SELECT COUNT(*) INTO v_total
  FROM profiles p
  WHERE p_search IS NULL 
    OR p.email ILIKE '%' || p_search || '%'
    OR p.name ILIKE '%' || p_search || '%';
  
  SELECT COALESCE(jsonb_agg(row_to_json(u)), '[]'::jsonb)
  INTO v_users
  FROM (
    SELECT 
      p.id,
      p.email,
      p.name,
      p.role,
      p.created_at,
      p.referral_code,
      -- Order stats
      COALESCE(
        (SELECT COUNT(*) FROM orders o 
         WHERE o.user_id = p.id AND o.status IN ('paid', 'completed')), 0
      ) as total_orders,
      COALESCE(
        (SELECT SUM(o.final_amount) FROM orders o 
         WHERE o.user_id = p.id AND o.status IN ('paid', 'completed')), 0
      ) as total_spent,
      -- Wallet
      COALESCE(w.balance, 0) as wallet_balance,
      -- Coins
      COALESCE(uc.balance, 0) as coin_balance,
      COALESCE(uc.total_earned, 0) as total_coins_earned,
      -- Affiliate
      COALESCE(
        (SELECT SUM(ae.amount) FROM affiliate_earnings ae 
         WHERE ae.referrer_id = p.id AND ae.status IN ('approved', 'paid')), 0
      ) as affiliate_earnings
    FROM profiles p
    LEFT JOIN wallets w ON w.user_id = p.id
    LEFT JOIN user_coins uc ON uc.user_id = p.id
    WHERE p_search IS NULL 
      OR p.email ILIKE '%' || p_search || '%'
      OR p.name ILIKE '%' || p_search || '%'
    ORDER BY p.created_at DESC
    LIMIT p_limit OFFSET p_offset
  ) u;
  
  RETURN jsonb_build_object(
    'users', v_users,
    'total', v_total,
    'limit', p_limit,
    'offset', p_offset
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8. Get User Detail for Admin
CREATE OR REPLACE FUNCTION get_admin_user_detail(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_user RECORD;
  v_orders JSONB;
  v_coin_history JSONB;
  v_wallet_history JSONB;
  v_referrals JSONB;
BEGIN
  SELECT id, email, name, role, phone, created_at, referral_code
  INTO v_user
  FROM profiles WHERE id = p_user_id;
  
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'User not found');
  END IF;
  
  -- Get orders
  SELECT COALESCE(jsonb_agg(row_to_json(o)), '[]'::jsonb)
  INTO v_orders
  FROM (
    SELECT * FROM orders 
    WHERE user_id = p_user_id 
    ORDER BY created_at DESC
    LIMIT 50
  ) o;
  
  -- Get coin history
  SELECT get_coin_history(p_user_id, 50, 0) INTO v_coin_history;
  
  -- Get wallet history
  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  INTO v_wallet_history
  FROM (
    SELECT * FROM wallet_transactions
    WHERE user_id = p_user_id
    ORDER BY created_at DESC
    LIMIT 50
  ) t;
  
  -- Get referrals
  SELECT COALESCE(jsonb_agg(row_to_json(r)), '[]'::jsonb)
  INTO v_referrals
  FROM (
    SELECT r.*, p.email as referred_email, p.name as referred_name
    FROM referrals r
    LEFT JOIN profiles p ON p.id = r.referred_id
    WHERE r.referrer_id = p_user_id
    ORDER BY r.created_at DESC
  ) r;
  
  RETURN jsonb_build_object(
    'success', true,
    'user', row_to_json(v_user),
    'orders', v_orders,
    'coin_history', v_coin_history,
    'wallet_history', v_wallet_history,
    'referrals', v_referrals,
    'dashboard', get_user_dashboard(p_user_id)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 9. Get Admin Orders List
CREATE OR REPLACE FUNCTION get_admin_orders_list(
  p_status TEXT DEFAULT NULL,
  p_payment_status TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0
)
RETURNS JSONB AS $$
DECLARE
  v_orders JSONB;
  v_total BIGINT;
BEGIN
  SELECT COUNT(*) INTO v_total
  FROM orders
  WHERE (p_status IS NULL OR status = p_status)
    AND (p_payment_status IS NULL OR payment_status = p_payment_status);
  
  SELECT COALESCE(jsonb_agg(row_to_json(o)), '[]'::jsonb)
  INTO v_orders
  FROM (
    SELECT 
      o.*,
      p.email as user_email,
      p.name as user_name
    FROM orders o
    LEFT JOIN profiles p ON p.id = o.user_id
    WHERE (p_status IS NULL OR o.status = p_status)
      AND (p_payment_status IS NULL OR o.payment_status = p_payment_status)
    ORDER BY o.created_at DESC
    LIMIT p_limit OFFSET p_offset
  ) o;
  
  RETURN jsonb_build_object(
    'orders', v_orders,
    'total', v_total,
    'limit', p_limit,
    'offset', p_offset
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- PART 3 COMPLETE
-- ============================================
SELECT 'Part 3: Payment processing & admin functions created successfully!' as result;
