-- =============================================
-- COMPLETE FIX: All Trigger Issues
-- Created: April 29, 2026
-- 
-- Problem 1: Trigger pakai 'order_code' dan 'total_amount'
--            tapi tabel pakai 'invoice_code' dan 'final_amount'
-- Problem 2: Trigger query tabel 'order_items' yang TIDAK ADA
--            Tabel orders pakai JSONB 'items' array
-- Error: "record 'new' has no field 'order_code'" 
--        "relation 'order_items' does not exist"
-- =============================================

-- =============================================
-- FIX 1: notify_order_push() - Fix column names + JSONB items
-- =============================================
CREATE OR REPLACE FUNCTION notify_order_push()
RETURNS TRIGGER AS $$
DECLARE
  v_user_id UUID;
  v_invoice_code TEXT;
  v_product_name TEXT;
  v_final_amount DECIMAL;
  v_preferences RECORD;
BEGIN
  -- Get order details
  v_user_id := NEW.user_id;
  v_invoice_code := NEW.invoice_code;  -- FIXED: was NEW.order_code
  v_final_amount := NEW.final_amount;  -- FIXED: was NEW.total_amount
  
  -- Get product name from JSONB items array (first item)
  -- items format: [{"product_id": "...", "product_name": "...", ...}]
  v_product_name := NEW.items->0->>'product_name';

  -- Get user notification preferences
  SELECT * INTO v_preferences
  FROM notification_preferences
  WHERE user_id = v_user_id;

  -- Only send if push is enabled and order_updates is true
  IF v_preferences.push_enabled AND v_preferences.order_updates THEN
    -- Create notification record
    INSERT INTO notifications (
      user_id,
      type,
      title,
      body,
      link,
      metadata
    ) VALUES (
      v_user_id,
      'order',
      'Pesanan Berhasil Dibuat! 🎉',
      format('Pesanan %s untuk %s senilai Rp %s sedang diproses.', 
        v_invoice_code, 
        COALESCE(v_product_name, 'produk'),
        to_char(v_final_amount, 'FM999,999,999')
      ),
      '/dashboard/orders',
      jsonb_build_object(
        'order_id', NEW.id,
        'invoice_code', v_invoice_code,  -- FIXED: was 'order_code'
        'status', NEW.status,
        'amount', v_final_amount
      )
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- FIX 2: notify_payment_push() - Fix column name
-- =============================================
CREATE OR REPLACE FUNCTION notify_payment_push()
RETURNS TRIGGER AS $$
DECLARE
  v_user_id UUID;
  v_invoice_code TEXT;
  v_preferences RECORD;
  v_title TEXT;
  v_body TEXT;
  v_link TEXT;
BEGIN
  -- Only trigger on status change to paid or failed
  IF NEW.status NOT IN ('paid', 'payment_failed', 'expired') OR 
     OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  -- Get order details
  SELECT o.user_id, o.invoice_code  -- FIXED: was o.order_code
  INTO v_user_id, v_invoice_code
  FROM orders o
  WHERE o.id = NEW.order_id;

  -- Get user preferences
  SELECT * INTO v_preferences
  FROM notification_preferences
  WHERE user_id = v_user_id;

  -- Build notification based on status
  IF NEW.status = 'paid' THEN
    v_title := 'Pembayaran Berhasil! ✅';
    v_body := format('Pembayaran untuk pesanan %s telah diterima. Pesanan sedang diproses.', v_invoice_code);
    v_link := '/dashboard/orders';
  ELSIF NEW.status IN ('payment_failed', 'expired') THEN
    v_title := 'Pembayaran Gagal/Expired ⚠️';
    v_body := format('Pembayaran untuk pesanan %s gagal atau expired. Silakan coba lagi.', v_invoice_code);
    v_link := '/cart';
  END IF;

  -- Send if push enabled and payment_status is true
  IF v_preferences.push_enabled AND v_preferences.payment_status THEN
    INSERT INTO notifications (
      user_id,
      type,
      title,
      body,
      link,
      metadata
    ) VALUES (
      v_user_id,
      'payment',
      v_title,
      v_body,
      v_link,
      jsonb_build_object(
        'payment_id', NEW.id,
        'order_id', NEW.order_id,
        'invoice_code', v_invoice_code,  -- FIXED: was 'order_code'
        'status', NEW.status,
        'amount', NEW.amount
      )
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- FIX 3: Recreate Triggers
-- =============================================
DROP TRIGGER IF EXISTS trg_order_push_notification ON orders;
CREATE TRIGGER trg_order_push_notification
  AFTER INSERT ON orders
  FOR EACH ROW
  EXECUTE FUNCTION notify_order_push();

-- Payment trigger only if payments table exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'payments') THEN
    DROP TRIGGER IF EXISTS trg_payment_push_notification ON payments;
    CREATE TRIGGER trg_payment_push_notification
      AFTER UPDATE ON payments
      FOR EACH ROW
      EXECUTE FUNCTION notify_payment_push();
  END IF;
END $$;

-- =============================================
-- FIX 4: User Registration Trigger (with error handling)
-- =============================================
CREATE OR REPLACE FUNCTION create_default_notification_preferences()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO notification_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Failed to create notification preferences for user %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_create_notification_preferences ON auth.users;
CREATE TRIGGER trg_create_notification_preferences
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION create_default_notification_preferences();

-- =============================================
-- FIX 5: Grant Permissions
-- =============================================
GRANT EXECUTE ON FUNCTION notify_order_push() TO authenticated;
GRANT EXECUTE ON FUNCTION notify_order_push() TO anon;
GRANT EXECUTE ON FUNCTION notify_payment_push() TO authenticated;
GRANT EXECUTE ON FUNCTION notify_payment_push() TO anon;

-- =============================================
-- DONE! Test dengan membuat order baru
-- =============================================
SELECT 'All triggers fixed successfully!' as status;
