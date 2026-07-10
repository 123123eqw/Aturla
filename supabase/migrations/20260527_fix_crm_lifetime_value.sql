-- ============================================================
-- FIX: CRM Lifetime Value includes Nokos + Wallet spending
-- ============================================================
-- Problem: lifetime_value, total_orders only count from `orders` table
-- But users also spend via nokos (direct wallet deduction)
-- This migration:
--   1. Creates RPC to recalculate all user stats from all sources
--   2. Adds trigger on nokos_orders to update CRM stats
--   3. Runs initial recalculation for all existing users
-- ============================================================

-- 1. RPC: Recalculate CRM stats for a single user (or all users)
CREATE OR REPLACE FUNCTION public.crm_recalculate_user_stats(p_user_id UUID DEFAULT NULL)
RETURNS JSON AS $$
DECLARE
  v_user RECORD;
  v_orders_total NUMERIC;
  v_orders_count INTEGER;
  v_nokos_total NUMERIC;
  v_nokos_count INTEGER;
  v_total_ltv NUMERIC;
  v_total_orders INTEGER;
  v_last_order TIMESTAMPTZ;
  v_first_order TIMESTAMPTZ;
  v_updated INTEGER := 0;
BEGIN
  FOR v_user IN 
    SELECT id FROM profiles 
    WHERE role = 'user' 
      AND (p_user_id IS NULL OR id = p_user_id)
  LOOP
    -- Count from orders table (completed/paid)
    SELECT 
      COALESCE(SUM(final_amount), 0),
      COUNT(*),
      MAX(created_at),
      MIN(created_at)
    INTO v_orders_total, v_orders_count, v_last_order, v_first_order
    FROM orders
    WHERE user_id = v_user.id
      AND status IN ('completed', 'paid', 'delivered');

    -- Count from nokos_orders (FINISHED = successful, or any with OTP received)
    SELECT 
      COALESCE(SUM(price_idr), 0),
      COUNT(*)
    INTO v_nokos_total, v_nokos_count
    FROM nokos_orders
    WHERE user_id = v_user.id
      AND (status = 'FINISHED' OR otp IS NOT NULL);

    -- Also check nokos last order date
    IF v_last_order IS NULL THEN
      SELECT MAX(created_at) INTO v_last_order
      FROM nokos_orders
      WHERE user_id = v_user.id AND (status = 'FINISHED' OR otp IS NOT NULL);
    ELSE
      SELECT GREATEST(v_last_order, COALESCE(MAX(created_at), v_last_order)) INTO v_last_order
      FROM nokos_orders
      WHERE user_id = v_user.id AND (status = 'FINISHED' OR otp IS NOT NULL);
    END IF;

    IF v_first_order IS NULL THEN
      SELECT MIN(created_at) INTO v_first_order
      FROM nokos_orders
      WHERE user_id = v_user.id AND (status = 'FINISHED' OR otp IS NOT NULL);
    ELSE
      SELECT LEAST(v_first_order, COALESCE(MIN(created_at), v_first_order)) INTO v_first_order
      FROM nokos_orders
      WHERE user_id = v_user.id AND (status = 'FINISHED' OR otp IS NOT NULL);
    END IF;

    -- Combine totals
    v_total_ltv := v_orders_total + v_nokos_total;
    v_total_orders := v_orders_count + v_nokos_count;

    -- Update profile
    UPDATE profiles SET
      lifetime_value = v_total_ltv,
      total_orders = v_total_orders,
      avg_order_value = CASE WHEN v_total_orders > 0 THEN v_total_ltv / v_total_orders ELSE 0 END,
      last_order_at = v_last_order,
      first_order_at = v_first_order,
      last_active_at = GREATEST(
        COALESCE(last_active_at, '1970-01-01'::timestamptz),
        COALESCE(v_last_order, '1970-01-01'::timestamptz)
      )
    WHERE id = v_user.id;

    v_updated := v_updated + 1;
  END LOOP;

  RETURN json_build_object('success', true, 'updated', v_updated);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.crm_recalculate_user_stats(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.crm_recalculate_user_stats(UUID) TO service_role;

-- 2. Trigger: Update CRM stats when nokos order finishes
CREATE OR REPLACE FUNCTION public.update_crm_stats_nokos()
RETURNS TRIGGER AS $$
BEGIN
  -- Only trigger when status changes to FINISHED or OTP is received
  IF (NEW.status = 'FINISHED' AND (OLD.status IS NULL OR OLD.status != 'FINISHED'))
     OR (NEW.otp IS NOT NULL AND OLD.otp IS NULL) THEN
    UPDATE public.profiles SET
      total_orders = COALESCE(total_orders, 0) + 1,
      lifetime_value = COALESCE(lifetime_value, 0) + COALESCE(NEW.price_idr, 0),
      last_order_at = NOW(),
      first_order_at = COALESCE(first_order_at, NOW()),
      last_active_at = NOW(),
      avg_order_value = (COALESCE(lifetime_value, 0) + COALESCE(NEW.price_idr, 0)) / (COALESCE(total_orders, 0) + 1)
    WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop if exists to avoid duplicate
DROP TRIGGER IF EXISTS trg_update_crm_stats_nokos ON public.nokos_orders;
CREATE TRIGGER trg_update_crm_stats_nokos
  AFTER UPDATE ON public.nokos_orders
  FOR EACH ROW EXECUTE FUNCTION public.update_crm_stats_nokos();

-- 3. Also update last_active_at on wallet topup approval
CREATE OR REPLACE FUNCTION public.update_last_active_on_topup()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'approved' AND (OLD.status IS NULL OR OLD.status != 'approved') THEN
    UPDATE public.profiles SET
      last_active_at = NOW()
    WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_update_last_active_topup ON public.wallet_topups;
CREATE TRIGGER trg_update_last_active_topup
  AFTER UPDATE ON public.wallet_topups
  FOR EACH ROW EXECUTE FUNCTION public.update_last_active_on_topup();

-- 4. Run initial recalculation for ALL existing users
-- This will fix all users who have nokos orders but 0 lifetime_value
SELECT public.crm_recalculate_user_stats(NULL);

-- Done
SELECT 'CRM lifetime value fix applied — all user stats recalculated' AS result;
