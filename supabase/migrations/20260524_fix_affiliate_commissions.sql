-- ============================================================================
-- MIGRATION: Fix Affiliate Commission System
-- Date: 2026-05-24
-- Problems fixed:
--   1. commissions table may not exist or missing RLS
--   2. secure_create_commission RPC missing/broken
--   3. Trigger to auto-create commission on order paid
--   4. RLS allows affiliators to see own commissions
-- ============================================================================

-- ============================================================================
-- 1. ENSURE commissions TABLE EXISTS WITH CORRECT SCHEMA
-- ============================================================================
CREATE TABLE IF NOT EXISTS commissions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        uuid REFERENCES orders(id) ON DELETE CASCADE UNIQUE,
  voucher_code    text NOT NULL,
  affiliate_user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  order_amount    numeric(12,2) NOT NULL DEFAULT 0,
  commission_rate numeric(5,2)  NOT NULL DEFAULT 0,
  amount          numeric(12,2) NOT NULL DEFAULT 0,
  status          text NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','approved','paid','cancelled')),
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_commissions_order_id          ON commissions(order_id);
CREATE INDEX IF NOT EXISTS idx_commissions_affiliate_user_id ON commissions(affiliate_user_id);
CREATE INDEX IF NOT EXISTS idx_commissions_voucher_code      ON commissions(voucher_code);
CREATE INDEX IF NOT EXISTS idx_commissions_status            ON commissions(status);

-- ============================================================================
-- 2. RLS FOR commissions
-- ============================================================================
ALTER TABLE commissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own commissions"  ON commissions;
DROP POLICY IF EXISTS "Admin can manage commissions"    ON commissions;
DROP POLICY IF EXISTS "System can insert commissions"   ON commissions;

-- Affiliators see their own rows
CREATE POLICY "Users can view own commissions"
ON commissions FOR SELECT
TO authenticated
USING (affiliate_user_id = auth.uid());

-- Admin full access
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

-- Service role / SECURITY DEFINER functions can insert
CREATE POLICY "System can insert commissions"
ON commissions FOR INSERT
TO authenticated
WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON commissions TO authenticated;

-- ============================================================================
-- 3. secure_create_commission RPC
--    Called by: processOrderCommission() in frontend after wallet payment
--    Also called by trigger below for all payment methods
-- ============================================================================
-- Drop first to allow changing signature/return type
DROP FUNCTION IF EXISTS secure_create_commission(uuid, text);
DROP FUNCTION IF EXISTS secure_create_commission(uuid);

CREATE OR REPLACE FUNCTION secure_create_commission(
  p_order_id   uuid,
  p_voucher_code text DEFAULT NULL   -- optional override; uses order.voucher_code if null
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

  -- Prevent self-referral
  IF v_voucher.affiliate_user_id = v_order.user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Self-referral not allowed');
  END IF;

  -- Idempotency: skip if commission already exists for this order
  IF EXISTS (SELECT 1 FROM commissions WHERE order_id = p_order_id) THEN
    RETURN jsonb_build_object('success', true, 'error', 'Commission already exists');
  END IF;

  -- Tiered commission rate based on affiliator's total approved earnings
  SELECT COALESCE(SUM(amount), 0) INTO v_affiliate_earnings
  FROM commissions
  WHERE affiliate_user_id = v_voucher.affiliate_user_id
    AND status IN ('approved', 'paid');

  IF    v_affiliate_earnings >= 2500000 THEN v_commission_rate := 15.00;
  ELSIF v_affiliate_earnings >= 1000000 THEN v_commission_rate := 10.00;
  ELSIF v_affiliate_earnings >= 500000  THEN v_commission_rate := 7.00;
  ELSE                                        v_commission_rate := 5.00;
  END IF;

  -- Use voucher's own commission_percent if set (overrides tier)
  IF v_voucher.commission_percent IS NOT NULL AND v_voucher.commission_percent > 0 THEN
    v_commission_rate := v_voucher.commission_percent;
  END IF;

  v_commission_amount := ROUND(v_order.final_amount * (v_commission_rate / 100), 0);

  -- Insert commission record
  INSERT INTO commissions (
    order_id, voucher_code, affiliate_user_id,
    order_amount, commission_rate, amount, status
  ) VALUES (
    p_order_id, v_code, v_voucher.affiliate_user_id,
    v_order.final_amount, v_commission_rate, v_commission_amount, 'pending'
  );

  -- Update voucher used_count
  UPDATE vouchers SET used_count = COALESCE(used_count, 0) + 1
  WHERE code = v_code;

  RETURN jsonb_build_object(
    'success',          true,
    'commission',       v_commission_amount,
    'commission_rate',  v_commission_rate,
    'affiliate_user_id', v_voucher.affiliate_user_id
  );
END;
$$;

GRANT EXECUTE ON FUNCTION secure_create_commission(uuid, text) TO authenticated;

-- ============================================================================
-- 4. TRIGGER: Auto-calculate commission when order status → 'paid'
--    Covers bank transfer (admin marks paid) and all other payment methods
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
    PERFORM secure_create_commission(NEW.id, NEW.voucher_code);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_order_paid_calculate_commission ON orders;
CREATE TRIGGER on_order_paid_calculate_commission
  AFTER UPDATE OF status ON orders
  FOR EACH ROW
  EXECUTE FUNCTION trigger_calculate_commission();

-- ============================================================================
-- 5. ADMIN VIEW: all affiliators (vouchers with affiliate_user_id)
-- ============================================================================
DROP VIEW IF EXISTS affiliate_overview;

CREATE OR REPLACE VIEW affiliate_overview AS
SELECT
  v.id            AS voucher_id,
  v.code          AS voucher_code,
  v.commission_percent,
  v.used_count,
  v.is_active,
  v.created_at    AS joined_at,
  p.id            AS user_id,
  p.name          AS user_name,
  p.email         AS user_email,
  COALESCE(c.total_commissions, 0)  AS total_commissions,
  COALESCE(c.pending_amount, 0)     AS pending_amount,
  COALESCE(c.approved_amount, 0)    AS approved_amount,
  COALESCE(c.paid_amount, 0)        AS paid_amount,
  COALESCE(c.total_orders, 0)       AS total_orders
FROM vouchers v
JOIN profiles p ON p.id = v.affiliate_user_id
LEFT JOIN (
  SELECT
    affiliate_user_id,
    SUM(amount)                                          AS total_commissions,
    SUM(CASE WHEN status = 'pending'  THEN amount END)  AS pending_amount,
    SUM(CASE WHEN status = 'approved' THEN amount END)  AS approved_amount,
    SUM(CASE WHEN status = 'paid'     THEN amount END)  AS paid_amount,
    COUNT(*)                                             AS total_orders
  FROM commissions
  GROUP BY affiliate_user_id
) c ON c.affiliate_user_id = v.affiliate_user_id
WHERE v.affiliate_user_id IS NOT NULL;

GRANT SELECT ON affiliate_overview TO authenticated;

SELECT 'Affiliate commission system fixed!' AS result;
