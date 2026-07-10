-- =============================================
-- CRITICAL FIX: Fix Push Notification Triggers
-- Created: April 29, 2026
-- 
-- Problem: Trigger menggunakan 'order_code' dan 'total_amount'
--          tapi tabel 'orders' punya kolom 'invoice_code' dan 'final_amount'
-- Error: "record 'new' has no field 'order_code'"
-- =============================================

-- =============================================
-- 1. Fix Function: notify_order_push()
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
  -- items stored as: [{"product_id": "...", "product_name": "...", ...}]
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
-- 2. Fix Function: notify_payment_push()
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
-- 3. Recreate Triggers (Drop and Create)
-- =============================================

-- Recreate order push notification trigger
DROP TRIGGER IF EXISTS trg_order_push_notification ON orders;
CREATE TRIGGER trg_order_push_notification
  AFTER INSERT ON orders
  FOR EACH ROW
  EXECUTE FUNCTION notify_order_push();

-- Recreate payment push notification trigger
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
-- 4. Fix: Recreate notification preferences trigger
-- (to ensure it works correctly with user registration)
-- =============================================

-- Fix the default preferences function
CREATE OR REPLACE FUNCTION create_default_notification_preferences()
RETURNS TRIGGER AS $$
BEGIN
  -- Use INSERT with ON CONFLICT to prevent errors
  INSERT INTO notification_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Log error but don't block user creation
  RAISE WARNING 'Failed to create notification preferences for user %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate trigger on auth.users
DROP TRIGGER IF EXISTS trg_create_notification_preferences ON auth.users;
CREATE TRIGGER trg_create_notification_preferences
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION create_default_notification_preferences();

-- =============================================
-- 5. Grant necessary permissions
-- =============================================

GRANT EXECUTE ON FUNCTION notify_order_push() TO authenticated;
GRANT EXECUTE ON FUNCTION notify_order_push() TO anon;
GRANT EXECUTE ON FUNCTION notify_payment_push() TO authenticated;
GRANT EXECUTE ON FUNCTION notify_payment_push() TO anon;

-- =============================================
-- Done! Triggers now use correct column names
-- =============================================
