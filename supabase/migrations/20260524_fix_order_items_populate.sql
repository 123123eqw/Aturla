-- ============================================================================
-- MIGRATION: Auto-populate order_items from orders.items JSONB
-- Date: 2026-05-24
-- Problem: order_items table is never filled during checkout.
--          Data lives in orders.items (JSONB). COGS always = 0.
-- Fix:
--   1. Trigger: after INSERT on orders → populate order_items from JSONB
--              + snapshot cost_price from product_variants
--   2. Backfill: populate order_items for all existing paid orders
-- ============================================================================

-- ============================================================================
-- 1. TRIGGER FUNCTION
-- ============================================================================
CREATE OR REPLACE FUNCTION populate_order_items_from_jsonb()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  item      JSONB;
  v_variant RECORD;
BEGIN
  -- Only process if items array is not empty
  IF NEW.items IS NULL OR jsonb_array_length(NEW.items) = 0 THEN
    RETURN NEW;
  END IF;

  FOR item IN SELECT * FROM jsonb_array_elements(NEW.items)
  LOOP
    -- Lookup cost_price from product_variants (snapshot at order time)
    SELECT cost_price INTO v_variant
    FROM product_variants
    WHERE id = (item->>'variant_id')::UUID;

    INSERT INTO order_items (
      order_id,
      product_id,
      product_name,
      product_price,
      cost_price,
      quantity
    ) VALUES (
      NEW.id,
      NULLIF(item->>'product_id', '')::UUID,
      COALESCE(item->>'product_name', item->>'name', 'Unknown'),
      COALESCE((item->>'price')::NUMERIC, (item->>'product_price')::NUMERIC, 0),
      COALESCE(v_variant.cost_price, 0),
      COALESCE((item->>'quantity')::INTEGER, 1)
    )
    ON CONFLICT DO NOTHING;
  END LOOP;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Never block checkout due to order_items failure
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_populate_order_items ON orders;
CREATE TRIGGER trg_populate_order_items
  AFTER INSERT ON orders
  FOR EACH ROW
  EXECUTE FUNCTION populate_order_items_from_jsonb();

-- ============================================================================
-- 2. BACKFILL: populate order_items for existing paid orders that have none
-- ============================================================================
DO $$
DECLARE
  rec       RECORD;
  item      JSONB;
  v_variant RECORD;
BEGIN
  FOR rec IN
    SELECT o.id, o.items
    FROM orders o
    WHERE o.status IN ('paid', 'completed')
      AND o.items IS NOT NULL
      AND jsonb_array_length(o.items) > 0
      AND NOT EXISTS (
        SELECT 1 FROM order_items oi WHERE oi.order_id = o.id
      )
  LOOP
    FOR item IN SELECT * FROM jsonb_array_elements(rec.items)
    LOOP
      SELECT cost_price INTO v_variant
      FROM product_variants
      WHERE id = NULLIF(item->>'variant_id', '')::UUID;

      INSERT INTO order_items (
        order_id, product_id, product_name,
        product_price, cost_price, quantity
      ) VALUES (
        rec.id,
        NULLIF(item->>'product_id', '')::UUID,
        COALESCE(item->>'product_name', item->>'name', 'Unknown'),
        COALESCE((item->>'price')::NUMERIC, (item->>'product_price')::NUMERIC, 0),
        COALESCE(v_variant.cost_price, 0),
        COALESCE((item->>'quantity')::INTEGER, 1)
      )
      ON CONFLICT DO NOTHING;
    END LOOP;
  END LOOP;
END;
$$;

SELECT 'order_items trigger + backfill complete' AS result;
