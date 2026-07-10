-- ============================================================================
-- MIGRATION: Fix Cashback Coin Not Credited + Add Notification
-- Date: 2026-05-12
-- ============================================================================
-- Problem: 
--   1. Admin marks order as paid via direct UPDATE (bypasses cashback logic)
--   2. No notification sent when cashback is earned
--   3. Wallet payment creates order as 'paid' then calls processSuccess which fails
-- 
-- Solution:
--   1. Add DB trigger that auto-grants cashback when order status changes to 'paid'
--   2. Add notification creation in earn_coins function
--   3. Frontend fixes handle the wallet payment flow
-- ============================================================================

-- ============================================================================
-- 1. CREATE TRIGGER: Auto-grant cashback when order becomes paid
--    This is a safety net - catches cases where admin directly updates status
-- ============================================================================
CREATE OR REPLACE FUNCTION trigger_cashback_on_paid()
RETURNS TRIGGER AS $$
DECLARE
  v_cashback_result JSONB;
BEGIN
  -- Only trigger when status changes TO 'paid' from something else
  IF NEW.status = 'paid' AND (OLD.status IS NULL OR OLD.status != 'paid') THEN
    -- Only for logged-in users
    IF NEW.user_id IS NOT NULL THEN
      -- Check if cashback already granted
      IF NOT EXISTS (
        SELECT 1 FROM coin_transactions
        WHERE reference_id = NEW.id AND type = 'earn'
      ) THEN
        -- Calculate and grant cashback
        BEGIN
          v_cashback_result := calculate_and_earn_cashback(NEW.id);
          RAISE NOTICE 'Trigger cashback for order %: %', NEW.id, v_cashback_result;
        EXCEPTION WHEN OTHERS THEN
          RAISE WARNING 'Trigger cashback failed for order %: %', NEW.id, SQLERRM;
        END;
      END IF;
      
      -- Confirm coin spend if coins were used
      IF COALESCE(NEW.coin_used, 0) > 0 THEN
        IF NOT EXISTS (
          SELECT 1 FROM coin_transactions
          WHERE reference_id = NEW.id AND type = 'spend'
        ) THEN
          BEGIN
            PERFORM confirm_coin_spend(NEW.user_id, NEW.id);
          EXCEPTION WHEN OTHERS THEN
            RAISE WARNING 'Confirm coin spend failed for order %: %', NEW.id, SQLERRM;
          END;
        END IF;
      END IF;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop existing trigger if any
DROP TRIGGER IF EXISTS trg_cashback_on_paid ON orders;

-- Create trigger (AFTER UPDATE so the status is already committed)
CREATE TRIGGER trg_cashback_on_paid
  AFTER UPDATE OF status ON orders
  FOR EACH ROW
  WHEN (NEW.status = 'paid' AND OLD.status != 'paid')
  EXECUTE FUNCTION trigger_cashback_on_paid();

-- ============================================================================
-- 2. UPDATE earn_coins to also create a notification
-- ============================================================================
DROP FUNCTION IF EXISTS earn_coins(UUID, BIGINT, UUID, TEXT);

CREATE OR REPLACE FUNCTION earn_coins(
  p_user_id UUID,
  p_amount BIGINT,
  p_order_id UUID,
  p_description TEXT DEFAULT 'Cashback reward'
)
RETURNS JSONB AS $$
DECLARE
  v_balance BIGINT;
  v_new_balance BIGINT;
  v_expired_at TIMESTAMP WITH TIME ZONE;
  v_transaction_id UUID;
  v_invoice_code TEXT;
  v_user_name TEXT;
  v_order_items TEXT;
  v_admin RECORD;
BEGIN
  IF p_amount <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid amount');
  END IF;
  
  -- Check not already earned for this order
  IF EXISTS (
    SELECT 1 FROM coin_transactions
    WHERE reference_id = p_order_id AND type = 'earn' AND user_id = p_user_id
  ) THEN
    RETURN jsonb_build_object('success', true, 'message', 'Already earned for this order', 'earned', 0);
  END IF;
  
  -- Coin expires in 90 days
  v_expired_at := NOW() + INTERVAL '90 days';
  
  -- Lock and update
  SELECT uc.balance INTO v_balance
  FROM user_coins uc
  WHERE uc.user_id = p_user_id
  FOR UPDATE;
  
  IF NOT FOUND THEN
    -- Auto-create
    INSERT INTO user_coins (user_id, balance, reserved, total_earned)
    VALUES (p_user_id, p_amount, 0, p_amount);
    v_balance := 0;
    v_new_balance := p_amount;
  ELSE
    UPDATE user_coins
    SET 
      balance = balance + p_amount,
      total_earned = total_earned + p_amount,
      updated_at = NOW()
    WHERE user_id = p_user_id;
    v_new_balance := v_balance + p_amount;
  END IF;
  
  -- Insert earn transaction with expiry
  INSERT INTO coin_transactions (user_id, type, amount, balance_before, balance_after, reference_id, reference_type, description, expired_at)
  VALUES (p_user_id, 'earn', p_amount, v_balance, v_new_balance, p_order_id, 'order', p_description, v_expired_at)
  RETURNING id INTO v_transaction_id;
  
  -- Update order with coin earned
  UPDATE orders SET coin_earned = p_amount WHERE id = p_order_id;
  
  -- Get order details for notification
  SELECT invoice_code INTO v_invoice_code FROM orders WHERE id = p_order_id;
  
  -- Get user name
  SELECT COALESCE(name, email, 'User') INTO v_user_name FROM profiles WHERE id = p_user_id;
  
  -- Get product names from order items (first 2 items)
  SELECT string_agg(item->>'product_name', ', ')
  INTO v_order_items
  FROM (
    SELECT jsonb_array_elements(items) as item
    FROM orders WHERE id = p_order_id
  ) sub
  LIMIT 2;
  
  -- ========== NOTIFICATION FOR USER ==========
  BEGIN
    INSERT INTO notifications (user_id, type, title, body, link, metadata)
    VALUES (
      p_user_id,
      'coin',
      '🎉 Cashback +' || p_amount || ' ZUX Coin Diterima!',
      'Kamu mendapatkan +' || p_amount || ' ZUX Coin dari transaksi #' || COALESCE(v_invoice_code, '-') 
        || ' (' || COALESCE(v_order_items, 'Pembelian') || '). Saldo coin kamu sekarang: ' || v_new_balance || ' Coin. Berlaku 90 hari.',
      '/invoice/' || COALESCE(v_invoice_code, ''),
      jsonb_build_object(
        'order_id', p_order_id, 
        'coin_earned', p_amount, 
        'new_balance', v_new_balance,
        'transaction_id', v_transaction_id,
        'invoice_code', v_invoice_code,
        'expires_at', v_expired_at
      )
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Failed to create user cashback notification: %', SQLERRM;
  END;
  
  -- ========== NOTIFICATION FOR ALL ADMINS ==========
  BEGIN
    FOR v_admin IN
      SELECT id FROM profiles WHERE role = 'admin'
    LOOP
      INSERT INTO notifications (user_id, type, title, body, link, metadata)
      VALUES (
        v_admin.id,
        'admin_coin',
        '🪙 Cashback Diberikan: +' || p_amount || ' Coin',
        'User "' || v_user_name || '" mendapatkan +' || p_amount || ' ZUX Coin dari transaksi #' 
          || COALESCE(v_invoice_code, '-') || ' (' || COALESCE(v_order_items, 'Pembelian') || ').',
        '/admin/orders',
        jsonb_build_object(
          'order_id', p_order_id,
          'user_id', p_user_id,
          'user_name', v_user_name,
          'coin_earned', p_amount,
          'invoice_code', v_invoice_code
        )
      );
    END LOOP;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Failed to create admin cashback notification: %', SQLERRM;
  END;
  
  RETURN jsonb_build_object('success', true, 'earned', p_amount, 'new_balance', v_new_balance, 'expires_at', v_expired_at);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 3. GRANT PERMISSIONS
-- ============================================================================
GRANT EXECUTE ON FUNCTION earn_coins(UUID, BIGINT, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION trigger_cashback_on_paid() TO authenticated;

-- ============================================================================
-- 4. FIX: Grant missing cashback for recent paid orders that have 0 coin_earned
-- ============================================================================
-- Run this to retroactively fix orders that were paid but didn't get cashback
DO $$
DECLARE
  v_order RECORD;
  v_result JSONB;
  v_fixed INTEGER := 0;
BEGIN
  FOR v_order IN
    SELECT o.id, o.invoice_code, o.user_id
    FROM orders o
    WHERE o.status IN ('paid', 'completed')
      AND o.user_id IS NOT NULL
      AND COALESCE(o.coin_earned, 0) = 0
      AND o.paid_at > NOW() - INTERVAL '30 days'
      AND NOT EXISTS (
        SELECT 1 FROM coin_transactions ct
        WHERE ct.reference_id = o.id AND ct.type = 'earn'
      )
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(o.items) item
        WHERE item->>'variant_id' IS NOT NULL
      )
  LOOP
    v_result := calculate_and_earn_cashback(v_order.id);
    IF (v_result->>'success')::boolean AND COALESCE((v_result->>'earned')::BIGINT, 0) > 0 THEN
      v_fixed := v_fixed + 1;
      RAISE NOTICE 'Fixed cashback for order % (%): % coins', v_order.id, v_order.invoice_code, v_result->>'earned';
    END IF;
  END LOOP;
  
  RAISE NOTICE 'Total orders fixed: %', v_fixed;
END $$;

-- ============================================================================
-- DONE
-- ============================================================================
SELECT 'Cashback notification fix applied! Trigger + notification created.' as result;
