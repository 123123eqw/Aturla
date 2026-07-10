-- ============================================
-- ZUXOP DIGITAL HUB - COMPLETE DATABASE SCHEMA
-- Run this in Supabase SQL Editor
-- ============================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- 1. PROFILES TABLE (linked to auth.users)
-- ============================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  name TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  avatar_url TEXT,
  phone TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);

-- ============================================
-- 2. PRODUCTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS products (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  logo TEXT,
  price NUMERIC(12,2) NOT NULL DEFAULT 0,
  original_price NUMERIC(12,2) DEFAULT 0,
  duration TEXT,
  stock INTEGER DEFAULT 0,
  features TEXT[] DEFAULT '{}',
  delivery TEXT,
  terms TEXT,
  warranty TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_is_active ON products(is_active);
CREATE INDEX IF NOT EXISTS idx_products_slug ON products(slug);

-- ============================================
-- 3. ORDERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS orders (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  invoice_code TEXT UNIQUE NOT NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_whatsapp TEXT NOT NULL,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(12,2) DEFAULT 0,
  final_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'processing', 'completed', 'cancelled', 'expired', 'refunded')),
  payment_method TEXT DEFAULT 'qris' CHECK (payment_method IN ('qris', 'manual', 'bank_transfer', 'wallet', 'midtrans')),
  items JSONB NOT NULL DEFAULT '[]',
  voucher_code TEXT,
  notes TEXT,
  expires_at TIMESTAMP WITH TIME ZONE,
  paid_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_orders_invoice_code ON orders(invoice_code);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);

-- ============================================
-- 4. TRANSACTIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS transactions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('payment', 'refund', 'topup', 'withdrawal')),
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'failed', 'cancelled')),
  payment_method TEXT,
  transaction_ref TEXT,
  description TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_transactions_order_id ON transactions(order_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at);

-- ============================================
-- 5. VOUCHERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS vouchers (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value NUMERIC(12,2) NOT NULL DEFAULT 0,
  min_purchase NUMERIC(12,2) DEFAULT 0,
  max_discount NUMERIC(12,2),
  max_usage INTEGER DEFAULT 0,
  used_count INTEGER DEFAULT 0,
  valid_from TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  valid_until TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_vouchers_code ON vouchers(code);
CREATE INDEX IF NOT EXISTS idx_vouchers_is_active ON vouchers(is_active);

-- ============================================
-- 6. SETTINGS TABLE (key-value store)
-- ============================================
CREATE TABLE IF NOT EXISTS settings (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  value TEXT,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_settings_key ON settings(key);

-- Insert default settings
INSERT INTO settings (key, value, description) VALUES
  ('store_name', 'Zuxop Store', 'Store name'),
  ('store_description', 'Digital & Kreatif', 'Store description'),
  ('whatsapp_number', '6285830277488', 'WhatsApp number for orders'),
  ('order_expiry_hours', '24', 'Hours until order expires'),
  ('enable_wallet', 'true', 'Enable wallet feature'),
  ('enable_auto_delivery', 'true', 'Enable auto delivery for accounts')
ON CONFLICT (key) DO NOTHING;

-- ============================================
-- 7. ACCOUNTS TABLE (for auto delivery)
-- ============================================
CREATE TABLE IF NOT EXISTS accounts (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  password TEXT NOT NULL,
  additional_info JSONB DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'sold', 'reserved', 'expired')),
  sold_to_order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  sold_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_accounts_product_id ON accounts(product_id);
CREATE INDEX IF NOT EXISTS idx_accounts_status ON accounts(status);

-- ============================================
-- 8. WALLETS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS wallets (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_wallets_user_id ON wallets(user_id);

-- ============================================
-- 9. WALLET_TRANSACTIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS wallet_transactions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  wallet_id UUID REFERENCES wallets(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('topup', 'payment', 'refund', 'bonus')),
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  balance_before NUMERIC(12,2) NOT NULL DEFAULT 0,
  balance_after NUMERIC(12,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'failed')),
  reference_id TEXT,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_wallet_id ON wallet_transactions(wallet_id);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_user_id ON wallet_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_status ON wallet_transactions(status);

-- ============================================
-- 10. WEBHOOK_LOGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS webhook_logs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  source TEXT NOT NULL,
  event_type TEXT,
  payload JSONB NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'processed', 'failed', 'ignored')),
  error_message TEXT,
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_webhook_logs_source ON webhook_logs(source);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_status ON webhook_logs(status);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_created_at ON webhook_logs(created_at);

-- ============================================
-- 11. CATEGORIES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS categories (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT,
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_categories_slug ON categories(slug);
CREATE INDEX IF NOT EXISTS idx_categories_is_active ON categories(is_active);

-- Insert default categories
INSERT INTO categories (name, slug, description, icon, sort_order) VALUES
  ('AI Tools', 'ai-tools', 'Artificial Intelligence tools and services', 'brain', 1),
  ('Streaming', 'streaming', 'Music and video streaming services', 'play', 2),
  ('Productivity', 'productivity', 'Productivity and design tools', 'briefcase', 3),
  ('Gaming', 'gaming', 'Gaming subscriptions and services', 'gamepad', 4),
  ('Education', 'education', 'Learning platforms and courses', 'book', 5),
  ('VPN & Security', 'vpn-security', 'VPN and security services', 'shield', 6)
ON CONFLICT (slug) DO NOTHING;

-- ============================================
-- TRIGGERS FOR updated_at
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply triggers to all tables with updated_at
DO $$
DECLARE
  t TEXT;
BEGIN
  FOR t IN 
    SELECT table_name 
    FROM information_schema.columns 
    WHERE column_name = 'updated_at' 
    AND table_schema = 'public'
  LOOP
    EXECUTE format('
      DROP TRIGGER IF EXISTS update_%I_updated_at ON %I;
      CREATE TRIGGER update_%I_updated_at 
        BEFORE UPDATE ON %I 
        FOR EACH ROW 
        EXECUTE FUNCTION update_updated_at_column();
    ', t, t, t, t);
  END LOOP;
END;
$$;

-- ============================================
-- AUTO-CREATE PROFILE ON SIGNUP
-- ============================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, role, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    'user',
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture')
  );
  
  -- Also create wallet for new user
  INSERT INTO public.wallets (user_id, balance)
  VALUES (NEW.id, 0);
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for new user signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- ============================================
-- GENERATE INVOICE CODE FUNCTION
-- ============================================
CREATE OR REPLACE FUNCTION generate_invoice_code()
RETURNS TEXT AS $$
DECLARE
  new_code TEXT;
  code_exists BOOLEAN;
BEGIN
  LOOP
    new_code := 'INV-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || UPPER(SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 6));
    SELECT EXISTS(SELECT 1 FROM orders WHERE invoice_code = new_code) INTO code_exists;
    EXIT WHEN NOT code_exists;
  END LOOP;
  RETURN new_code;
END;
$$ LANGUAGE plpgsql;

-- Auto-generate invoice code on order insert
CREATE OR REPLACE FUNCTION set_invoice_code()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.invoice_code IS NULL OR NEW.invoice_code = '' THEN
    NEW.invoice_code := generate_invoice_code();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_order_invoice_code ON orders;
CREATE TRIGGER set_order_invoice_code
  BEFORE INSERT ON orders
  FOR EACH ROW
  EXECUTE FUNCTION set_invoice_code();

-- ============================================
-- CLEANUP EXPIRED ORDERS FUNCTION
-- ============================================
CREATE OR REPLACE FUNCTION cleanup_expired_orders()
RETURNS void AS $$
BEGIN
  UPDATE orders 
  SET status = 'expired', updated_at = NOW()
  WHERE status = 'pending' 
    AND expires_at IS NOT NULL 
    AND expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- UPDATE PRODUCT STOCK FUNCTION
-- ============================================
CREATE OR REPLACE FUNCTION update_product_stock()
RETURNS TRIGGER AS $$
BEGIN
  -- When account status changes to 'sold', decrease product stock
  IF NEW.status = 'sold' AND OLD.status = 'available' THEN
    UPDATE products 
    SET stock = stock - 1 
    WHERE id = NEW.product_id AND stock > 0;
  END IF;
  
  -- When account status changes back to 'available', increase product stock
  IF NEW.status = 'available' AND OLD.status = 'sold' THEN
    UPDATE products 
    SET stock = stock + 1 
    WHERE id = NEW.product_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS on_account_status_change ON accounts;
CREATE TRIGGER on_account_status_change
  AFTER UPDATE OF status ON accounts
  FOR EACH ROW
  EXECUTE FUNCTION update_product_stock();

-- ============================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE vouchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RLS POLICIES
-- ============================================

-- Helper function to check if user is admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- PROFILES POLICIES
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
CREATE POLICY "Users can view own profile" ON profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

DROP POLICY IF EXISTS "Admin can view all profiles" ON profiles;
CREATE POLICY "Admin can view all profiles" ON profiles
  FOR SELECT USING (is_admin());

DROP POLICY IF EXISTS "Admin can update all profiles" ON profiles;
CREATE POLICY "Admin can update all profiles" ON profiles
  FOR ALL USING (is_admin());

-- PRODUCTS POLICIES
DROP POLICY IF EXISTS "Products are viewable by everyone" ON products;
CREATE POLICY "Products are viewable by everyone" ON products
  FOR SELECT USING (is_active = true OR is_admin());

DROP POLICY IF EXISTS "Admin can manage products" ON products;
CREATE POLICY "Admin can manage products" ON products
  FOR ALL USING (is_admin());

-- ORDERS POLICIES
DROP POLICY IF EXISTS "Users can view own orders" ON orders;
CREATE POLICY "Users can view own orders" ON orders
  FOR SELECT USING (user_id = auth.uid() OR customer_email = (SELECT email FROM profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Users can create orders" ON orders;
CREATE POLICY "Users can create orders" ON orders
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Admin can manage orders" ON orders;
CREATE POLICY "Admin can manage orders" ON orders
  FOR ALL USING (is_admin());

-- TRANSACTIONS POLICIES
DROP POLICY IF EXISTS "Users can view own transactions" ON transactions;
CREATE POLICY "Users can view own transactions" ON transactions
  FOR SELECT USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Admin can manage transactions" ON transactions;
CREATE POLICY "Admin can manage transactions" ON transactions
  FOR ALL USING (is_admin());

-- VOUCHERS POLICIES
DROP POLICY IF EXISTS "Active vouchers are viewable" ON vouchers;
CREATE POLICY "Active vouchers are viewable" ON vouchers
  FOR SELECT USING (is_active = true AND (valid_until IS NULL OR valid_until > NOW()));

DROP POLICY IF EXISTS "Admin can manage vouchers" ON vouchers;
CREATE POLICY "Admin can manage vouchers" ON vouchers
  FOR ALL USING (is_admin());

-- SETTINGS POLICIES
DROP POLICY IF EXISTS "Settings are viewable by everyone" ON settings;
CREATE POLICY "Settings are viewable by everyone" ON settings
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admin can manage settings" ON settings;
CREATE POLICY "Admin can manage settings" ON settings
  FOR ALL USING (is_admin());

-- ACCOUNTS POLICIES (admin only - sensitive data)
DROP POLICY IF EXISTS "Admin can manage accounts" ON accounts;
CREATE POLICY "Admin can manage accounts" ON accounts
  FOR ALL USING (is_admin());

-- WALLETS POLICIES
DROP POLICY IF EXISTS "Users can view own wallet" ON wallets;
CREATE POLICY "Users can view own wallet" ON wallets
  FOR SELECT USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Admin can manage wallets" ON wallets;
CREATE POLICY "Admin can manage wallets" ON wallets
  FOR ALL USING (is_admin());

-- WALLET_TRANSACTIONS POLICIES
DROP POLICY IF EXISTS "Users can view own wallet transactions" ON wallet_transactions;
CREATE POLICY "Users can view own wallet transactions" ON wallet_transactions
  FOR SELECT USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Admin can manage wallet transactions" ON wallet_transactions;
CREATE POLICY "Admin can manage wallet transactions" ON wallet_transactions
  FOR ALL USING (is_admin());

-- WEBHOOK_LOGS POLICIES (admin only)
DROP POLICY IF EXISTS "Admin can manage webhook logs" ON webhook_logs;
CREATE POLICY "Admin can manage webhook logs" ON webhook_logs
  FOR ALL USING (is_admin());

-- CATEGORIES POLICIES
DROP POLICY IF EXISTS "Categories are viewable by everyone" ON categories;
CREATE POLICY "Categories are viewable by everyone" ON categories
  FOR SELECT USING (is_active = true OR is_admin());

DROP POLICY IF EXISTS "Admin can manage categories" ON categories;
CREATE POLICY "Admin can manage categories" ON categories
  FOR ALL USING (is_admin());

-- ============================================
-- ENABLE REALTIME
-- ============================================
ALTER PUBLICATION supabase_realtime ADD TABLE orders;
ALTER PUBLICATION supabase_realtime ADD TABLE products;
ALTER PUBLICATION supabase_realtime ADD TABLE transactions;
ALTER PUBLICATION supabase_realtime ADD TABLE vouchers;
ALTER PUBLICATION supabase_realtime ADD TABLE accounts;

-- ============================================
-- ADMIN STATS VIEW
-- ============================================
CREATE OR REPLACE VIEW admin_stats 
WITH (security_invoker = on) AS
SELECT
  (SELECT COUNT(*) FROM profiles) as total_users,
  (SELECT COUNT(*) FROM orders) as total_orders,
  (SELECT COALESCE(SUM(final_amount), 0) FROM orders WHERE status = 'paid' OR status = 'completed') as total_revenue,
  (SELECT COUNT(*) FROM orders WHERE status = 'paid' OR status = 'completed') as total_paid_orders,
  (SELECT COUNT(*) FROM orders WHERE status = 'pending') as total_pending_orders,
  (SELECT COALESCE(SUM(balance), 0) FROM wallets) as total_wallet_balance,
  (SELECT COUNT(*) FROM wallet_transactions WHERE type = 'topup' AND status = 'success') as total_topups,
  (SELECT COUNT(*) FROM products WHERE is_active = true) as total_active_products,
  (SELECT COUNT(*) FROM accounts WHERE status = 'available') as total_available_accounts;

-- Grant access to admin stats view
GRANT SELECT ON admin_stats TO authenticated;

-- ============================================
-- SAMPLE VOUCHERS (optional)
-- ============================================
DO $$
BEGIN
  INSERT INTO vouchers (code, description, discount_type, discount_value, min_purchase, max_usage, is_active) 
  VALUES ('WELCOME', 'Welcome discount 15%', 'percent', 15, 0, 1000, true);
EXCEPTION WHEN unique_violation THEN NULL;
END $$;

DO $$
BEGIN
  INSERT INTO vouchers (code, description, discount_type, discount_value, min_purchase, max_usage, is_active) 
  VALUES ('HEMAT10', 'Hemat 10%', 'percent', 10, 0, 500, true);
EXCEPTION WHEN unique_violation THEN NULL;
END $$;

DO $$
BEGIN
  INSERT INTO vouchers (code, description, discount_type, discount_value, min_purchase, max_usage, is_active) 
  VALUES ('HEMAT20', 'Hemat 20% min 50K', 'percent', 20, 50000, 200, true);
EXCEPTION WHEN unique_violation THEN NULL;
END $$;

DO $$
BEGIN
  INSERT INTO vouchers (code, description, discount_type, discount_value, min_purchase, max_usage, is_active) 
  VALUES ('DISKON5K', 'Potongan 5K min 20K', 'fixed', 5000, 20000, 300, true);
EXCEPTION WHEN unique_violation THEN NULL;
END $$;

DO $$
BEGIN
  INSERT INTO vouchers (code, description, discount_type, discount_value, min_purchase, max_usage, is_active) 
  VALUES ('DISKON10K', 'Potongan 10K min 50K', 'fixed', 10000, 50000, 100, true);
EXCEPTION WHEN unique_violation THEN NULL;
END $$;

-- ============================================
-- WALLET TOPUPS TABLE (for admin approval flow)
-- ============================================
CREATE TABLE IF NOT EXISTS wallet_topups (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  method TEXT NOT NULL DEFAULT 'qris',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes TEXT,
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_wallet_topups_user_id ON wallet_topups(user_id);
CREATE INDEX IF NOT EXISTS idx_wallet_topups_status ON wallet_topups(status);
CREATE INDEX IF NOT EXISTS idx_wallet_topups_created_at ON wallet_topups(created_at);

-- ============================================
-- DONE!
-- ============================================
-- After running this schema:
-- 1. Set up Google OAuth in Supabase Dashboard > Authentication > Providers
-- 2. Add your site URL to Authentication > URL Configuration
-- 3. Manually set admin role: UPDATE profiles SET role = 'admin' WHERE email = 'your@email.com';
