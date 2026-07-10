-- =============================================
-- FIX: Warranty Trigger - Metadata Field Error
-- Created: April 29, 2026
-- 
-- Problem: Trigger pakai NEW.metadata tapi tabel orders tidak punya kolom metadata
-- Error: "record 'new' has no field 'metadata'"
-- 
-- Also fix: NEW.whatsapp_number -> NEW.customer_whatsapp
-- =============================================

-- =============================================
-- FIX: Fix warranty trigger function
-- =============================================
CREATE OR REPLACE FUNCTION create_warranty_on_payment()
RETURNS TRIGGER AS $$
DECLARE
  v_product_id UUID;
  v_product_name TEXT;
  v_duration_days INTEGER;
  v_customer_name TEXT;
  v_whatsapp TEXT;
BEGIN
  -- Only create warranty when status changes to 'paid' or 'completed'
  IF (NEW.status = 'paid' OR NEW.status = 'completed') AND 
     (OLD.status IS NULL OR OLD.status NOT IN ('paid', 'completed')) THEN
    
    -- Extract data from items JSONB (first item)
    -- items format: [{"product_id": "...", "product_name": "...", ...}]
    v_product_id := (NEW.items->0->>'product_id')::UUID;
    v_product_name := NEW.items->0->>'product_name';
    
    -- Get customer data from order columns (not metadata)
    v_customer_name := COALESCE(NEW.customer_name, 'Customer');
    v_whatsapp := COALESCE(NEW.customer_whatsapp, '');
    
    -- Get product duration
    IF v_product_id IS NOT NULL THEN
      SELECT duration_days INTO v_duration_days 
      FROM products WHERE id = v_product_id;
    END IF;
    
    -- Default to 30 days if not found
    v_duration_days := COALESCE(v_duration_days, 30);
    
    -- Create warranty record
    INSERT INTO warranties (
      order_id, user_id, product_id,
      customer_name, whatsapp_number,
      purchase_date, duration_days, warranty_expiry_date,
      status
    ) VALUES (
      NEW.id, NEW.user_id, v_product_id,
      v_customer_name, v_whatsapp,
      NEW.created_at, v_duration_days, 
      NEW.created_at + INTERVAL '1 day' * v_duration_days,
      'active'
    );
    
    -- Create notification for user
    INSERT INTO notifications (user_id, type, title, body, link, metadata)
    VALUES (
      NEW.user_id,
      'WARRANTY_CREATED',
      'Garansi Aktif',
      format('Garansi untuk pesanan %s telah aktif selama %s hari', NEW.invoice_code, v_duration_days),
      '/dashboard/warranties',
      jsonb_build_object(
        'warranty_id', (SELECT id FROM warranties WHERE order_id = NEW.id),
        'order_id', NEW.id,
        'duration_days', v_duration_days
      )
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate trigger
DROP TRIGGER IF EXISTS tr_create_warranty_on_payment ON orders;
CREATE TRIGGER tr_create_warranty_on_payment
  AFTER UPDATE OF status ON orders
  FOR EACH ROW
  EXECUTE FUNCTION create_warranty_on_payment();

-- =============================================
-- ALSO FIX: Add metadata column to orders if needed for future
-- (Optional - uncomment if you want to add metadata column)
-- =============================================
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- =============================================
-- DONE!
-- =============================================
SELECT 'Warranty trigger fixed!' as status;
