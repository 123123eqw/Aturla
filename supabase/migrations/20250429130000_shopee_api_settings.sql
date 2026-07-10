-- =============================================
-- SHOPEE API SETTINGS & CONFIGURATION
-- =============================================

-- Tambahkan settings untuk Shopee API
INSERT INTO app_settings (key, value, description, created_at) VALUES
('shopee_partner_id', '', 'Shopee Open Platform Partner ID', NOW()),
('shopee_app_key', '', 'Shopee Open Platform App Key / API Key', NOW()),
('shopee_redirect_url', 'https://zuxop.com', 'Redirect URL untuk Shopee Affiliate', NOW()),
('shopee_commission_default', '2', 'Komisi default untuk produk Shopee (dalam %)', NOW()),
('shopee_enabled', 'false', 'Aktif/nonaktif fitur Shopee Affiliate', NOW())
ON CONFLICT (key) DO NOTHING;

-- Buat table untuk menyimpan API credentials dengan aman (optional, bisa pakai app_settings juga)
CREATE TABLE IF NOT EXISTS shopee_api_credentials (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  partner_id TEXT NOT NULL,
  app_key TEXT NOT NULL,
  secret_key TEXT, -- untuk signature jika diperlukan
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE shopee_api_credentials ENABLE ROW LEVEL SECURITY;

-- Hanya admin yang bisa lihat/edit
CREATE POLICY "Only admin can view credentials"
  ON shopee_api_credentials FOR SELECT
  USING (auth.jwt() ->> 'role' = 'admin');

CREATE POLICY "Only admin can manage credentials"
  ON shopee_api_credentials FOR ALL
  USING (auth.jwt() ->> 'role' = 'admin')
  WITH CHECK (auth.jwt() ->> 'role' = 'admin');

-- Function untuk update timestamp
CREATE OR REPLACE FUNCTION update_shopee_credentials_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger
DROP TRIGGER IF EXISTS update_shopee_credentials_timestamp ON shopee_api_credentials;
CREATE TRIGGER update_shopee_credentials_timestamp
  BEFORE UPDATE ON shopee_api_credentials
  FOR EACH ROW
  EXECUTE FUNCTION update_shopee_credentials_timestamp();
