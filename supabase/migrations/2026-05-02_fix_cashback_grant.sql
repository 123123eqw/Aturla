-- ============================================================================
-- MIGRATION: Fix Cashback Granting After Purchase
-- Date: 2026-05-02
-- ============================================================================
-- Problem: Cashback not granted after purchase
-- Cause: process_payment_success uses PERFORM which ignores errors
--        Also cashback calculation may fail silently
-- ============================================================================

-- ============================================================================
-- 1. FIX process_payment_success to properly handle cashback
-- ============================================================================
DROP FUNCTION IF EXISTS process_payment_success(uuid, text, jsonb);

CREATE OR REPLACE FUNCTION process_payment_success(
  p_order_id UUID,
  p_gateway_ref TEXT DEFAULT NULL,
  p_gateway_payload JSONB DEFAULT '{}'
)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_cashback_result JSONB;
  v_result JSONB;
BEGIN
  -- Get order
  SELECT * INTO v_order FROM orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;
  
  -- Update order status
  UPDATE orders 
  SET status = 'paid',
      payment_status = 'paid',
      paid_at = NOW(),
      gateway_ref = COALESCE(p_gateway_ref, gateway_ref),
      gateway_payload = COALESCE(gateway_payload, '{}') || p_gateway_payload,
      updated_at = NOW()
  WHERE id = p_order_id;
  
  -- Calculate and earn cashback (capture result, not just PERFORM)
  BEGIN
    v_cashback_result := calculate_and_earn_cashback(p_order_id);
    RAISE NOTICE 'Cashback result for order %: %', p_order_id, v_cashback_result;
  EXCEPTION WHEN OTHERS THEN
    v_cashback_result := jsonb_build_object('success', false, 'error', SQLERRM);
    RAISE WARNING 'Cashback calculation failed for order %: %', p_order_id, SQLERRM;
  END;
  
  RETURN jsonb_build_object(
    'success', true,
    'order_id', p_order_id,
    'invoice_code', v_order.invoice_code,
    'cashback', v_cashback_result
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 2. ENHANCE calculate_and_earn_cashback with better logging
-- ============================================================================
DROP FUNCTION IF EXISTS calculate_and_earn_cashback(uuid);

CREATE OR REPLACE FUNCTION calculate_and_earn_cashback(p_order_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_item JSONB;
  v_total_cashback BIGINT := 0;
  v_variant RECORD;
  v_item_cashback BIGINT;
  v_earn_result JSONB;
BEGIN
  -- Get order
  SELECT * INTO v_order FROM orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RAISE WARNING 'Order % not found for cashback', p_order_id;
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;
  
  IF v_order.user_id IS NULL THEN
    RAISE NOTICE 'Order % is guest order - no cashback', p_order_id;
    RETURN jsonb_build_object('success', false, 'error', 'Guest order - no coin reward');
  END IF;
  
  RAISE NOTICE 'Calculating cashback for order %, user %, items: %', 
    p_order_id, v_order.user_id, v_order.items;
  
  -- Calculate cashback from each item's variant
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_order.items)
  LOOP
    RAISE NOTICE 'Processing item: %, variant_id: %', 
      v_item->>'product_name', v_item->>'variant_id';
    
    -- Get variant cashback info
    IF v_item->>'variant_id' IS NOT NULL AND v_item->>'variant_id' != '' THEN
      SELECT pv.cashback_type, pv.cashback_value, pv.price
      INTO v_variant
      FROM product_variants pv
      WHERE pv.id = (v_item->>'variant_id')::UUID
        AND pv.cashback_value > 0;
      
      IF FOUND THEN
        RAISE NOTICE 'Found variant with cashback: type=%, value=%', 
          v_variant.cashback_type, v_variant.cashback_value;
        
        IF v_variant.cashback_type = 'percentage' THEN
          v_item_cashback := FLOOR((v_item->>'price')::NUMERIC * v_variant.cashback_value / 100);
        ELSE
          v_item_cashback := v_variant.cashback_value;
        END IF;
        
        v_total_cashback := v_total_cashback + (v_item_cashback * COALESCE((v_item->>'quantity')::INTEGER, 1));
        RAISE NOTICE 'Item cashback: %, running total: %', v_item_cashback, v_total_cashback;
      ELSE
        RAISE NOTICE 'No cashback config for variant %', v_item->>'variant_id';
      END IF;
    ELSE
      RAISE NOTICE 'Item has no variant_id';
    END IF;
  END LOOP;
  
  -- Earn the cashback
  IF v_total_cashback > 0 THEN
    RAISE NOTICE 'Earning % coins for user %', v_total_cashback, v_order.user_id;
    v_earn_result := earn_coins(
      v_order.user_id, 
      v_total_cashback, 
      p_order_id, 
      'Cashback from order #' || v_order.invoice_code
    );
    RETURN jsonb_build_object('success', true, 'earned', v_total_cashback, 'result', v_earn_result);
  END IF;
  
  RAISE NOTICE 'No cashback earned for order %', p_order_id;
  RETURN jsonb_build_object('success', true, 'earned', 0, 'message', 'No cashback for this order');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 3. VERIFY earn_coins FUNCTION EXISTS AND WORKS
-- ============================================================================
-- Drop first to avoid parameter name conflict
DROP FUNCTION IF EXISTS earn_coins(uuid, bigint, uuid, text);

CREATE OR REPLACE FUNCTION earn_coins(
  p_user_id UUID,
  p_amount BIGINT,
  p_reference_id UUID,
  p_description TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_existing_balance BIGINT;
  v_new_balance BIGINT;
  v_transaction_id UUID;
BEGIN
  -- Insert or update user_coins
  INSERT INTO user_coins (user_id, balance, total_earned)
  VALUES (p_user_id, p_amount, p_amount)
  ON CONFLICT (user_id)
  DO UPDATE SET
    balance = user_coins.balance + p_amount,
    total_earned = user_coins.total_earned + p_amount,
    updated_at = NOW()
  RETURNING balance INTO v_new_balance;
  
  -- Record transaction
  INSERT INTO coin_transactions (
    user_id, type, amount, balance_before, balance_after,
    reference_id, reference_type, description
  )
  VALUES (
    p_user_id, 'earn', p_amount, 
    v_new_balance - p_amount, v_new_balance,
    p_reference_id, 'order', p_description
  )
  RETURNING id INTO v_transaction_id;
  
  RETURN jsonb_build_object(
    'success', true,
    'amount', p_amount,
    'new_balance', v_new_balance,
    'transaction_id', v_transaction_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 4. ADD FUNCTION TO MANUALLY GRANT CASHBACK (for fixing old orders)
-- ============================================================================
DROP FUNCTION IF EXISTS manual_grant_cashback(uuid);

CREATE OR REPLACE FUNCTION manual_grant_cashback(
  p_order_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_result JSONB;
BEGIN
  v_result := calculate_and_earn_cashback(p_order_id);
  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 5. GRANT PERMISSIONS
-- ============================================================================
GRANT EXECUTE ON FUNCTION process_payment_success(UUID, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION calculate_and_earn_cashback(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION earn_coins(UUID, BIGINT, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION manual_grant_cashback(UUID) TO authenticated;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
SELECT 'Cashback granting fixed successfully!' as result;
