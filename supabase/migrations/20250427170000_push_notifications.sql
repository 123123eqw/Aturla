-- =============================================
-- Push Notifications System - April 27, 2026
-- =============================================

-- Table: Push Subscriptions
-- Menyimpan subscription data untuk Web Push
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  platform TEXT CHECK (platform IN ('android', 'ios', 'windows', 'macos', 'linux', 'unknown')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for push_subscriptions
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id 
  ON push_subscriptions(user_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_platform 
  ON push_subscriptions(platform);

-- Enable RLS
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for push_subscriptions
CREATE POLICY "Users can view own push subscriptions"
  ON push_subscriptions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own push subscriptions"
  ON push_subscriptions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own push subscriptions"
  ON push_subscriptions FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own push subscriptions"
  ON push_subscriptions FOR DELETE
  USING (auth.uid() = user_id);

-- Allow service role to manage all subscriptions
CREATE POLICY "Service role can manage all push subscriptions"
  ON push_subscriptions FOR ALL
  USING (true)
  WITH CHECK (true);

-- Function: Update updated_at timestamp
CREATE OR REPLACE FUNCTION update_push_subscription_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger: Auto-update timestamp
DROP TRIGGER IF EXISTS trg_push_subscriptions_updated_at ON push_subscriptions;
CREATE TRIGGER trg_push_subscriptions_updated_at
  BEFORE UPDATE ON push_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION update_push_subscription_timestamp();

-- =============================================
-- Notification Preferences Table
-- =============================================

CREATE TABLE IF NOT EXISTS notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  
  -- Channel preferences
  push_enabled BOOLEAN DEFAULT false,
  email_enabled BOOLEAN DEFAULT true,
  in_app_enabled BOOLEAN DEFAULT true,
  
  -- Event-specific preferences
  order_updates BOOLEAN DEFAULT true,
  payment_status BOOLEAN DEFAULT true,
  promotions BOOLEAN DEFAULT false,
  security_alerts BOOLEAN DEFAULT true,
  account_activity BOOLEAN DEFAULT true,
  
  -- Quiet hours (optional)
  quiet_hours_start TIME,
  quiet_hours_end TIME,
  quiet_hours_enabled BOOLEAN DEFAULT false,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view own notification preferences"
  ON notification_preferences FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own notification preferences"
  ON notification_preferences FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own notification preferences"
  ON notification_preferences FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Trigger: Auto-update timestamp
DROP TRIGGER IF EXISTS trg_notification_preferences_updated_at ON notification_preferences;
CREATE TRIGGER trg_notification_preferences_updated_at
  BEFORE UPDATE ON notification_preferences
  FOR EACH ROW
  EXECUTE FUNCTION update_push_subscription_timestamp();

-- Function: Create default preferences for new users
CREATE OR REPLACE FUNCTION create_default_notification_preferences()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO notification_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger: Create preferences on user signup
DROP TRIGGER IF EXISTS trg_create_notification_preferences ON auth.users;
CREATE TRIGGER trg_create_notification_preferences
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION create_default_notification_preferences();

-- =============================================
-- Enhanced Notifications Table
-- =============================================

-- Add push_sent column to existing notifications table
ALTER TABLE notifications 
ADD COLUMN IF NOT EXISTS push_sent BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS push_sent_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS email_sent BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS email_sent_at TIMESTAMPTZ;

-- Index for push status
CREATE INDEX IF NOT EXISTS idx_notifications_push_sent 
  ON notifications(push_sent) 
  WHERE push_sent = false;

-- =============================================
-- Function: Send Push Notification on New Order
-- =============================================

CREATE OR REPLACE FUNCTION notify_order_push()
RETURNS TRIGGER AS $$
DECLARE
  v_user_id UUID;
  v_order_code TEXT;
  v_product_name TEXT;
  v_total_amount DECIMAL;
  v_preferences RECORD;
BEGIN
  -- Get order details
  v_user_id := NEW.user_id;
  v_order_code := NEW.order_code;
  v_total_amount := NEW.total_amount;
  
  -- Get product name (from first order item)
  SELECT p.name INTO v_product_name
  FROM order_items oi
  JOIN products p ON oi.product_id = p.id
  WHERE oi.order_id = NEW.id
  LIMIT 1;

  -- Get user notification preferences
  SELECT * INTO v_preferences
  FROM notification_preferences
  WHERE user_id = v_user_id;

  -- Only send if push is enabled and order_updates is true
  IF v_preferences.push_enabled AND v_preferences.order_updates THEN
    -- Create notification record (trigger edge function via realtime or webhook)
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
        v_order_code, 
        COALESCE(v_product_name, 'produk'),
        to_char(v_total_amount, 'FM999,999,999')
      ),
      '/dashboard/orders',
      jsonb_build_object(
        'order_id', NEW.id,
        'order_code', v_order_code,
        'status', NEW.status,
        'amount', v_total_amount
      )
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger: Notify on order creation
DROP TRIGGER IF EXISTS trg_order_push_notification ON orders;
CREATE TRIGGER trg_order_push_notification
  AFTER INSERT ON orders
  FOR EACH ROW
  EXECUTE FUNCTION notify_order_push();

-- =============================================
-- Function: Send Push on Payment Status Update
-- =============================================

CREATE OR REPLACE FUNCTION notify_payment_push()
RETURNS TRIGGER AS $$
DECLARE
  v_user_id UUID;
  v_order_code TEXT;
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
  SELECT o.user_id, o.order_code 
  INTO v_user_id, v_order_code
  FROM orders o
  WHERE o.id = NEW.order_id;

  -- Get user preferences
  SELECT * INTO v_preferences
  FROM notification_preferences
  WHERE user_id = v_user_id;

  -- Build notification based on status
  IF NEW.status = 'paid' THEN
    v_title := 'Pembayaran Berhasil! ✅';
    v_body := format('Pembayaran untuk pesanan %s telah diterima. Pesanan sedang diproses.', v_order_code);
    v_link := '/dashboard/orders';
  ELSIF NEW.status IN ('payment_failed', 'expired') THEN
    v_title := 'Pembayaran Gagal/Expired ⚠️';
    v_body := format('Pembayaran untuk pesanan %s gagal atau expired. Silakan coba lagi.', v_order_code);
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
        'order_code', v_order_code,
        'status', NEW.status,
        'amount', NEW.amount
      )
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger: Notify on payment update (if payments table exists)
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
-- Comments
-- =============================================

COMMENT ON TABLE push_subscriptions IS 'Stores Web Push API subscription data for each user device';
COMMENT ON TABLE notification_preferences IS 'User preferences for notification channels and events';
COMMENT ON COLUMN push_subscriptions.endpoint IS 'The push service endpoint URL (unique per subscription)';
COMMENT ON COLUMN push_subscriptions.p256dh IS 'The P-256 ECDH public key for message encryption';
COMMENT ON COLUMN push_subscriptions.auth IS 'The authentication secret for message encryption';
