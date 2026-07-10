-- ============================================
-- FIX: Server-side price & stock validation at checkout
-- Problem: Users can buy at old cached prices because:
--   1. checkout_with_coins trusts client-submitted prices
--   2. No stock validation before order creation
-- Solution: Validate every item's price & stock against DB before creating order
-- ============================================

-- Drop and recreate checkout_with_coins with price/stock validation
CREATE OR REPLACE FUNCTION checkout_with_coins(
  p_user_id UUID,
  p_invoice_code TEXT,
  p_customer_name TEXT,
  p_customer_email TEXT,
  p_customer_whatsapp TEXT,
  p_total_amount NUMERIC,
  p_discount_amount NUMERIC DEFAULT 0,
  p_coin_used BIGINT DEFAULT 0,
  p_payment_method TEXT DEFAULT 'bank_transfer',
  p_payment_gateway TEXT DEFAULT 'manual',
  p_voucher_code TEXT DEFAULT NULL,
  p_items JSONB DEFAULT '[]',
  p_notes TEXT DEFAULT NULL,
  p_expires_minutes INTEGER DEFAULT 30
)
RETURNS JSONB AS $$
DECLARE
  v_final_amount NUMERIC;
  v_order_id UUID;
  v_expires_at TIMESTAMP WITH TIME ZONE;
  v_coin_result JSONB;
  v_max_coin BIGINT;
  v_item JSONB;
  v_variant RECORD;
  v_validated_total NUMERIC := 0;
  v_item_price NUMERIC;
  v_item_quantity INTEGER;
  v_variant_id TEXT;
  v_corrected_items JSONB := '[]'::JSONB;
BEGIN
  -- ═══════════════════════════════════════════════════════════
  -- STEP 1: Validate each item's price and stock against DB
  -- This prevents stale-cache exploits where user submits old prices
  -- ═══════════════════════════════════════════════════════════
  
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_variant_id := v_item->>'variant_id';
    v_item_price := (v_item->>'price')::NUMERIC;
    v_item_quantity := COALESCE((v_item->>'quantity')::INTEGER, 1);
    
    -- If item has a variant_id, validate against product_variants table
    IF v_variant_id IS NOT NULL AND v_variant_id != '' THEN
      -- Lock the variant row to prevent race conditions
      SELECT id, price, stock, is_active
      INTO v_variant
      FROM product_variants
      WHERE id = v_variant_id::UUID
      FOR UPDATE;
      
      -- Variant must exist and be active
      IF NOT FOUND OR NOT v_variant.is_active THEN
        RETURN jsonb_build_object(
          'success', false, 
          'error', 'Varian "' || COALESCE(v_item->>'variant_name', 'unknown') || '" tidak tersedia lagi. Silakan refresh halaman.',
          'error_code', 'VARIANT_UNAVAILABLE',
          'variant_id', v_variant_id
        );
      END IF;
      
      -- Check stock availability
      IF v_variant.stock IS NOT NULL AND v_variant.stock >= 0 AND v_variant.stock < v_item_quantity THEN
        RETURN jsonb_build_object(
          'success', false, 
          'error', 'Stok "' || COALESCE(v_item->>'variant_name', 'unknown') || '" tidak cukup. Tersisa: ' || v_variant.stock || ' item.',
          'error_code', 'INSUFFICIENT_STOCK',
          'variant_id', v_variant_id,
          'available_stock', v_variant.stock
        );
      END IF;
      
      -- CRITICAL: Use the CURRENT database price, not the client-submitted price
      -- If client price doesn't match, reject with clear error
      IF v_item_price != v_variant.price THEN
        RETURN jsonb_build_object(
          'success', false, 
          'error', 'Harga "' || COALESCE(v_item->>'variant_name', 'unknown') || '" telah berubah dari ' || v_item_price || ' menjadi ' || v_variant.price || '. Silakan refresh halaman.',
          'error_code', 'PRICE_CHANGED',
          'variant_id', v_variant_id,
          'old_price', v_item_price,
          'new_price', v_variant.price
        );
      END IF;
      
      -- Accumulate validated total using DB price
      v_validated_total := v_validated_total + (v_variant.price * v_item_quantity);
      
      -- Decrement stock (for variants with stock tracking, stock >= 0 means tracked)
      IF v_variant.stock IS NOT NULL AND v_variant.stock >= 0 THEN
        UPDATE product_variants 
        SET stock = stock - v_item_quantity
        WHERE id = v_variant_id::UUID;
      END IF;
      
    ELSE
      -- No variant_id (legacy items or custom products) — trust the price
      v_validated_total := v_validated_total + (v_item_price * v_item_quantity);
    END IF;
    
    -- Build corrected items array with DB-verified prices
    v_corrected_items := v_corrected_items || jsonb_build_array(v_item);
  END LOOP;
  
  -- ═══════════════════════════════════════════════════════════
  -- STEP 2: Verify total matches (allow small rounding tolerance)
  -- ═══════════════════════════════════════════════════════════
  IF ABS(v_validated_total - p_total_amount) > 1 THEN
    RETURN jsonb_build_object(
      'success', false, 
      'error', 'Total harga tidak sesuai. Harga beberapa produk mungkin telah berubah. Silakan refresh halaman.',
      'error_code', 'TOTAL_MISMATCH',
      'submitted_total', p_total_amount,
      'actual_total', v_validated_total
    );
  END IF;
  
  -- Use validated total (from DB) instead of client-submitted total
  p_total_amount := v_validated_total;
  
  -- ═══════════════════════════════════════════════════════════
  -- STEP 3: Calculate final amount and validate coins
  -- ═══════════════════════════════════════════════════════════
  v_final_amount := p_total_amount - p_discount_amount - p_coin_used;
  
  IF v_final_amount < 0 THEN
    v_final_amount := 0;
  END IF;
  
  -- Validate coin usage
  IF p_coin_used > 0 THEN
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('success', false, 'error', 'Must be logged in to use coins');
    END IF;
    
    -- Max 20% of total after discount
    v_max_coin := FLOOR((p_total_amount - p_discount_amount) * 0.20);
    
    IF p_coin_used > v_max_coin THEN
      RETURN jsonb_build_object('success', false, 'error', 'Coin usage exceeds 20% limit. Max: ' || v_max_coin);
    END IF;
  END IF;
  
  -- ═══════════════════════════════════════════════════════════
  -- STEP 4: Create order with validated data
  -- ═══════════════════════════════════════════════════════════
  v_expires_at := NOW() + (p_expires_minutes || ' minutes')::INTERVAL;
  
  INSERT INTO orders (
    invoice_code, user_id, customer_name, customer_email, customer_whatsapp,
    total_amount, discount_amount, final_amount, coin_used,
    status, payment_method, payment_gateway, payment_status,
    voucher_code, items, notes, expires_at
  ) VALUES (
    p_invoice_code, p_user_id, p_customer_name, p_customer_email, p_customer_whatsapp,
    p_total_amount, p_discount_amount, v_final_amount, p_coin_used,
    'pending', p_payment_method, p_payment_gateway, 'pending',
    p_voucher_code, v_corrected_items, p_notes, v_expires_at
  )
  RETURNING id INTO v_order_id;
  
  -- Reserve coins if used
  IF p_coin_used > 0 AND p_user_id IS NOT NULL THEN
    v_coin_result := reserve_coins(p_user_id, p_coin_used, v_order_id);
    
    IF NOT (v_coin_result->>'success')::boolean THEN
      -- Rollback: delete the order and restore stock
      DELETE FROM orders WHERE id = v_order_id;
      
      -- Restore stock for all variants
      FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
      LOOP
        v_variant_id := v_item->>'variant_id';
        v_item_quantity := COALESCE((v_item->>'quantity')::INTEGER, 1);
        IF v_variant_id IS NOT NULL AND v_variant_id != '' THEN
          UPDATE product_variants 
          SET stock = stock + v_item_quantity
          WHERE id = v_variant_id::UUID
            AND stock IS NOT NULL AND stock >= 0;
        END IF;
      END LOOP;
      
      RETURN jsonb_build_object('success', false, 'error', 'Failed to reserve coins: ' || (v_coin_result->>'error'));
    END IF;
  END IF;
  
  RETURN jsonb_build_object(
    'success', true,
    'order_id', v_order_id,
    'invoice_code', p_invoice_code,
    'final_amount', v_final_amount,
    'coin_used', p_coin_used,
    'expires_at', v_expires_at
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- Also create a lightweight price validation RPC
-- for client-side pre-checkout validation (fast feedback)
-- ============================================
CREATE OR REPLACE FUNCTION validate_cart_prices(
  p_items JSONB DEFAULT '[]'
)
RETURNS JSONB AS $$
DECLARE
  v_item JSONB;
  v_variant RECORD;
  v_variant_id TEXT;
  v_item_price NUMERIC;
  v_item_quantity INTEGER;
  v_changes JSONB := '[]'::JSONB;
  v_has_changes BOOLEAN := false;
BEGIN
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_variant_id := v_item->>'variant_id';
    v_item_price := (v_item->>'price')::NUMERIC;
    v_item_quantity := COALESCE((v_item->>'quantity')::INTEGER, 1);
    
    IF v_variant_id IS NOT NULL AND v_variant_id != '' THEN
      SELECT id, name, price, stock, is_active
      INTO v_variant
      FROM product_variants
      WHERE id = v_variant_id::UUID;
      
      IF NOT FOUND OR NOT v_variant.is_active THEN
        v_has_changes := true;
        v_changes := v_changes || jsonb_build_array(jsonb_build_object(
          'variant_id', v_variant_id,
          'variant_name', COALESCE(v_item->>'variant_name', 'unknown'),
          'issue', 'unavailable',
          'message', 'Varian tidak tersedia lagi'
        ));
        CONTINUE;
      END IF;
      
      -- Check price change
      IF v_item_price != v_variant.price THEN
        v_has_changes := true;
        v_changes := v_changes || jsonb_build_array(jsonb_build_object(
          'variant_id', v_variant_id,
          'variant_name', v_variant.name,
          'issue', 'price_changed',
          'old_price', v_item_price,
          'new_price', v_variant.price,
          'message', 'Harga berubah dari ' || v_item_price || ' menjadi ' || v_variant.price
        ));
      END IF;
      
      -- Check stock
      IF v_variant.stock IS NOT NULL AND v_variant.stock >= 0 AND v_variant.stock < v_item_quantity THEN
        v_has_changes := true;
        v_changes := v_changes || jsonb_build_array(jsonb_build_object(
          'variant_id', v_variant_id,
          'variant_name', v_variant.name,
          'issue', 'insufficient_stock',
          'requested', v_item_quantity,
          'available', v_variant.stock,
          'message', 'Stok tersisa ' || v_variant.stock || ' item'
        ));
      END IF;
    END IF;
  END LOOP;
  
  RETURN jsonb_build_object(
    'valid', NOT v_has_changes,
    'changes', v_changes
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- Restore stock when order expires or is cancelled
-- (complement to the stock decrement in checkout)
-- ============================================
CREATE OR REPLACE FUNCTION restore_order_stock(p_order_id UUID)
RETURNS VOID AS $$
DECLARE
  v_item JSONB;
  v_items JSONB;
  v_variant_id TEXT;
  v_quantity INTEGER;
BEGIN
  SELECT items INTO v_items FROM orders WHERE id = p_order_id;
  
  IF v_items IS NULL THEN RETURN; END IF;
  
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_items)
  LOOP
    v_variant_id := v_item->>'variant_id';
    v_quantity := COALESCE((v_item->>'quantity')::INTEGER, 1);
    
    IF v_variant_id IS NOT NULL AND v_variant_id != '' THEN
      UPDATE product_variants 
      SET stock = stock + v_quantity
      WHERE id = v_variant_id::UUID
        AND stock IS NOT NULL AND stock >= 0;
    END IF;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to restore stock when order status changes to expired/cancelled/failed
CREATE OR REPLACE FUNCTION trigger_restore_stock_on_cancel()
RETURNS TRIGGER AS $$
BEGIN
  -- Only restore stock when transitioning FROM pending TO expired/cancelled/failed
  IF OLD.status = 'pending' AND NEW.status IN ('expired', 'cancelled', 'failed') THEN
    PERFORM restore_order_stock(NEW.id);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop existing trigger if any, then create
DROP TRIGGER IF EXISTS trg_restore_stock_on_cancel ON orders;
CREATE TRIGGER trg_restore_stock_on_cancel
  AFTER UPDATE OF status ON orders
  FOR EACH ROW
  EXECUTE FUNCTION trigger_restore_stock_on_cancel();

-- ============================================
-- Ensure product_variants has realtime enabled
-- (needed for client-side realtime price/stock sync)
-- ============================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND schemaname = 'public'
    AND tablename = 'product_variants'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.product_variants;
    RAISE NOTICE 'Added product_variants to supabase_realtime publication';
  END IF;
END $$;
