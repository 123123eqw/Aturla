-- ============================================
-- ZUXOP ECOSYSTEM: COMPLETE PRODUCTION SCHEMA
-- Part 1: Affiliate System, Security & Logging
-- Run this after 003_zuxcoin_ecosystem.sql
-- ============================================

-- ============================================
-- 1. SYSTEM SETTINGS TABLE (Configurable)
-- ============================================
CREATE TABLE IF NOT EXISTS system_settings (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  value TEXT NOT NULL,
  value_type TEXT NOT NULL DEFAULT 'string' CHECK (value_type IN ('string', 'number', 'boolean', 'json')),
  description TEXT,
  category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('general', 'coin', 'affiliate', 'payment', 'security')),
  is_editable BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_system_settings_key ON system_settings(key);
CREATE INDEX IF NOT EXISTS idx_system_settings_category ON system_settings(category);

-- Insert default system settings
INSERT INTO system_settings (key, value, value_type, description, category, is_editable) VALUES
  ('coin_max_usage_percent', '20', 'number', 'Maximum coin usage percentage per transaction', 'coin', true),
  ('coin_expiry_days', '90', 'number', 'Days until earned coins expire', 'coin', true),
  ('coin_cashback_default_percent', '5', 'number', 'Default cashback percentage for products', 'coin', true),
  ('affiliate_commission_percent', '10', 'number', 'Affiliate commission percentage', 'affiliate', true),
  ('affiliate_min_payout', '50000', 'number', 'Minimum payout amount for affiliates', 'affiliate', true),
  ('affiliate_cookie_days', '30', 'number', 'Days affiliate cookie is valid', 'affiliate', true),
  ('order_expiry_minutes', '30', 'number', 'Minutes until pending order expires', 'payment', true),
  ('max_login_attempts', '5', 'number', 'Maximum failed login attempts before lockout', 'security', true),
  ('lockout_duration_minutes', '30', 'number', 'Account lockout duration after max attempts', 'security', true),
  ('enable_affiliate_system', 'true', 'boolean', 'Enable/disable affiliate system', 'affiliate', true),
  ('enable_coin_system', 'true', 'boolean', 'Enable/disable ZUX Coin system', 'coin', true),
  ('enable_wallet_system', 'true', 'boolean', 'Enable/disable ZUXPay wallet', 'payment', true),
  ('maintenance_mode', 'false', 'boolean', 'Maintenance mode flag', 'general', true)
ON CONFLICT (key) DO NOTHING;

-- Function to get setting value
CREATE OR REPLACE FUNCTION get_setting(p_key TEXT)
RETURNS TEXT AS $$
DECLARE
  v_value TEXT;
BEGIN
  SELECT value INTO v_value FROM system_settings WHERE key = p_key;
  RETURN v_value;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get setting as number
CREATE OR REPLACE FUNCTION get_setting_number(p_key TEXT)
RETURNS NUMERIC AS $$
DECLARE
  v_value TEXT;
BEGIN
  SELECT value INTO v_value FROM system_settings WHERE key = p_key;
  RETURN NULLIF(v_value, '')::NUMERIC;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get setting as boolean
CREATE OR REPLACE FUNCTION get_setting_bool(p_key TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  v_value TEXT;
BEGIN
  SELECT value INTO v_value FROM system_settings WHERE key = p_key;
  RETURN COALESCE(v_value, 'false')::BOOLEAN;
EXCEPTION WHEN OTHERS THEN
  RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 2. REFERRALS TABLE (Affiliate Tracking)
-- ============================================
CREATE TABLE IF NOT EXISTS referrals (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  referrer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  referred_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  referral_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'registered', 'converted', 'expired')),
  source_ip INET,
  user_agent TEXT,
  device_fingerprint TEXT,
  referrer_earnings NUMERIC(12,2) DEFAULT 0,
  cookie_set_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  converted_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for referrals
CREATE INDEX IF NOT EXISTS idx_referrals_referrer_id ON referrals(referrer_id);
CREATE INDEX IF NOT EXISTS idx_referrals_referred_id ON referrals(referred_id);
CREATE INDEX IF NOT EXISTS idx_referrals_code ON referrals(referral_code);
CREATE INDEX IF NOT EXISTS idx_referrals_status ON referrals(status);
CREATE INDEX IF NOT EXISTS idx_referrals_source_ip ON referrals(source_ip);
CREATE INDEX IF NOT EXISTS idx_referrals_device ON referrals(device_fingerprint);
CREATE INDEX IF NOT EXISTS idx_referrals_expires ON referrals(expires_at) WHERE status IN ('pending', 'registered');

-- ============================================
-- 3. AFFILIATE EARNINGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS affiliate_earnings (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  referrer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  referral_id UUID REFERENCES referrals(id) ON DELETE SET NULL,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  commission_rate NUMERIC(5,2) NOT NULL DEFAULT 10.00,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'paid')),
  paid_at TIMESTAMP WITH TIME ZONE,
  paid_via TEXT CHECK (paid_via IN ('wallet', 'bank_transfer', 'crypto')),
  payment_ref TEXT,
  admin_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for affiliate earnings
CREATE INDEX IF NOT EXISTS idx_affiliate_earnings_referrer ON affiliate_earnings(referrer_id);
CREATE INDEX IF NOT EXISTS idx_affiliate_earnings_order ON affiliate_earnings(order_id);
CREATE INDEX IF NOT EXISTS idx_affiliate_earnings_status ON affiliate_earnings(status);
CREATE INDEX IF NOT EXISTS idx_affiliate_earnings_created ON affiliate_earnings(created_at);
CREATE INDEX IF NOT EXISTS idx_affiliate_earnings_pending ON affiliate_earnings(referrer_id, status) WHERE status = 'pending';

-- ============================================
-- 4. USER TRACKING TABLE (Security)
-- ============================================
CREATE TABLE IF NOT EXISTS user_tracking (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('login', 'logout', 'signup', 'order_create', 'payment_success', 'payment_fail', 'coin_use', 'referral_use', 'admin_action')),
  ip_address INET,
  user_agent TEXT,
  device_fingerprint TEXT,
  country_code TEXT,
  session_id TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for user tracking
CREATE INDEX IF NOT EXISTS idx_user_tracking_user_id ON user_tracking(user_id);
CREATE INDEX IF NOT EXISTS idx_user_tracking_event ON user_tracking(event_type);
CREATE INDEX IF NOT EXISTS idx_user_tracking_ip ON user_tracking(ip_address);
CREATE INDEX IF NOT EXISTS idx_user_tracking_device ON user_tracking(device_fingerprint);
CREATE INDEX IF NOT EXISTS idx_user_tracking_session ON user_tracking(session_id);
CREATE INDEX IF NOT EXISTS idx_user_tracking_created ON user_tracking(created_at);
CREATE INDEX IF NOT EXISTS idx_user_tracking_ip_event ON user_tracking(ip_address, event_type, created_at);

-- ============================================
-- 5. ADMIN ACTION LOGS
-- ============================================
CREATE TABLE IF NOT EXISTS admin_logs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  admin_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  target_table TEXT,
  target_id UUID,
  old_values JSONB,
  new_values JSONB,
  ip_address INET,
  user_agent TEXT,
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for admin logs
CREATE INDEX IF NOT EXISTS idx_admin_logs_admin ON admin_logs(admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_logs_action ON admin_logs(action);
CREATE INDEX IF NOT EXISTS idx_admin_logs_target ON admin_logs(target_table, target_id);
CREATE INDEX IF NOT EXISTS idx_admin_logs_created ON admin_logs(created_at);

-- ============================================
-- 6. PAYMENT WEBHOOK LOGS (Extended)
-- ============================================
ALTER TABLE webhook_logs ADD COLUMN IF NOT EXISTS order_id UUID REFERENCES orders(id) ON DELETE SET NULL;
ALTER TABLE webhook_logs ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
ALTER TABLE webhook_logs ADD COLUMN IF NOT EXISTS retry_count INTEGER DEFAULT 0;
ALTER TABLE webhook_logs ADD COLUMN IF NOT EXISTS processed_by TEXT;
ALTER TABLE webhook_logs ADD COLUMN IF NOT EXISTS response_body TEXT;

CREATE INDEX IF NOT EXISTS idx_webhook_logs_order ON webhook_logs(order_id);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_idempotency ON webhook_logs(idempotency_key) WHERE idempotency_key IS NOT NULL;

-- ============================================
-- 7. COIN ADMIN ACTIONS LOG
-- ============================================
CREATE TABLE IF NOT EXISTS coin_admin_logs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  admin_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('add', 'deduct', 'adjust', 'expire', 'bonus')),
  amount BIGINT NOT NULL,
  reason TEXT NOT NULL,
  balance_before BIGINT NOT NULL,
  balance_after BIGINT NOT NULL,
  ip_address INET,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coin_admin_logs_admin ON coin_admin_logs(admin_id);
CREATE INDEX IF NOT EXISTS idx_coin_admin_logs_user ON coin_admin_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_coin_admin_logs_action ON coin_admin_logs(action);
CREATE INDEX IF NOT EXISTS idx_coin_admin_logs_created ON coin_admin_logs(created_at);

-- ============================================
-- RLS POLICIES
-- ============================================
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE affiliate_earnings ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE coin_admin_logs ENABLE ROW LEVEL SECURITY;

-- System Settings: Public can view, Admin can manage
DROP POLICY IF EXISTS "settings_public_view" ON system_settings;
CREATE POLICY "settings_public_view" ON system_settings
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "settings_admin_manage" ON system_settings;
CREATE POLICY "settings_admin_manage" ON system_settings
  FOR ALL TO authenticated USING (is_admin());

-- Referrals: Users can view own, Admin can view all
DROP POLICY IF EXISTS "referrals_user_own" ON referrals;
CREATE POLICY "referrals_user_own" ON referrals
  FOR SELECT TO authenticated
  USING (referrer_id = auth.uid() OR referred_id = auth.uid());

DROP POLICY IF EXISTS "referrals_admin_all" ON referrals;
CREATE POLICY "referrals_admin_all" ON referrals
  FOR ALL TO authenticated USING (is_admin());

-- System can manage referrals
DROP POLICY IF EXISTS "referrals_system_manage" ON referrals;
CREATE POLICY "referrals_system_manage" ON referrals
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Affiliate Earnings: Users can view own, Admin can manage
DROP POLICY IF EXISTS "affiliate_earnings_user_own" ON affiliate_earnings;
CREATE POLICY "affiliate_earnings_user_own" ON affiliate_earnings
  FOR SELECT TO authenticated
  USING (referrer_id = auth.uid());

DROP POLICY IF EXISTS "affiliate_earnings_admin_manage" ON affiliate_earnings;
CREATE POLICY "affiliate_earnings_admin_manage" ON affiliate_earnings
  FOR ALL TO authenticated USING (is_admin());

-- System can insert affiliate earnings
DROP POLICY IF EXISTS "affiliate_earnings_system_insert" ON affiliate_earnings;
CREATE POLICY "affiliate_earnings_system_insert" ON affiliate_earnings
  FOR INSERT TO authenticated WITH CHECK (true);

-- User Tracking: Users can view own, Admin can view all
DROP POLICY IF EXISTS "user_tracking_user_own" ON user_tracking;
CREATE POLICY "user_tracking_user_own" ON user_tracking
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "user_tracking_admin_all" ON user_tracking;
CREATE POLICY "user_tracking_admin_all" ON user_tracking
  FOR ALL TO authenticated USING (is_admin());

-- System can insert tracking
DROP POLICY IF EXISTS "user_tracking_system_insert" ON user_tracking;
CREATE POLICY "user_tracking_system_insert" ON user_tracking
  FOR INSERT TO authenticated WITH CHECK (true);

-- Admin Logs: Admin only
DROP POLICY IF EXISTS "admin_logs_admin_only" ON admin_logs;
CREATE POLICY "admin_logs_admin_only" ON admin_logs
  FOR ALL TO authenticated USING (is_admin());

-- Coin Admin Logs: Admin only
DROP POLICY IF EXISTS "coin_admin_logs_admin_only" ON coin_admin_logs;
CREATE POLICY "coin_admin_logs_admin_only" ON coin_admin_logs
  FOR ALL TO authenticated USING (is_admin());

-- ============================================
-- TRIGGERS
-- ============================================
DROP TRIGGER IF EXISTS update_system_settings_updated_at ON system_settings;
CREATE TRIGGER update_system_settings_updated_at
  BEFORE UPDATE ON system_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_referrals_updated_at ON referrals;
CREATE TRIGGER update_referrals_updated_at
  BEFORE UPDATE ON referrals
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_affiliate_earnings_updated_at ON affiliate_earnings;
CREATE TRIGGER update_affiliate_earnings_updated_at
  BEFORE UPDATE ON affiliate_earnings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- ENABLE REALTIME
-- ============================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'system_settings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE system_settings;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'referrals'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE referrals;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'affiliate_earnings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE affiliate_earnings;
  END IF;
END $$;

-- ============================================
-- PART 1 COMPLETE
-- ============================================
SELECT 'Part 1: Affiliate, Security & Logging tables created successfully!' as result;
