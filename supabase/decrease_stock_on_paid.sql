-- Trigger Function to automatically decrease stock on order payment
-- This function runs AFTER an order is updated.

CREATE OR REPLACE FUNCTION decrease_stock_on_order_paid()
RETURNS TRIGGER AS $$
DECLARE
  item JSONB;
  var_id UUID;
  qty INT;
BEGIN
  -- 1. Decrease Stock if order changes to 'paid' or 'completed'
  IF (NEW.status IN ('paid', 'completed') AND OLD.status NOT IN ('paid', 'completed')) THEN
    
    -- Loop through the items array inside the order JSON
    FOR item IN SELECT * FROM jsonb_array_elements(NEW.items)
    LOOP
      -- Check if item has variant_id and it is not null
      IF (item ? 'variant_id' AND item->>'variant_id' IS NOT NULL) THEN
        var_id := (item->>'variant_id')::UUID;
        qty := (item->>'quantity')::INT;
        
        -- Update the stock (prevent it from going below 0)
        UPDATE product_variants
        SET stock = GREATEST(0, stock - qty)
        WHERE id = var_id;
      END IF;
    END LOOP;

  END IF;

  -- 2. Restore Stock if a paid/completed order gets cancelled or refunded
  IF (NEW.status IN ('cancelled', 'refunded') AND OLD.status IN ('paid', 'completed')) THEN
    
    FOR item IN SELECT * FROM jsonb_array_elements(NEW.items)
    LOOP
      IF (item ? 'variant_id' AND item->>'variant_id' IS NOT NULL) THEN
        var_id := (item->>'variant_id')::UUID;
        qty := (item->>'quantity')::INT;
        
        -- Restore the stock
        UPDATE product_variants
        SET stock = stock + qty
        WHERE id = var_id;
      END IF;
    END LOOP;

  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop the trigger if it already exists
DROP TRIGGER IF EXISTS trigger_decrease_stock ON orders;

-- Create the trigger on the 'orders' table
CREATE TRIGGER trigger_decrease_stock
AFTER UPDATE ON orders
FOR EACH ROW
EXECUTE FUNCTION decrease_stock_on_order_paid();
