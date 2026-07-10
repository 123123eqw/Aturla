-- Migration: Add Cart Recovery System
-- Created: 2026-01-15

-- 1. Create carts table with abandoned cart tracking
CREATE TABLE IF NOT EXISTS carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  items JSONB NOT NULL DEFAULT '[]',
  total_amount INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'converted', 'abandoned')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reminder_sent_at TIMESTAMPTZ,
  reminder_count INTEGER NOT NULL DEFAULT 0,
  discount_code VARCHAR(50),
  converted_at TIMESTAMPTZ
);

-- 2. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_carts_user_id ON carts(user_id);
CREATE INDEX IF NOT EXISTS idx_carts_status ON carts(status);
CREATE INDEX IF NOT EXISTS idx_carts_updated_at ON carts(updated_at);
CREATE INDEX IF NOT EXISTS idx_carts_reminder_sent ON carts(reminder_sent_at) WHERE reminder_sent_at IS NOT NULL;

-- 3. Enable RLS
ALTER TABLE carts ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies
-- Users can only see their own carts
CREATE POLICY "Users can view own carts" ON carts
  FOR SELECT USING (auth.uid() = user_id);

-- Users can insert their own carts
CREATE POLICY "Users can insert own carts" ON carts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Users can update their own carts
CREATE POLICY "Users can update own carts" ON carts
  FOR UPDATE USING (auth.uid() = user_id);

-- Users can delete their own carts
CREATE POLICY "Users can delete own carts" ON carts
  FOR DELETE USING (auth.uid() = user_id);

-- 5. Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_cart_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 6. Trigger to auto-update updated_at
DROP TRIGGER IF EXISTS update_cart_timestamp ON carts;
CREATE TRIGGER update_cart_timestamp
  BEFORE UPDATE ON carts
  FOR EACH ROW
  EXECUTE FUNCTION update_cart_updated_at();

-- 7. Function to mark cart as converted on order creation
CREATE OR REPLACE FUNCTION mark_cart_converted()
RETURNS TRIGGER AS $$
BEGIN
  -- Mark any active carts for this user as converted
  UPDATE carts
  SET 
    status = 'converted',
    converted_at = now()
  WHERE user_id = NEW.user_id
    AND status = 'active';
    
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 8. Trigger to auto-mark carts as converted when order is created
-- (Run this after orders table exists)
-- DROP TRIGGER IF EXISTS mark_cart_on_order ON orders;
-- CREATE TRIGGER mark_cart_on_order
--   AFTER INSERT ON orders
--   FOR EACH ROW
--   EXECUTE FUNCTION mark_cart_converted();

-- 9. Add columns to profiles for cart recovery
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS whatsapp VARCHAR(20),
ADD COLUMN IF NOT EXISTS email_notifications BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS whatsapp_notifications BOOLEAN DEFAULT true;

-- 10. Create view for abandoned cart analytics
CREATE OR REPLACE VIEW abandoned_cart_stats AS
SELECT
  COUNT(*) as total_abandoned,
  COUNT(*) FILTER (WHERE reminder_count = 0) as never_reminded,
  COUNT(*) FILTER (WHERE reminder_count > 0 AND status = 'active') as reminded_not_converted,
  COUNT(*) FILTER (WHERE status = 'converted') as recovered,
  AVG(total_amount) as avg_abandoned_value,
  SUM(total_amount) as total_abandoned_value
FROM carts
WHERE status IN ('active', 'abandoned')
  AND updated_at < now() - interval '30 minutes';

-- 11. Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON carts TO authenticated;
GRANT SELECT ON abandoned_cart_stats TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE carts_id_seq TO authenticated;

COMMENT ON TABLE carts IS 'Shopping carts with abandoned cart recovery tracking';
COMMENT ON COLUMN carts.reminder_count IS 'Number of reminders sent (max 3)';
COMMENT ON COLUMN carts.reminder_sent_at IS 'Last time a reminder was sent';
