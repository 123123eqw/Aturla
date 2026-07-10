-- =============================================
-- SHOPEE AFFILIATE SYSTEM
-- =============================================

-- Table untuk produk affiliate Shopee
CREATE TABLE IF NOT EXISTS shopee_affiliate_products (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  shopee_item_id BIGINT,
  product_name TEXT NOT NULL,
  product_url TEXT NOT NULL,
  affiliate_link TEXT,
  image_url TEXT,
  price DECIMAL(12,2) NOT NULL,
  original_price DECIMAL(12,2),
  discount_percent INT,
  shop_name TEXT,
  shop_location TEXT,
  rating DECIMAL(2,1),
  sales_count INT DEFAULT 0,
  category TEXT,
  category_id BIGINT,
  commission_rate DECIMAL(5,2) DEFAULT 2.00, -- default 2%
  commission_amount DECIMAL(12,2),
  is_flash_sale BOOLEAN DEFAULT false,
  flash_sale_price DECIMAL(12,2),
  flash_sale_time_end TIMESTAMP,
  is_active BOOLEAN DEFAULT true,
  is_featured BOOLEAN DEFAULT false,
  sort_order INT DEFAULT 0,
  clicks_count INT DEFAULT 0,
  conversions_count INT DEFAULT 0,
  revenue_generated DECIMAL(12,2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  synced_at TIMESTAMP -- last sync from Shopee API
);

-- Index untuk performance
CREATE INDEX IF NOT EXISTS idx_shopee_products_category ON shopee_affiliate_products(category);
CREATE INDEX IF NOT EXISTS idx_shopee_products_active ON shopee_affiliate_products(is_active);
CREATE INDEX IF NOT EXISTS idx_shopee_products_featured ON shopee_affiliate_products(is_featured);
CREATE INDEX IF NOT EXISTS idx_shopee_products_price ON shopee_affiliate_products(price);

-- Table untuk tracking clicks
CREATE TABLE IF NOT EXISTS shopee_affiliate_clicks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID REFERENCES shopee_affiliate_products(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id),
  session_id TEXT,
  ip_address TEXT,
  user_agent TEXT,
  device_fingerprint TEXT,
  referrer_url TEXT,
  converted BOOLEAN DEFAULT false,
  converted_at TIMESTAMP,
  order_amount DECIMAL(12,2),
  commission_earned DECIMAL(12,2),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shopee_clicks_product ON shopee_affiliate_clicks(product_id);
CREATE INDEX IF NOT EXISTS idx_shopee_clicks_user ON shopee_affiliate_clicks(user_id);
CREATE INDEX IF NOT EXISTS idx_shopee_clicks_created ON shopee_affiliate_clicks(created_at);

-- Table untuk user affiliate links (tracking per user)
CREATE TABLE IF NOT EXISTS shopee_user_affiliate_links (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id UUID REFERENCES shopee_affiliate_products(id) ON DELETE CASCADE,
  custom_affiliate_url TEXT,
  clicks_generated INT DEFAULT 0,
  conversions_generated INT DEFAULT 0,
  commission_earned DECIMAL(12,2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_shopee_user_links_user ON shopee_user_affiliate_links(user_id);

-- Table untuk user earnings dari Shopee affiliate
CREATE TABLE IF NOT EXISTS shopee_affiliate_earnings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  click_id UUID REFERENCES shopee_affiliate_clicks(id),
  product_id UUID REFERENCES shopee_affiliate_products(id),
  order_id TEXT,
  order_amount DECIMAL(12,2) NOT NULL,
  commission_rate DECIMAL(5,2) NOT NULL,
  commission_amount DECIMAL(12,2) NOT NULL,
  status VARCHAR(20) DEFAULT 'pending', -- pending, confirmed, cancelled, paid
  paid_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  confirmed_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_shopee_earnings_user ON shopee_affiliate_earnings(user_id);
CREATE INDEX IF NOT EXISTS idx_shopee_earnings_status ON shopee_affiliate_earnings(status);

-- Table untuk categories (sync dari Shopee)
CREATE TABLE IF NOT EXISTS shopee_categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  category_id BIGINT UNIQUE NOT NULL,
  category_name TEXT NOT NULL,
  parent_id BIGINT,
  display_name TEXT,
  sort_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE shopee_affiliate_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE shopee_affiliate_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE shopee_user_affiliate_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE shopee_affiliate_earnings ENABLE ROW LEVEL SECURITY;
ALTER TABLE shopee_categories ENABLE ROW LEVEL SECURITY;

-- RLS Policies for shopee_affiliate_products
CREATE POLICY "Anyone can view active products"
  ON shopee_affiliate_products FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admin can manage all products"
  ON shopee_affiliate_products FOR ALL
  USING (auth.jwt() ->> 'role' = 'admin')
  WITH CHECK (auth.jwt() ->> 'role' = 'admin');

-- RLS Policies for shopee_affiliate_clicks
CREATE POLICY "Users can view their own clicks"
  ON shopee_affiliate_clicks FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admin can view all clicks"
  ON shopee_affiliate_clicks FOR SELECT
  USING (auth.jwt() ->> 'role' = 'admin');

CREATE POLICY "Anyone can create clicks"
  ON shopee_affiliate_clicks FOR INSERT
  WITH CHECK (true);

-- RLS Policies for shopee_user_affiliate_links
CREATE POLICY "Users can manage their own links"
  ON shopee_user_affiliate_links FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- RLS Policies for shopee_affiliate_earnings
CREATE POLICY "Users can view their own earnings"
  ON shopee_affiliate_earnings FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admin can manage all earnings"
  ON shopee_affiliate_earnings FOR ALL
  USING (auth.jwt() ->> 'role' = 'admin')
  WITH CHECK (auth.jwt() ->> 'role' = 'admin');

-- RLS Policies for shopee_categories
CREATE POLICY "Anyone can view categories"
  ON shopee_categories FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admin can manage categories"
  ON shopee_categories FOR ALL
  USING (auth.jwt() ->> 'role' = 'admin')
  WITH CHECK (auth.jwt() ->> 'role' = 'admin');

-- Functions for statistics
CREATE OR REPLACE FUNCTION get_shopee_affiliate_stats(p_user_id UUID)
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    'total_clicks', COUNT(DISTINCT c.id),
    'total_conversions', COUNT(DISTINCT c.id) FILTER (WHERE c.converted = true),
    'conversion_rate', CASE 
      WHEN COUNT(DISTINCT c.id) > 0 
      THEN ROUND(COUNT(DISTINCT c.id) FILTER (WHERE c.converted = true)::numeric / COUNT(DISTINCT c.id)::numeric * 100, 2)
      ELSE 0 
    END,
    'total_earnings', COALESCE(SUM(e.commission_amount) FILTER (WHERE e.status IN ('confirmed', 'paid')), 0),
    'pending_earnings', COALESCE(SUM(e.commission_amount) FILTER (WHERE e.status = 'pending'), 0),
    'available_balance', COALESCE(SUM(e.commission_amount) FILTER (WHERE e.status = 'confirmed'), 0),
    'total_products_promoted', COUNT(DISTINCT c.product_id)
  )
  INTO result
  FROM shopee_affiliate_clicks c
  LEFT JOIN shopee_affiliate_earnings e ON c.id = e.click_id
  WHERE c.user_id = p_user_id;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to track click and return affiliate link
CREATE OR REPLACE FUNCTION track_shopee_click(
  p_product_id UUID,
  p_user_id UUID DEFAULT NULL,
  p_session_id TEXT DEFAULT NULL,
  p_ip_address TEXT DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL,
  p_referrer TEXT DEFAULT NULL
)
RETURNS TEXT AS $$
DECLARE
  affiliate_link TEXT;
BEGIN
  -- Get affiliate link
  SELECT product_url INTO affiliate_link
  FROM shopee_affiliate_products
  WHERE id = p_product_id AND is_active = true;
  
  -- Track the click
  INSERT INTO shopee_affiliate_clicks (
    product_id, user_id, session_id, ip_address, user_agent, referrer_url
  ) VALUES (
    p_product_id, p_user_id, p_session_id, p_ip_address, p_user_agent, p_referrer
  );
  
  -- Increment product click count
  UPDATE shopee_affiliate_products
  SET clicks_count = clicks_count + 1
  WHERE id = p_product_id;
  
  RETURN affiliate_link;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
