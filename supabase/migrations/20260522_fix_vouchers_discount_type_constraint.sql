-- ============================================================================
-- MIGRATION: Fix vouchers discount_type check constraint
-- Date: 2026-05-22
-- Problem: Constraint uses 'percentage' but frontend sends 'percent'
-- Fix: Update constraint to accept 'percent' (matching frontend values)
-- ============================================================================

-- Step 1: Drop the incorrect constraint
ALTER TABLE vouchers
  DROP CONSTRAINT IF EXISTS vouchers_discount_type_check;

-- Step 2: Add the correct constraint matching frontend values ('percent' | 'fixed')
ALTER TABLE vouchers
  ADD CONSTRAINT vouchers_discount_type_check
  CHECK (discount_type IN ('percent', 'fixed'));

-- Step 3: Fix any existing rows that used 'percentage' (from old inserts)
UPDATE vouchers
  SET discount_type = 'percent'
  WHERE discount_type = 'percentage';

-- Step 4: Update validate_voucher function to use correct value
CREATE OR REPLACE FUNCTION validate_voucher(
  p_code text,
  p_user_id uuid DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_voucher RECORD;
  v_user_usage integer;
BEGIN
  -- Find active voucher
  SELECT * INTO v_voucher
  FROM vouchers
  WHERE code = UPPER(p_code)
    AND is_active = true
    AND (valid_from IS NULL OR valid_from <= now())
    AND (valid_until IS NULL OR valid_until >= now());

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Voucher not found or expired');
  END IF;

  -- Check total usage limit
  IF v_voucher.max_usage IS NOT NULL AND v_voucher.used_count >= v_voucher.max_usage THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Voucher usage limit reached');
  END IF;

  -- Check per-user limit
  IF p_user_id IS NOT NULL AND v_voucher.max_usage_per_user IS NOT NULL THEN
    SELECT COUNT(*) INTO v_user_usage
    FROM orders
    WHERE user_id = p_user_id
      AND voucher_code = v_voucher.code
      AND status IN ('paid', 'completed');

    IF v_user_usage >= v_voucher.max_usage_per_user THEN
      RETURN jsonb_build_object('valid', false, 'error', 'You have already used this voucher');
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'valid', true,
    'voucher_id', v_voucher.id,
    'code', v_voucher.code,
    'discount_type', v_voucher.discount_type,
    'discount_value', v_voucher.discount_value,
    'min_purchase', v_voucher.min_purchase,
    'max_discount', v_voucher.max_discount,
    'affiliate_user_id', v_voucher.affiliate_user_id,
    'commission_percent', v_voucher.commission_percent
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

SELECT 'vouchers discount_type constraint fixed: now accepts percent and fixed' AS result;
