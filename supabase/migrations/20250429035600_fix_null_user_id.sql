-- =============================================
-- FIX: Null user_id in notifications trigger
-- Created: April 29, 2026
-- 
-- Problem: Trigger insert notification dengan user_id NULL
-- Error: "null value in column 'user_id' violates not-null constraint"
-- =============================================

-- =============================================
-- FIX 1: Fix warranty trigger - cek user_id NOT NULL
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
    
    -- Extract data from items JSONB
    v_product_id := (NEW.items->0->>'product_id')::UUID;
    v_product_name := NEW.items->0->>'product_name';
    
    v_customer_name := COALESCE(NEW.customer_name, 'Customer');
    v_whatsapp := COALESCE(NEW.customer_whatsapp, '');
    
    -- Get product duration
    IF v_product_id IS NOT NULL THEN
      SELECT duration_days INTO v_duration_days 
      FROM products WHERE id = v_product_id;
    END IF;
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
    
    -- Create notification ONLY if user_id is not NULL
    IF NEW.user_id IS NOT NULL THEN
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
-- FIX 2: Fix push notification trigger - cek NULL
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
  -- Skip jika user_id NULL (guest checkout)
  IF NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;
  
  v_user_id := NEW.user_id;
  v_invoice_code := NEW.invoice_code;
  v_final_amount := NEW.final_amount;
  v_product_name := NEW.items->0->>'product_name';

  SELECT * INTO v_preferences
  FROM notification_preferences
  WHERE user_id = v_user_id;

  IF v_preferences.push_enabled AND v_preferences.order_updates THEN
    INSERT INTO notifications (user_id, type, title, body, link, metadata)
    VALUES (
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
        'invoice_code', v_invoice_code,
        'status', NEW.status,
        'amount', v_final_amount
      )
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate trigger
DROP TRIGGER IF EXISTS trg_order_push_notification ON orders;
CREATE TRIGGER trg_order_push_notification
  AFTER INSERT ON orders
  FOR EACH ROW
  EXECUTE FUNCTION notify_order_push();

-- =============================================
-- FIX 3: Fix notify_on_order_change trigger - cek NULL
-- =============================================
CREATE OR REPLACE FUNCTION notify_on_order_change()
RETURNS TRIGGER AS $$
DECLARE
  v_admin_id uuid;
  v_invoice  text;
  v_amount   text;
BEGIN
  v_invoice := coalesce(left(new.invoice_code, 16), new.id::text);
  v_amount  := 'Rp ' || to_char(coalesce(new.final_amount, 0), 'FM999,999,999');

  -- -- NEW ORDER --
  if tg_op = 'INSERT' then

    -- Notify buyer (hanya jika user_id tidak NULL)
    IF new.user_id IS NOT NULL THEN
      perform create_notification(
        new.user_id,
        'ORDER_CREATED',
        'Pesanan Dibuat',
        'Pesanan #' || v_invoice || ' berhasil dibuat sebesar ' || v_amount ||
          '. Menunggu konfirmasi pembayaran.',
        '/invoice/' || new.invoice_code,
        jsonb_build_object(
          'order_id',     new.id,
          'invoice_code', new.invoice_code,
          'amount',       new.final_amount
        )
      );
    END IF;

    -- Notify ALL admins
    for v_admin_id in select get_admin_ids() loop
      perform create_notification(
        v_admin_id,
        'ADMIN_NEW_ORDER',
        'Pesanan Baru Masuk',
        'Pesanan #' || v_invoice || ' dari ' ||
          coalesce(new.customer_name, new.customer_email, 'User') ||
          ' -- ' || v_amount,
        '/admin/orders',
        jsonb_build_object(
          'order_id',     new.id,
          'invoice_code', new.invoice_code,
          'customer',     new.customer_name,
          'amount',       new.final_amount
        )
      );
    end loop;

  -- -- STATUS CHANGE --
  elsif tg_op = 'UPDATE' then

    -- status column changed
    if old.status is distinct from new.status then
      case new.status
        when 'paid', 'processing' then
          IF new.user_id IS NOT NULL THEN
            perform create_notification(
              new.user_id,
              'ORDER_CONFIRMED',
              'Pesanan Dikonfirmasi',
              'Pesanan #' || v_invoice ||
                ' telah dikonfirmasi dan sedang diproses.',
              '/invoice/' || new.invoice_code,
              jsonb_build_object('order_id', new.id, 'invoice_code', new.invoice_code)
            );
          END IF;

        when 'completed', 'delivered' then
          IF new.user_id IS NOT NULL THEN
            perform create_notification(
              new.user_id,
              'ORDER_COMPLETED',
              'Pesanan Selesai',
              'Pesanan #' || v_invoice ||
                ' telah selesai. Terima kasih sudah berbelanja!',
              '/invoice/' || new.invoice_code,
              jsonb_build_object('order_id', new.id, 'invoice_code', new.invoice_code)
            );
          END IF;

        when 'cancelled', 'expired' then
          IF new.user_id IS NOT NULL THEN
            perform create_notification(
              new.user_id,
              'ORDER_CANCELED',
              'Pesanan Dibatalkan',
              'Pesanan #' || v_invoice || ' telah dibatalkan.',
              '/invoice/' || new.invoice_code,
              jsonb_build_object('order_id', new.id, 'invoice_code', new.invoice_code)
            );
          END IF;
        else null;
      end case;
    end if;

    -- payment_status changed to paid/success
    if old.payment_status is distinct from new.payment_status
       and new.payment_status in ('paid', 'success', 'settlement', 'capture')
    then
      IF new.user_id IS NOT NULL THEN
        perform create_notification(
          new.user_id,
          'PAYMENT_CONFIRMED',
          'Pembayaran Diterima',
          'Pembayaran untuk pesanan #' || v_invoice ||
            ' sebesar ' || v_amount || ' telah diterima.',
          '/invoice/' || new.invoice_code,
          jsonb_build_object(
            'order_id',       new.id,
            'invoice_code',   new.invoice_code,
            'payment_method', new.payment_method,
            'amount',         new.final_amount
          )
        );
      END IF;

      -- Also notify admins of payment received
      for v_admin_id in select get_admin_ids() loop
        perform create_notification(
          v_admin_id,
          'ADMIN_PAYMENT_RECEIVED',
          'Pembayaran Masuk',
          'Pesanan #' || v_invoice || ' -- ' || v_amount ||
            ' via ' || coalesce(new.payment_method, 'unknown'),
          '/admin/orders',
          jsonb_build_object(
            'order_id', new.id,
            'amount',   new.final_amount
          )
        );
      end loop;
    end if;

  end if;

  return new;
end;
$$ language plpgsql security definer;

-- Recreate trigger
DROP TRIGGER IF EXISTS trigger_order_notifications ON orders;
CREATE TRIGGER trigger_order_notifications
  AFTER INSERT OR UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION notify_on_order_change();

-- =============================================
-- DONE!
-- =============================================
SELECT 'Null user_id checks added to all triggers!' as status;
