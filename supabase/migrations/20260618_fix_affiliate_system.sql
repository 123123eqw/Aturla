-- ============================================================================
-- MIGRATION: Fix Affiliate System - Creation + Commission → Wallet
-- Date: 2026-06-18
-- Problems fixed:
--   1. Regular users can't create affiliate vouchers (RLS blocks INSERT)
--   2. Commissions created as 'pending' but never credited to wallet
--   3. secure_create_commission doesn't credit wallet immediately
--   4. Ensure commission auto-approves and credits wallet on purchase
-- ============================================================================

-- ============================================================================
-- 1. FIX RLS: Allow users to INSERT their own affiliate vouchers
-- ============================================================================
DROP POLICY IF EXISTS "allow_user_insert_own_voucher" ON vouchers;
CREATE POLICY "allow_user_insert_own_voucher"
ON vouchers
FOR INSERT
TO authenticated
WITH CHECK (affiliate_user_id = auth.uid());

-- Allow users to UPDATE their own affiliate vouchers (e.g. toggle active)
DROP POLICY IF EXISTS "allow_user_update_own_voucher" ON vouchers;
CREATE POLICY "allow_user_update_own_voucher"
ON vouchers
FOR UPDATE
TO authenticated
USING (affiliate_user_id = auth.uid())
WITH CHECK (affiliate_user_id = auth.uid());

-- ============================================================================
-- 2. ENSURE withdrawals TABLE EXISTS WITH PROPER SCHEMA
-- ============================================================================
CREATE TABLE IF NOT EXISTS withdrawals (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  user_email TEXT,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  bank_name TEXT,
  account_number TEXT,
  account_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'approved', 'rejected', 'paid')),
  admin_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- RLS for withdrawals
ALTER TABLE withdrawals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own withdrawals" ON withdrawals;
CREATE POLICY "Users can view own withdrawals"
ON withdrawals FOR SELECT
TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can insert own withdrawals" ON withdrawals;
CREATE POLICY "Users can insert own withdrawals"
ON withdrawals FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Admin can manage withdrawals" ON withdrawals;
CREATE POLICY "Admin can manage withdrawals"
ON withdrawals FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = auth.uid() AND r.name = 'admin'
  )
);

GRANT SELECT, INSERT ON withdrawals TO authenticated;

CREATE INDEX IF NOT EXISTS idx_withdrawals_user_id ON withdrawals(user_id);
CREATE INDEX IF NOT EXISTS idx_withdrawals_status ON withdrawals(status);

-- ============================================================================
-- 3. UPDATE secure_create_commission: Auto-approve + Credit Wallet
--    This is the PRIMARY commission function used by:
--    - Frontend: processOrderCommission() after wallet payment
--    - Trigger: on_order_paid_calculate_commission after order status → paid
-- ============================================================================
DROP FUNCTION IF EXISTS secure_create_commission(uuid, text);
DROP FUNCTION IF EXISTS secure_create_commission(uuid);

CREATE OR REPLACE FUNCTION secure_create_commission(
  p_order_id   uuid,
  p_voucher_code text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order              RECORD;
  v_voucher            RECORD;
  v_commission_rate    numeric(5,2);
  v_commission_amount  numeric(12,2);
  v_affiliate_earnings numeric(12,2);
  v_code               text;
  v_wallet_balance     numeric;
  v_max_commission     numeric := 100000; -- Max commission cap: Rp 100,000
BEGIN
  -- Get order
  SELECT * INTO v_order FROM orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;

  -- Only process paid/completed orders
  IF v_order.status NOT IN ('paid', 'completed') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not paid yet');
  END IF;

  -- Determine voucher code to use
  v_code := COALESCE(p_voucher_code, v_order.voucher_code);
  IF v_code IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No voucher used');
  END IF;

  -- Get voucher with affiliate owner
  SELECT * INTO v_voucher
  FROM vouchers
  WHERE code = v_code AND affiliate_user_id IS NOT NULL;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not an affiliate voucher');
  END IF;

  -- Prevent self-referral (check user_id on order)
  IF v_order.user_id IS NOT NULL AND v_voucher.affiliate_user_id = v_order.user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Self-referral not allowed');
  END IF;

  -- Also check by email to prevent guest self-referral
  IF v_order.customer_email IS NOT NULL THEN
    DECLARE
      v_affiliate_email TEXT;
    BEGIN
      SELECT email INTO v_affiliate_email
      FROM profiles
      WHERE id = v_voucher.affiliate_user_id;

      IF v_affiliate_email IS NOT NULL AND
         LOWER(v_affiliate_email) = LOWER(v_order.customer_email) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Self-referral not allowed');
      END IF;
    END;
  END IF;

  -- Idempotency: skip if commission already exists for this order
  IF EXISTS (SELECT 1 FROM commissions WHERE order_id = p_order_id) THEN
    RETURN jsonb_build_object('success', true, 'message', 'Commission already exists');
  END IF;

  -- Tiered commission rate based on affiliator's total approved earnings
  SELECT COALESCE(SUM(amount), 0) INTO v_affiliate_earnings
  FROM commissions
  WHERE affiliate_user_id = v_voucher.affiliate_user_id
    AND status IN ('approved', 'paid');

  IF    v_affiliate_earnings >= 2500000 THEN v_commission_rate := 15.00;
  ELSIF v_affiliate_earnings >= 1000000 THEN v_commission_rate := 10.00;
  ELSIF v_affiliate_earnings >= 500000  THEN v_commission_rate := 7.00;
  ELSE                                       v_commission_rate := 5.00;
  END IF;

  -- Use voucher's own commission_percent if set (overrides tier)
  IF v_voucher.commission_percent IS NOT NULL AND v_voucher.commission_percent > 0 THEN
    v_commission_rate := v_voucher.commission_percent;
  END IF;

  v_commission_amount := ROUND(v_order.final_amount * (v_commission_rate / 100), 0);

  -- Apply max commission cap
  IF v_commission_amount > v_max_commission THEN
    v_commission_amount := v_max_commission;
  END IF;

  -- Don't create zero-value commissions
  IF v_commission_amount <= 0 THEN
    RETURN jsonb_build_object('success', true, 'message', 'Zero commission amount');
  END IF;

  -- Insert commission record as APPROVED (auto-approve)
  INSERT INTO commissions (
    order_id, voucher_code, affiliate_user_id,
    order_amount, commission_rate, amount, status
  ) VALUES (
    p_order_id, v_code, v_voucher.affiliate_user_id,
    v_order.final_amount, v_commission_rate, v_commission_amount, 'approved'
  );

  -- Update voucher used_count
  UPDATE vouchers SET used_count = COALESCE(used_count, 0) + 1
  WHERE code = v_code;

  -- Credit affiliate user's wallet immediately
  PERFORM secure_wallet_credit(
    v_voucher.affiliate_user_id,
    v_commission_amount,
    'Komisi affiliate dari order #' || COALESCE(v_order.invoice_code, LEFT(p_order_id::TEXT, 8)),
    'commission',
    p_order_id
  );

  -- Create notification for affiliate user
  INSERT INTO notifications (user_id, type, title, message, data)
  VALUES (
    v_voucher.affiliate_user_id,
    'commission',
    'Komisi Affiliate Diterima!',
    'Anda mendapat komisi sebesar Rp ' || v_commission_amount::TEXT || ' dari order #' || COALESCE(v_order.invoice_code, LEFT(p_order_id::TEXT, 8)),
    jsonb_build_object(
      'commission_amount', v_commission_amount,
      'order_id', p_order_id,
      'voucher_code', v_code
    )
  );

  RETURN jsonb_build_object(
    'success',           true,
    'commission',        v_commission_amount,
    'commission_rate',   v_commission_rate,
    'affiliate_user_id', v_voucher.affiliate_user_id,
    'wallet_credited',   true
  );
END;
$$;

GRANT EXECUTE ON FUNCTION secure_create_commission(uuid, text) TO authenticated;

-- ============================================================================
-- 4. UPDATE TRIGGER to use updated secure_create_commission
--    The trigger already calls secure_create_commission, but let's ensure
--    it's the updated version that auto-approves and credits wallet
-- ============================================================================
DROP TRIGGER IF EXISTS on_order_paid_calculate_commission ON orders;
DROP FUNCTION IF EXISTS trigger_calculate_commission();

CREATE OR REPLACE FUNCTION trigger_calculate_commission()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NEW.status IN ('paid', 'completed')
     AND (OLD.status IS NULL OR OLD.status NOT IN ('paid', 'completed'))
     AND NEW.voucher_code IS NOT NULL
  THEN
    -- Fire and forget - don't block order update if commission fails
    BEGIN
      PERFORM secure_create_commission(NEW.id, NEW.voucher_code);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Commission calculation failed for order %: %', NEW.id, SQLERRM;
    END;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_order_paid_calculate_commission
  AFTER UPDATE OF status ON orders
  FOR EACH ROW
  EXECUTE FUNCTION trigger_calculate_commission();

-- ============================================================================
-- 5. ENSURE notifications TABLE EXISTS (for commission notifications)
-- ============================================================================
CREATE TABLE IF NOT EXISTS notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'info',
  title TEXT NOT NULL,
  message TEXT,
  data JSONB DEFAULT '{}',
  read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own notifications" ON notifications;
CREATE POLICY "Users can view own notifications"
ON notifications FOR SELECT
TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "System can insert notifications" ON notifications;
CREATE POLICY "System can insert notifications"
ON notifications FOR INSERT
TO authenticated
WITH CHECK (true);

GRANT SELECT, INSERT ON notifications TO authenticated;

-- ============================================================================
-- 6. FIX: Ensure profiles has affiliate columns
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'is_affiliate'
  ) THEN
    ALTER TABLE profiles ADD COLUMN is_affiliate BOOLEAN DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'affiliate_code'
  ) THEN
    ALTER TABLE profiles ADD COLUMN affiliate_code TEXT;
  END IF;
END $$;

-- Allow users to update their own profile affiliate fields
DROP POLICY IF EXISTS "allow_users_update_own_profile_affiliate" ON profiles;
CREATE POLICY "allow_users_update_own_profile_affiliate"
ON profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- ============================================================================
-- 7. Admin view policy for commissions (ensure admin can see all)
-- ============================================================================
DROP POLICY IF EXISTS "Admin can manage commissions" ON commissions;
CREATE POLICY "Admin can manage commissions"
ON commissions FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = auth.uid() AND r.name = 'admin'
  )
);

SELECT 'Affiliate system fixed: RLS + auto-approve + wallet credit!' AS result;
