-- ============================================
-- FIX: Cashback coin not granted after purchase
-- ============================================

-- Problem: process_payment_success uses PERFORM which ignores errors
-- Solution: Capture result and log warnings for debugging

CREATE OR REPLACE FUNCTION process_payment_success(
  p_order_id UUID,
  p_gateway_ref TEXT DEFAULT NULL,
  p_gateway_payload JSONB DEFAULT '{}'
)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_cashback_result JSONB;
  v_coin_result JSONB;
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
    v_coin_result := confirm_coin_spend(v_order.user_id, p_order_id);
    
    IF NOT (v_coin_result->>'success')::boolean THEN
      RAISE WARNING 'Coin spend confirmation failed for order %: %', p_order_id, v_coin_result->>'error';
    END IF;
  END IF;
  
  -- Calculate and earn cashback - CAPTURE RESULT!
  v_cashback_result := calculate_and_earn_cashback(p_order_id);
  
  -- Log if cashback failed (for debugging)
  IF NOT (v_cashback_result->>'success')::boolean THEN
    RAISE WARNING 'Cashback calculation failed for order %: %', p_order_id, v_cashback_result->>'error';
  ELSIF COALESCE((v_cashback_result->>'earned')::BIGINT, 0) = 0 THEN
    RAISE LOG 'No cashback earned for order %: %', p_order_id, v_cashback_result->>'message';
  END IF;
  
  RETURN jsonb_build_object(
    'success', true, 
    'order_id', p_order_id, 
    'invoice_code', v_order.invoice_code,
    'cashback', v_cashback_result
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- ALSO fix calculate_and_earn_cashback to handle edge cases better
-- ============================================

CREATE OR REPLACE FUNCTION calculate_and_earn_cashback(p_order_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_item JSONB;
  v_total_cashback BIGINT := 0;
  v_variant RECORD;
  v_item_cashback BIGINT;
  v_item_count INTEGER := 0;
  v_items_with_variant INTEGER := 0;
BEGIN
  -- Get order
  SELECT * INTO v_order FROM orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;
  
  IF v_order.user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Guest order - no coin reward');
  END IF;
  
  -- Check if order has items
  IF v_order.items IS NULL OR jsonb_array_length(v_order.items) = 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order has no items');
  END IF;
  
  -- Calculate cashback from each item's variant
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_order.items)
  LOOP
    v_item_count := v_item_count + 1;
    
    -- Get variant cashback info
    IF v_item->>'variant_id' IS NOT NULL AND v_item->>'variant_id' != '' THEN
      v_items_with_variant := v_items_with_variant + 1;
      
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
  
  -- Debug info
  IF v_items_with_variant = 0 THEN
    RETURN jsonb_build_object(
      'success', true, 
      'earned', 0, 
      'message', 'No items with variant_id found',
      'debug', jsonb_build_object('total_items', v_item_count)
    );
  END IF;
  
  -- Earn the cashback
  IF v_total_cashback > 0 THEN
    RETURN earn_coins(v_order.user_id, v_total_cashback, p_order_id, 'Cashback from order #' || v_order.invoice_code);
  END IF;
  
  RETURN jsonb_build_object(
    'success', true, 
    'earned', 0, 
    'message', 'No cashback for this order (cashback_value may be 0)',
    'debug', jsonb_build_object('items_with_variant', v_items_with_variant, 'total_items', v_item_count)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- Manual fix function: Grant missing cashback for existing orders
-- ============================================

CREATE OR REPLACE FUNCTION fix_missing_cashback_for_order(p_order_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_result JSONB;
BEGIN
  -- Get order
  SELECT * INTO v_order FROM orders WHERE id = p_order_id;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;
  
  -- Only for paid orders
  IF v_order.status NOT IN ('paid', 'completed') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order must be paid to grant cashback');
  END IF;
  
  -- Check if already has coin_earned
  IF COALESCE(v_order.coin_earned, 0) > 0 THEN
    RETURN jsonb_build_object(
      'success', false, 
      'error', 'Order already has cashback granted: ' || v_order.coin_earned || ' coins'
    );
  END IF;
  
  -- Check if already has earn transaction
  IF EXISTS (
    SELECT 1 FROM coin_transactions
    WHERE reference_id = p_order_id AND type = 'earn'
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Coin transaction already exists for this order');
  END IF;
  
  -- Calculate and grant cashback
  v_result := calculate_and_earn_cashback(p_order_id);
  
  RETURN jsonb_build_object(
    'success', (v_result->>'success')::boolean,
    'result', v_result,
    'order_id', p_order_id,
    'user_id', v_order.user_id,
    'invoice_code', v_order.invoice_code
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- Query to find orders with missing cashback (for admin use)
-- ============================================

-- View: Orders that should have cashback but don't
CREATE OR REPLACE VIEW orders_missing_cashback AS
SELECT 
  o.id,
  o.invoice_code,
  o.user_id,
  o.status,
  o.coin_earned,
  o.paid_at,
  o.items,
  -- Count items that have variant_id
  (
    SELECT COUNT(*) 
    FROM jsonb_array_elements(o.items) item
    WHERE item->>'variant_id' IS NOT NULL
  ) as items_with_variant
FROM orders o
WHERE o.status IN ('paid', 'completed')
  AND o.user_id IS NOT NULL
  AND COALESCE(o.coin_earned, 0) = 0
  AND o.paid_at > NOW() - INTERVAL '30 days'  -- Recent orders only
  AND EXISTS (
    SELECT 1 FROM jsonb_array_elements(o.items) item
    WHERE item->>'variant_id' IS NOT NULL
  )
ORDER BY o.paid_at DESC;

SELECT 'Cashback fix migration applied successfully!' as result;
