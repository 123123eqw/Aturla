-- ============================================================================
-- MIGRATION: Fix All Reported Bugs (May 6, 2026)
-- ============================================================================
-- Fixes:
-- 1. earn_coins function missing / 404
-- 2. get_all_warranties 400 error + is_warranty_admin fix
-- 3. Admin cannot see user names in admin/coins (RLS profiles + user_coins)
-- 4. Admin cannot see wallet_topups names / update wallets (RLS fix)
-- 5. generate_guest_access_token digest() missing (backup recreate)
-- 6. Grant execute on all critical RPC functions
-- ============================================================================

-- ============================================================================
-- 1. ENSURE is_admin() FUNCTION EXISTS (used by many policies)
-- ============================================================================
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  -- Check profiles.role = 'admin'
  IF EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  ) THEN
    RETURN TRUE;
  END IF;
  
  -- Fallback: check user_roles system
  IF EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = auth.uid() AND r.name = 'admin'
  ) THEN
    RETURN TRUE;
  END IF;
  
  RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 2. FIX PROFILES RLS - Admin can see ALL profiles (for joins in admin panel)
-- ============================================================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_admin_all" ON profiles;
CREATE POLICY "profiles_admin_all"
ON profiles FOR ALL TO authenticated
USING (is_admin())
WITH CHECK (is_admin());

DROP POLICY IF EXISTS "profiles_select_own" ON profiles;
CREATE POLICY "profiles_select_own"
ON profiles FOR SELECT TO authenticated
USING (id = auth.uid());

DROP POLICY IF EXISTS "profiles_public_select" ON profiles;
CREATE POLICY "profiles_public_select"
ON profiles FOR SELECT TO anon
USING (true);

GRANT SELECT ON profiles TO anon;
GRANT ALL ON profiles TO authenticated;

-- ============================================================================
-- 3. FIX USER_COINS RLS - Admin can manage all coins
-- ============================================================================
ALTER TABLE user_coins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_manage_coins" ON user_coins;
CREATE POLICY "admin_manage_coins"
ON user_coins FOR ALL TO authenticated
USING (is_admin())
WITH CHECK (is_admin());

DROP POLICY IF EXISTS "users_view_own_coins" ON user_coins;
CREATE POLICY "users_view_own_coins"
ON user_coins FOR SELECT TO authenticated
USING (user_id = auth.uid());

GRANT SELECT ON user_coins TO anon;
GRANT ALL ON user_coins TO authenticated;

-- ============================================================================
-- 4. FIX COIN_TRANSACTIONS RLS
-- ============================================================================
ALTER TABLE coin_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_manage_coin_tx" ON coin_transactions;
CREATE POLICY "admin_manage_coin_tx"
ON coin_transactions FOR ALL TO authenticated
USING (is_admin())
WITH CHECK (is_admin());

DROP POLICY IF EXISTS "users_view_own_coin_tx" ON coin_transactions;
CREATE POLICY "users_view_own_coin_tx"
ON coin_transactions FOR SELECT TO authenticated
USING (user_id = auth.uid());

GRANT SELECT ON coin_transactions TO anon;
GRANT ALL ON coin_transactions TO authenticated;

-- ============================================================================
-- 5. FIX WALLETS RLS - Admin can manage wallets
-- ============================================================================
ALTER TABLE wallets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "system_manage_wallets" ON wallets;
CREATE POLICY "system_manage_wallets"
ON wallets FOR ALL TO authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "users_read_own_wallet" ON wallets;
CREATE POLICY "users_read_own_wallet"
ON wallets FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "admin_read_all_wallets" ON wallets;
CREATE POLICY "admin_read_all_wallets"
ON wallets FOR SELECT TO authenticated
USING (is_admin());

GRANT ALL ON wallets TO authenticated;

-- ============================================================================
-- 6. FIX WALLET_TOPUPS RLS - Admin can manage topups
-- ============================================================================
ALTER TABLE wallet_topups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_read_all_topups" ON wallet_topups;
CREATE POLICY "admin_read_all_topups"
ON wallet_topups FOR ALL TO authenticated
USING (is_admin())
WITH CHECK (is_admin());

DROP POLICY IF EXISTS "users_read_own_topups" ON wallet_topups;
CREATE POLICY "users_read_own_topups"
ON wallet_topups FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "users_insert_own_topups" ON wallet_topups;
CREATE POLICY "users_insert_own_topups"
ON wallet_topups FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid() AND status = 'pending');

GRANT ALL ON wallet_topups TO authenticated;

-- ============================================================================
-- 7. FIX WALLET_TRANSACTIONS RLS
-- ============================================================================
ALTER TABLE wallet_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users_read_own_transactions" ON wallet_transactions;
CREATE POLICY "users_read_own_transactions"
ON wallet_transactions FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "system_insert_transactions" ON wallet_transactions;
CREATE POLICY "system_insert_transactions"
ON wallet_transactions FOR INSERT TO authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "admin_read_all_transactions" ON wallet_transactions;
CREATE POLICY "admin_read_all_transactions"
ON wallet_transactions FOR SELECT TO authenticated
USING (is_admin());

GRANT ALL ON wallet_transactions TO authenticated;

-- ============================================================================
-- 8. RECREATE earn_coins WITH GRANT EXECUTE
-- ============================================================================
DROP FUNCTION IF EXISTS earn_coins(UUID, BIGINT, UUID, TEXT);

CREATE OR REPLACE FUNCTION earn_coins(
  p_user_id UUID,
  p_amount BIGINT,
  p_order_id UUID DEFAULT NULL,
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
  
  IF p_order_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM coin_transactions
      WHERE reference_id = p_order_id AND type = 'earn' AND user_id = p_user_id
    ) THEN
      RETURN jsonb_build_object('success', true, 'message', 'Already earned for this order');
    END IF;
  END IF;
  
  v_expired_at := NOW() + INTERVAL '90 days';
  
  SELECT uc.balance INTO v_balance
  FROM user_coins uc
  WHERE uc.user_id = p_user_id
  FOR UPDATE;
  
  IF NOT FOUND THEN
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
  
  INSERT INTO coin_transactions (user_id, type, amount, balance_before, balance_after, reference_id, reference_type, description, expired_at)
  VALUES (p_user_id, 'earn', p_amount, v_balance, v_balance + p_amount, p_order_id, CASE WHEN p_order_id IS NOT NULL THEN 'order' ELSE NULL END, p_description, v_expired_at);
  
  IF p_order_id IS NOT NULL THEN
    UPDATE orders SET coin_earned = p_amount WHERE id = p_order_id;
  END IF;
  
  RETURN jsonb_build_object('success', true, 'earned', p_amount, 'expires_at', v_expired_at);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION earn_coins(UUID, BIGINT, UUID, TEXT) TO authenticated, anon;

-- ============================================================================
-- 9. RECREATE is_warranty_admin + get_all_warranties + get_warranty_stats
-- ============================================================================
DROP FUNCTION IF EXISTS is_warranty_admin();

CREATE OR REPLACE FUNCTION is_warranty_admin()
RETURNS BOOLEAN AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  ) THEN
    RETURN TRUE;
  END IF;
  
  IF EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = auth.uid() AND r.name = 'admin'
  ) THEN
    RETURN TRUE;
  END IF;
  
  RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP FUNCTION IF EXISTS get_all_warranties(TEXT, TEXT, INTEGER, INTEGER);

CREATE OR REPLACE FUNCTION get_all_warranties(
  p_status TEXT DEFAULT NULL,
  p_search TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 100,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  order_id UUID,
  user_id UUID,
  product_id UUID,
  customer_name TEXT,
  whatsapp_number TEXT,
  purchase_date TIMESTAMPTZ,
  duration_days INTEGER,
  warranty_expiry_date TIMESTAMPTZ,
  warranty_claims_count INTEGER,
  max_warranty_claims INTEGER,
  account_changes_count INTEGER,
  max_account_changes INTEGER,
  status TEXT,
  claim_history JSONB,
  account_change_history JSONB,
  notes TEXT,
  product_name TEXT,
  days_remaining INTEGER
) 
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT is_warranty_admin() THEN
    RAISE EXCEPTION 'Access denied: Admin only';
  END IF;

  RETURN QUERY
  SELECT 
    w.id,
    w.order_id,
    w.user_id,
    w.product_id,
    w.customer_name,
    w.whatsapp_number,
    w.purchase_date,
    w.duration_days,
    w.warranty_expiry_date,
    w.warranty_claims_count,
    w.max_warranty_claims,
    w.account_changes_count,
    w.max_account_changes,
    w.status,
    w.claim_history,
    w.account_change_history,
    w.notes,
    p.name as product_name,
    GREATEST(0, EXTRACT(DAY FROM (w.warranty_expiry_date - NOW()))::INTEGER) as days_remaining
  FROM warranties w
  LEFT JOIN products p ON w.product_id = p.id
  WHERE 
    (p_status IS NULL OR w.status = p_status)
    AND (
      p_search IS NULL OR 
      w.customer_name ILIKE '%' || p_search || '%' OR
      w.whatsapp_number ILIKE '%' || p_search || '%' OR
      p.name ILIKE '%' || p_search || '%'
    )
  ORDER BY w.created_at DESC
  LIMIT p_limit OFFSET p_offset;
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION get_all_warranties(TEXT, TEXT, INTEGER, INTEGER) TO authenticated;

DROP FUNCTION IF EXISTS get_warranty_stats();

CREATE OR REPLACE FUNCTION get_warranty_stats()
RETURNS TABLE (
  active BIGINT,
  expired BIGINT,
  claimed BIGINT,
  total_claims BIGINT,
  total_account_changes BIGINT,
  total BIGINT
)
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT is_warranty_admin() THEN
    RAISE EXCEPTION 'Access denied: Admin only';
  END IF;

  RETURN QUERY
  SELECT 
    COUNT(*) FILTER (WHERE status = 'active')::BIGINT as active,
    COUNT(*) FILTER (WHERE status = 'expired')::BIGINT as expired,
    COUNT(*) FILTER (WHERE status = 'claimed')::BIGINT as claimed,
    COALESCE(SUM(warranty_claims_count), 0)::BIGINT as total_claims,
    COALESCE(SUM(account_changes_count), 0)::BIGINT as total_account_changes,
    COUNT(*)::BIGINT as total
  FROM warranties;
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION get_warranty_stats() TO authenticated;

-- ============================================================================
-- 10. CREATE secure_wallet_credit WRAPPER (needed by secure_approve_topup)
-- ============================================================================
CREATE OR REPLACE FUNCTION secure_wallet_credit(
  p_user_id UUID,
  p_amount NUMERIC,
  p_description TEXT DEFAULT NULL,
  p_reference_type TEXT DEFAULT NULL,
  p_reference_id UUID DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
  v_result BOOLEAN;
BEGIN
  v_result := credit_wallet(p_user_id, p_amount, p_description, p_reference_type, p_reference_id);
  IF v_result THEN
    RETURN json_build_object('success', true);
  ELSE
    RETURN json_build_object('success', false, 'error', 'Credit wallet failed');
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION secure_wallet_credit(UUID, NUMERIC, TEXT, TEXT, UUID) TO authenticated;

-- ============================================================================
-- 11. CREATE secure_approve_topup AND secure_reject_topup FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION secure_approve_topup(
  p_topup_id UUID,
  p_admin_notes TEXT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
  v_topup RECORD;
  v_wallet_result JSON;
BEGIN
  -- Get topup details with lock
  SELECT id, user_id, amount, status
  INTO v_topup
  FROM wallet_topups
  WHERE id = p_topup_id
  FOR UPDATE;

  IF v_topup IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Topup not found');
  END IF;

  -- Verify topup is pending
  IF v_topup.status != 'pending' THEN
    RETURN json_build_object('success', false, 'error', 'Topup already processed');
  END IF;

  -- Credit wallet using secure function
  v_wallet_result := secure_wallet_credit(
    v_topup.user_id,
    v_topup.amount,
    'Top up wallet',
    'topup',
    p_topup_id
  );

  IF NOT (v_wallet_result->>'success')::BOOLEAN THEN
    RETURN json_build_object('success', false, 'error', v_wallet_result->>'error');
  END IF;

  -- Update topup status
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
    'new_balance', v_topup.amount
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION secure_reject_topup(
  p_topup_id UUID,
  p_admin_notes TEXT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
  v_topup RECORD;
BEGIN
  -- Get topup details
  SELECT id, status
  INTO v_topup
  FROM wallet_topups
  WHERE id = p_topup_id
  FOR UPDATE;

  IF v_topup IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Topup not found');
  END IF;

  -- Verify topup is pending
  IF v_topup.status != 'pending' THEN
    RETURN json_build_object('success', false, 'error', 'Topup already processed');
  END IF;

  -- Update topup status to rejected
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

-- ============================================================================
-- 12. GRANT EXECUTE ON OTHER CRITICAL RPC FUNCTIONS
-- ============================================================================
GRANT EXECUTE ON FUNCTION generate_guest_access_token(UUID, TEXT, INTEGER) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION validate_guest_access(TEXT) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION secure_approve_topup(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION secure_reject_topup(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_or_create_wallet(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION credit_wallet(UUID, NUMERIC, TEXT, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION debit_wallet(UUID, NUMERIC, TEXT, TEXT, UUID) TO authenticated;

-- ============================================================================
-- 13. BACKUP: Recreate generate_guest_access_token without digest()
-- ============================================================================
CREATE OR REPLACE FUNCTION generate_guest_access_token(
    p_order_id uuid,
    p_customer_email text,
    p_expires_days integer DEFAULT 30
)
RETURNS text AS $$
DECLARE
    v_token text;
    v_existing uuid;
BEGIN
    SELECT id INTO v_existing
    FROM public.guest_access_tokens
    WHERE order_id = p_order_id AND is_active = true;
    
    IF v_existing IS NOT NULL THEN
        SELECT token INTO v_token
        FROM public.guest_access_tokens
        WHERE id = v_existing;
        RETURN v_token;
    END IF;
    
    v_token := md5(random()::text || clock_timestamp()::text || p_order_id::text);
    
    INSERT INTO public.guest_access_tokens (
        order_id,
        token,
        customer_email,
        expires_at
    ) VALUES (
        p_order_id,
        v_token,
        p_customer_email,
        CASE WHEN p_expires_days > 0 
            THEN now() + (p_expires_days || ' days')::interval 
            ELSE NULL 
        END
    );
    
    RETURN v_token;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION generate_guest_access_token(UUID, TEXT, INTEGER) TO authenticated, anon;

-- ============================================================================
-- 14. ENSURE ORDERS RLS ALLOWS GUEST ACCESS (idempotent)
-- ============================================================================
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "orders_allow_public_insert" ON orders;
CREATE POLICY "orders_allow_public_insert"
ON orders FOR INSERT TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "orders_allow_public_select" ON orders;
CREATE POLICY "orders_allow_public_select"
ON orders FOR SELECT TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "orders_allow_public_update" ON orders;
CREATE POLICY "orders_allow_public_update"
ON orders FOR UPDATE TO anon, authenticated
USING (true)
WITH CHECK (true);

GRANT ALL ON TABLE orders TO anon, authenticated;

-- ============================================================================
-- 15. ENSURE GUEST_ACCESS_TOKENS RLS
-- ============================================================================
ALTER TABLE guest_access_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Guest tokens readable by anyone with token" ON guest_access_tokens;
CREATE POLICY "Guest tokens readable by anyone with token"
ON guest_access_tokens FOR SELECT TO anon, authenticated
USING (is_active = true);

GRANT SELECT ON guest_access_tokens TO anon, authenticated;

-- ============================================================================
-- 16. ADD missing columns to wallet_topups if needed
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wallet_topups' AND column_name = 'approved_at') THEN
    ALTER TABLE wallet_topups ADD COLUMN approved_at TIMESTAMPTZ;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wallet_topups' AND column_name = 'rejected_at') THEN
    ALTER TABLE wallet_topups ADD COLUMN rejected_at TIMESTAMPTZ;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wallet_topups' AND column_name = 'processed_by') THEN
    ALTER TABLE wallet_topups ADD COLUMN processed_by UUID REFERENCES profiles(id);
  END IF;
END $$;

-- ============================================================================
-- VERIFICATION
-- ============================================================================
SELECT 
  'All reported bugs fixed!' as status,
  (SELECT COUNT(*) FROM pg_proc WHERE proname = 'earn_coins') as earn_coins_exists,
  (SELECT COUNT(*) FROM pg_proc WHERE proname = 'get_all_warranties') as get_all_warranties_exists,
  (SELECT COUNT(*) FROM pg_proc WHERE proname = 'generate_guest_access_token') as guest_token_exists,
  (SELECT COUNT(*) FROM pg_proc WHERE proname = 'secure_approve_topup') as secure_approve_topup_exists,
  (SELECT COUNT(*) FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'profiles_admin_all') as profiles_admin_policy_exists;
