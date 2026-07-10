-- ============================================
-- ZUXOP ECOSYSTEM: COMPLETE PRODUCTION SCHEMA
-- Part 2: Business Logic Functions
-- ============================================

-- ============================================
-- AFFILIATE SYSTEM FUNCTIONS
-- ============================================

-- 1. Generate Unique Referral Code
CREATE OR REPLACE FUNCTION generate_referral_code(p_user_id UUID)
RETURNS TEXT AS $$
DECLARE
  new_code TEXT;
  code_exists BOOLEAN;
  base_code TEXT;
BEGIN
  -- Create base from user name or id
  SELECT COALESCE(NULLIF(LEFT(LOWER(REGEXP_REPLACE(name, '[^a-zA-Z0-9]', '', 'g')), 6), ''), 
         LEFT(p_user_id::TEXT, 6))
  INTO base_code
  FROM profiles WHERE id = p_user_id;
  
  -- Generate unique code with random suffix
  LOOP
    new_code := UPPER(base_code || SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 4));
    SELECT EXISTS(
      SELECT 1 FROM profiles WHERE referral_code = new_code
    ) INTO code_exists;
    EXIT WHEN NOT code_exists;
  END LOOP;
  
  -- Save to profile
  UPDATE profiles SET referral_code = new_code WHERE id = p_user_id;
  
  RETURN new_code;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Track Referral Visit (when someone clicks referral link)
CREATE OR REPLACE FUNCTION track_referral_visit(
  p_referral_code TEXT,
  p_ip_address INET DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL,
  p_device_fingerprint TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_referrer_id UUID;
  v_existing_referral UUID;
  v_referral_id UUID;
  v_cookie_days INTEGER;
  v_self_referral BOOLEAN := false;
BEGIN
  -- Check if affiliate system enabled
  IF NOT get_setting_bool('enable_affiliate_system') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Affiliate system disabled');
  END IF;
  
  -- Find referrer
  SELECT id INTO v_referrer_id FROM profiles WHERE referral_code = p_referral_code;
  
  IF v_referrer_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid referral code');
  END IF;
  
  -- Check for existing valid referral from this device/IP
  SELECT id INTO v_existing_referral
  FROM referrals
  WHERE referrer_id = v_referrer_id
    AND (device_fingerprint = p_device_fingerprint OR source_ip = p_ip_address)
    AND status IN ('pending', 'registered')
    AND expires_at > NOW()
  ORDER BY created_at DESC
  LIMIT 1;
  
  IF v_existing_referral IS NOT NULL THEN
    RETURN jsonb_build_object('success', true, 'referral_id', v_existing_referral, 'message', 'Existing referral found');
  END IF;
  
  -- Get cookie duration
  v_cookie_days := COALESCE(get_setting_number('affiliate_cookie_days'), 30);
  
  -- Create new referral tracking
  INSERT INTO referrals (
    referrer_id,
    referral_code,
    source_ip,
    user_agent,
    device_fingerprint,
    status,
    expires_at
  ) VALUES (
    v_referrer_id,
    p_referral_code,
    p_ip_address,
    p_user_agent,
    p_device_fingerprint,
    'pending',
    NOW() + (v_cookie_days || ' days')::INTERVAL
  )
  RETURNING id INTO v_referral_id;
  
  RETURN jsonb_build_object('success', true, 'referral_id', v_referral_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Convert Referral (when referred user registers)
CREATE OR REPLACE FUNCTION convert_referral(
  p_referred_id UUID,
  p_referral_code TEXT,
  p_ip_address INET DEFAULT NULL,
  p_device_fingerprint TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_referral RECORD;
  v_self_referral BOOLEAN;
BEGIN
  -- Find pending referral
  SELECT r.*, p.email as referrer_email
  INTO v_referral
  FROM referrals r
  JOIN profiles p ON p.id = r.referrer_id
  WHERE r.referral_code = p_referral_code
    AND r.status = 'pending'
    AND r.expires_at > NOW()
    AND (r.device_fingerprint = p_device_fingerprint OR r.source_ip = p_ip_address)
  ORDER BY r.created_at DESC
  LIMIT 1;
  
  IF v_referral IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No valid referral found');
  END IF;
  
  -- Check self-referral
  SELECT EXISTS(
    SELECT 1 FROM profiles 
    WHERE id = v_referral.referrer_id 
    AND (email = (SELECT email FROM profiles WHERE id = p_referred_id)
         OR id = p_referred_id)
  ) INTO v_self_referral;
  
  IF v_self_referral THEN
    UPDATE referrals 
    SET status = 'expired', 
        updated_at = NOW(),
        referrer_earnings = 0
    WHERE id = v_referral.id;
    
    RETURN jsonb_build_object('success', false, 'error', 'Self-referral detected and rejected');
  END IF;
  
  -- Check multi-account abuse
  IF EXISTS (
    SELECT 1 FROM referrals 
    WHERE referred_id = p_referred_id 
    AND status = 'registered'
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'User already referred by someone else');
  END IF;
  
  -- Update referral
  UPDATE referrals 
  SET referred_id = p_referred_id,
      status = 'registered',
      converted_at = NOW(),
      updated_at = NOW()
  WHERE id = v_referral.id;
  
  -- Log the conversion
  INSERT INTO user_tracking (user_id, event_type, ip_address, device_fingerprint, metadata)
  VALUES (p_referred_id, 'referral_use', p_ip_address, p_device_fingerprint,
          jsonb_build_object('referral_id', v_referral.id, 'referrer_id', v_referral.referrer_id));
  
  RETURN jsonb_build_object('success', true, 'referral_id', v_referral.id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Calculate and Record Affiliate Commission
CREATE OR REPLACE FUNCTION calculate_affiliate_commission(p_order_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_referral RECORD;
  v_commission_rate NUMERIC;
  v_commission_amount NUMERIC;
  v_affiliate_enabled BOOLEAN;
BEGIN
  -- Check if affiliate system enabled
  v_affiliate_enabled := get_setting_bool('enable_affiliate_system');
  
  IF NOT v_affiliate_enabled THEN
    RETURN jsonb_build_object('success', true, 'message', 'Affiliate system disabled');
  END IF;
  
  -- Get order
  SELECT * INTO v_order FROM orders WHERE id = p_order_id;
  
  IF v_order IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;
  
  IF v_order.user_id IS NULL THEN
    RETURN jsonb_build_object('success', true, 'message', 'Guest order - no affiliate');
  END IF;
  
  -- Check if already has commission recorded
  IF EXISTS (
    SELECT 1 FROM affiliate_earnings 
    WHERE order_id = p_order_id AND status IN ('pending', 'approved', 'paid')
  ) THEN
    RETURN jsonb_build_object('success', true, 'message', 'Commission already recorded');
  END IF;
  
  -- Find referring referral
  SELECT r.* INTO v_referral
  FROM referrals r
  WHERE r.referred_id = v_order.user_id
    AND r.status = 'registered'
  ORDER BY r.converted_at DESC
  LIMIT 1;
  
  IF v_referral IS NULL THEN
    RETURN jsonb_build_object('success', true, 'message', 'No referrer found');
  END IF;
  
  -- Get commission rate
  v_commission_rate := COALESCE(get_setting_number('affiliate_commission_percent'), 10);
  
  -- Calculate commission on final amount (after discounts)
  v_commission_amount := ROUND((v_order.final_amount * v_commission_rate / 100)::NUMERIC, 2);
  
  IF v_commission_amount <= 0 THEN
    RETURN jsonb_build_object('success', true, 'message', 'No commission (zero amount)');
  END IF;
  
  -- Record commission
  INSERT INTO affiliate_earnings (
    referrer_id,
    order_id,
    referral_id,
    amount,
    commission_rate,
    status
  ) VALUES (
    v_referral.referrer_id,
    p_order_id,
    v_referral.id,
    v_commission_amount,
    v_commission_rate,
    'pending'
  );
  
  -- Update referral status to converted
  UPDATE referrals 
  SET status = 'converted',
      referrer_earnings = referrer_earnings + v_commission_amount,
      updated_at = NOW()
  WHERE id = v_referral.id;
  
  -- Credit wallet with commission
  PERFORM credit_wallet(
    v_referral.referrer_id,
    v_commission_amount,
    'Affiliate commission for order #' || v_order.invoice_code,
    'commission',
    p_order_id
  );
  
  RETURN jsonb_build_object(
    'success', true,
    'referrer_id', v_referral.referrer_id,
    'commission_amount', v_commission_amount,
    'commission_rate', v_commission_rate
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Approve Affiliate Commission (Admin)
CREATE OR REPLACE FUNCTION approve_affiliate_commission(
  p_earning_id UUID,
  p_admin_id UUID,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_earning RECORD;
BEGIN
  SELECT * INTO v_earning FROM affiliate_earnings WHERE id = p_earning_id;
  
  IF v_earning IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Earning record not found');
  END IF;
  
  IF v_earning.status != 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Can only approve pending commissions');
  END IF;
  
  UPDATE affiliate_earnings 
  SET status = 'approved',
      admin_notes = COALESCE(admin_notes || '; ' || p_notes, p_notes),
      updated_at = NOW()
  WHERE id = p_earning_id;
  
  -- Log admin action
  INSERT INTO admin_logs (admin_id, action, target_table, target_id, new_values, reason)
  VALUES (p_admin_id, 'approve_commission', 'affiliate_earnings', p_earning_id,
          jsonb_build_object('status', 'approved'), p_notes);
  
  RETURN jsonb_build_object('success', true, 'earning_id', p_earning_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Get Affiliate Stats for User
CREATE OR REPLACE FUNCTION get_affiliate_stats(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_total_referrals BIGINT;
  v_converted_referrals BIGINT;
  v_total_earnings NUMERIC;
  v_pending_earnings NUMERIC;
  v_paid_earnings NUMERIC;
  v_available_balance NUMERIC;
BEGIN
  -- Count referrals
  SELECT 
    COUNT(*),
    COUNT(*) FILTER (WHERE status = 'converted')
  INTO v_total_referrals, v_converted_referrals
  FROM referrals WHERE referrer_id = p_user_id;
  
  -- Calculate earnings
  SELECT 
    COALESCE(SUM(amount), 0),
    COALESCE(SUM(amount) FILTER (WHERE status = 'pending'), 0),
    COALESCE(SUM(amount) FILTER (WHERE status = 'paid'), 0)
  INTO v_total_earnings, v_pending_earnings, v_paid_earnings
  FROM affiliate_earnings WHERE referrer_id = p_user_id;
  
  -- Get wallet balance
  SELECT COALESCE(balance, 0) INTO v_available_balance
  FROM wallets WHERE user_id = p_user_id;
  
  RETURN jsonb_build_object(
    'total_referrals', v_total_referrals,
    'converted_referrals', v_converted_referrals,
    'conversion_rate', CASE WHEN v_total_referrals > 0 
      THEN ROUND((v_converted_referrals::NUMERIC / v_total_referrals * 100), 2)
      ELSE 0 END,
    'total_earnings', v_total_earnings,
    'pending_earnings', v_pending_earnings,
    'paid_earnings', v_paid_earnings,
    'available_balance', v_available_balance,
    'referral_code', (SELECT referral_code FROM profiles WHERE id = p_user_id)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- ANTI-ABUSE & SECURITY FUNCTIONS
-- ============================================

-- 7. Detect Multi-Account (same device/IP)
CREATE OR REPLACE FUNCTION detect_multi_account(
  p_user_id UUID,
  p_ip_address INET,
  p_device_fingerprint TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_related_accounts UUID[];
  v_suspicious BOOLEAN := false;
BEGIN
  -- Find other accounts with same IP or device
  SELECT array_agg(DISTINCT user_id)
  INTO v_related_accounts
  FROM user_tracking
  WHERE user_id != p_user_id
    AND created_at > NOW() - INTERVAL '30 days'
    AND (ip_address = p_ip_address OR device_fingerprint = p_device_fingerprint);
  
  IF array_length(v_related_accounts, 1) > 0 THEN
    v_suspicious := true;
  END IF;
  
  RETURN jsonb_build_object(
    'suspicious', v_suspicious,
    'related_accounts', v_related_accounts,
    'message', CASE WHEN v_suspicious 
      THEN 'Multiple accounts detected from same device/IP'
      ELSE 'No related accounts found' END
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8. Check Self-Referral
CREATE OR REPLACE FUNCTION check_self_referral(
  p_referrer_id UUID,
  p_referred_id UUID
)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles p1
    JOIN profiles p2 ON p1.id = p_referrer_id AND p2.id = p_referred_id
    WHERE p1.email = p2.email
       OR p1.id = p2.id
       OR p1.phone = p2.phone
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 9. Log Security Event
CREATE OR REPLACE FUNCTION log_security_event(
  p_user_id UUID,
  p_event_type TEXT,
  p_ip_address INET,
  p_user_agent TEXT,
  p_device_fingerprint TEXT,
  p_metadata JSONB DEFAULT '{}'
)
RETURNS UUID AS $$
DECLARE
  v_log_id UUID;
BEGIN
  INSERT INTO user_tracking (
    user_id, event_type, ip_address, user_agent, 
    device_fingerprint, metadata
  ) VALUES (
    p_user_id, p_event_type, p_ip_address, p_user_agent,
    p_device_fingerprint, p_metadata
  )
  RETURNING id INTO v_log_id;
  
  RETURN v_log_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- ADMIN ANALYTICS FUNCTIONS
-- ============================================

-- 10. Get Financial Overview
CREATE OR REPLACE FUNCTION get_financial_overview(
  p_start_date DATE DEFAULT NULL,
  p_end_date DATE DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_start TIMESTAMP WITH TIME ZONE;
  v_end TIMESTAMP WITH TIME ZONE;
  v_total_revenue NUMERIC;
  v_total_cashback BIGINT;
  v_total_coin_expired BIGINT;
  v_total_affiliate_commission NUMERIC;
  v_net_profit NUMERIC;
BEGIN
  -- Default to last 30 days
  v_start := COALESCE(p_start_date, CURRENT_DATE - INTERVAL '30 days')::TIMESTAMP WITH TIME ZONE;
  v_end := COALESCE(p_end_date, CURRENT_DATE + INTERVAL '1 day')::TIMESTAMP WITH TIME ZONE;
  
  -- Total revenue
  SELECT COALESCE(SUM(final_amount), 0) INTO v_total_revenue
  FROM orders
  WHERE status IN ('paid', 'completed')
    AND paid_at BETWEEN v_start AND v_end;
  
  -- Total cashback (coins given)
  SELECT COALESCE(SUM(amount), 0) INTO v_total_cashback
  FROM coin_transactions
  WHERE type = 'earn'
    AND created_at BETWEEN v_start AND v_end;
  
  -- Total expired coins
  SELECT COALESCE(SUM(amount), 0) INTO v_total_coin_expired
  FROM coin_transactions
  WHERE type = 'expire'
    AND created_at BETWEEN v_start AND v_end;
  
  -- Total affiliate commission
  SELECT COALESCE(SUM(amount), 0) INTO v_total_affiliate_commission
  FROM affiliate_earnings
  WHERE status IN ('approved', 'paid')
    AND created_at BETWEEN v_start AND v_end;
  
  -- Calculate net profit
  v_net_profit := v_total_revenue - v_total_cashback - v_total_affiliate_commission;
  
  RETURN jsonb_build_object(
    'period', jsonb_build_object('start', v_start, 'end', v_end),
    'total_revenue', v_total_revenue,
    'total_cashback_coins', v_total_cashback,
    'total_coin_expired', v_total_coin_expired,
    'total_affiliate_commission', v_total_affiliate_commission,
    'net_profit', v_net_profit,
    'profit_margin', CASE WHEN v_total_revenue > 0 
      THEN ROUND((v_net_profit / v_total_revenue * 100), 2)
      ELSE 0 END
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 11. Get Admin Dashboard Metrics
CREATE OR REPLACE FUNCTION get_admin_dashboard_metrics()
RETURNS JSONB AS $$
DECLARE
  v_total_users BIGINT;
  v_active_users BIGINT;
  v_repeat_users BIGINT;
  v_total_orders BIGINT;
  v_pending_orders BIGINT;
  v_total_revenue NUMERIC;
  v_total_coins_in_circulation BIGINT;
  v_total_coins_reserved BIGINT;
  v_total_affiliate_pending NUMERIC;
  v_today_revenue NUMERIC;
  v_week_revenue NUMERIC;
BEGIN
  -- User metrics
  SELECT 
    COUNT(*),
    COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '30 days'),
    COUNT(DISTINCT o.user_id) FILTER (WHERE o.user_id IS NOT NULL)
  INTO v_total_users, v_active_users, v_repeat_users
  FROM profiles p
  LEFT JOIN orders o ON o.user_id = p.id AND o.status IN ('paid', 'completed');
  
  -- Order metrics
  SELECT 
    COUNT(*),
    COUNT(*) FILTER (WHERE status = 'pending')
  INTO v_total_orders, v_pending_orders
  FROM orders;
  
  -- Revenue metrics
  SELECT COALESCE(SUM(final_amount), 0) INTO v_total_revenue
  FROM orders WHERE status IN ('paid', 'completed');
  
  SELECT COALESCE(SUM(final_amount), 0) INTO v_today_revenue
  FROM orders WHERE status IN ('paid', 'completed') 
    AND paid_at >= CURRENT_DATE::TIMESTAMP WITH TIME ZONE;
  
  SELECT COALESCE(SUM(final_amount), 0) INTO v_week_revenue
  FROM orders WHERE status IN ('paid', 'completed')
    AND paid_at >= NOW() - INTERVAL '7 days';
  
  -- Coin metrics
  SELECT 
    COALESCE(SUM(balance), 0),
    COALESCE(SUM(reserved), 0)
  INTO v_total_coins_in_circulation, v_total_coins_reserved
  FROM user_coins;
  
  -- Affiliate pending
  SELECT COALESCE(SUM(amount), 0) INTO v_total_affiliate_pending
  FROM affiliate_earnings WHERE status = 'pending';
  
  RETURN jsonb_build_object(
    'users', jsonb_build_object(
      'total', v_total_users,
      'active_30d', v_active_users,
      'repeat_customers', v_repeat_users
    ),
    'orders', jsonb_build_object(
      'total', v_total_orders,
      'pending', v_pending_orders
    ),
    'revenue', jsonb_build_object(
      'total', v_total_revenue,
      'today', v_today_revenue,
      'week', v_week_revenue
    ),
    'coins', jsonb_build_object(
      'in_circulation', v_total_coins_in_circulation,
      'reserved', v_total_coins_reserved
    ),
    'affiliate', jsonb_build_object(
      'pending_commission', v_total_affiliate_pending
    )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 12. Get Daily Revenue Chart Data
CREATE OR REPLACE FUNCTION get_revenue_chart(p_days INTEGER DEFAULT 30)
RETURNS JSONB AS $$
DECLARE
  v_data JSONB;
BEGIN
  SELECT COALESCE(jsonb_agg(row_to_json(d)), '[]'::jsonb)
  INTO v_data
  FROM (
    SELECT 
      date_trunc('day', paid_at)::date as date,
      COALESCE(SUM(final_amount), 0) as revenue,
      COUNT(*) as orders
    FROM orders
    WHERE status IN ('paid', 'completed')
      AND paid_at >= NOW() - (p_days || ' days')::INTERVAL
    GROUP BY date_trunc('day', paid_at)
    ORDER BY date_trunc('day', paid_at)
  ) d;
  
  RETURN v_data;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 13. Get Top Products
CREATE OR REPLACE FUNCTION get_top_products(p_limit INTEGER DEFAULT 10, p_days INTEGER DEFAULT 30)
RETURNS JSONB AS $$
DECLARE
  v_data JSONB;
BEGIN
  SELECT COALESCE(jsonb_agg(row_to_json(d)), '[]'::jsonb)
  INTO v_data
  FROM (
    SELECT 
      p.id,
      p.name,
      p.category,
      COUNT(o.id) as order_count,
      COALESCE(SUM((item->>'price')::NUMERIC * COALESCE((item->>'quantity')::INTEGER, 1)), 0) as revenue
    FROM products p
    LEFT JOIN orders o ON o.status IN ('paid', 'completed')
      AND o.items @> jsonb_build_array(jsonb_build_object('product_id', p.id::TEXT))
      AND o.paid_at >= NOW() - (p_days || ' days')::INTERVAL
    LEFT JOIN jsonb_array_elements(o.items) as item ON true
    WHERE item->>'product_id' = p.id::TEXT OR item->>'id' = p.id::TEXT
    GROUP BY p.id, p.name, p.category
    ORDER BY revenue DESC
    LIMIT p_limit
  ) d;
  
  RETURN v_data;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- COIN MANAGEMENT FUNCTIONS
-- ============================================

-- 14. Admin Add Coins to User
CREATE OR REPLACE FUNCTION admin_add_coins(
  p_admin_id UUID,
  p_user_id UUID,
  p_amount BIGINT,
  p_reason TEXT,
  p_ip_address INET DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_balance_before BIGINT;
  v_balance_after BIGINT;
  v_expired_at TIMESTAMP WITH TIME ZONE;
BEGIN
  IF p_amount <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Amount must be positive');
  END IF;
  
  -- Get or create balance
  PERFORM get_or_create_coin_balance(p_user_id);
  
  -- Lock and get current balance
  SELECT balance INTO v_balance_before
  FROM user_coins WHERE user_id = p_user_id FOR UPDATE;
  
  v_balance_after := v_balance_before + p_amount;
  
  -- Admin bonus coins don't expire (or set long expiry)
  v_expired_at := NULL; -- Admin bonus never expires
  
  -- Update balance
  UPDATE user_coins
  SET balance = v_balance_after,
      total_earned = total_earned + p_amount,
      updated_at = NOW()
  WHERE user_id = p_user_id;
  
  -- Insert transaction
  INSERT INTO coin_transactions (
    user_id, type, amount, balance_before, balance_after,
    reference_type, description, expired_at
  ) VALUES (
    p_user_id, 'bonus', p_amount, v_balance_before, v_balance_after,
    'admin_bonus', p_reason, v_expired_at
  );
  
  -- Log admin action
  INSERT INTO coin_admin_logs (
    admin_id, user_id, action, amount, reason,
    balance_before, balance_after, ip_address
  ) VALUES (
    p_admin_id, p_user_id, 'add', p_amount, p_reason,
    v_balance_before, v_balance_after, p_ip_address
  );
  
  RETURN jsonb_build_object(
    'success', true,
    'amount_added', p_amount,
    'balance_before', v_balance_before,
    'balance_after', v_balance_after
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 15. Admin Deduct Coins from User
CREATE OR REPLACE FUNCTION admin_deduct_coins(
  p_admin_id UUID,
  p_user_id UUID,
  p_amount BIGINT,
  p_reason TEXT,
  p_ip_address INET DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_balance_before BIGINT;
  v_balance_after BIGINT;
  v_reserved BIGINT;
BEGIN
  IF p_amount <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Amount must be positive');
  END IF;
  
  -- Lock and get current balance
  SELECT balance, reserved INTO v_balance_before, v_reserved
  FROM user_coins WHERE user_id = p_user_id FOR UPDATE;
  
  IF v_balance_before IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'User has no coin balance');
  END IF;
  
  IF v_balance_before - v_reserved < p_amount THEN
    RETURN jsonb_build_object(
      'success', false, 
      'error', 'Insufficient available balance (reserved: ' || v_reserved || ')'
    );
  END IF;
  
  v_balance_after := v_balance_before - p_amount;
  
  -- Update balance
  UPDATE user_coins
  SET balance = v_balance_after,
      total_spent = total_spent + p_amount,
      updated_at = NOW()
  WHERE user_id = p_user_id;
  
  -- Insert transaction
  INSERT INTO coin_transactions (
    user_id, type, amount, balance_before, balance_after,
    reference_type, description
  ) VALUES (
    p_user_id, 'expire', p_amount, v_balance_before, v_balance_after,
    'admin_deduct', p_reason
  );
  
  -- Log admin action
  INSERT INTO coin_admin_logs (
    admin_id, user_id, action, amount, reason,
    balance_before, balance_after, ip_address
  ) VALUES (
    p_admin_id, p_user_id, 'deduct', p_amount, p_reason,
    v_balance_before, v_balance_after, p_ip_address
  );
  
  RETURN jsonb_build_object(
    'success', true,
    'amount_deducted', p_amount,
    'balance_before', v_balance_before,
    'balance_after', v_balance_after
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- PART 2 COMPLETE
-- ============================================
SELECT 'Part 2: Business logic functions created successfully!' as result;
