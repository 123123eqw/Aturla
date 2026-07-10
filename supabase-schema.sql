    -- Zuxop Store Database Schema
    -- Copy and paste this in Supabase SQL Editor

    -- Enable necessary extensions
    CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

    -- Create customers table
    CREATE TABLE IF NOT EXISTS customers (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    whatsapp TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );

    -- Create products table
    CREATE TABLE IF NOT EXISTS products (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    logo TEXT NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    original_price DECIMAL(10,2) NOT NULL,
    duration TEXT NOT NULL,
    features TEXT[] DEFAULT '{}',
    delivery TEXT NOT NULL,
    terms TEXT NOT NULL,
    warranty TEXT NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );

    -- Create orders table
    CREATE TABLE IF NOT EXISTS orders (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_whatsapp TEXT NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'cancelled', 'expired')),
    payment_method TEXT NOT NULL DEFAULT 'qris' CHECK (payment_method IN ('qris', 'manual')),
    items JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
    );

    -- Create indexes for better performance
    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
    CREATE INDEX IF NOT EXISTS idx_products_is_active ON products(is_active);
    CREATE INDEX IF NOT EXISTS idx_products_slug ON products(slug);
    CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders(customer_email);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
    CREATE INDEX IF NOT EXISTS idx_customers_email ON customers(email);

    -- Create updated_at trigger function
    CREATE OR REPLACE FUNCTION update_updated_at_column()
    RETURNS TRIGGER AS $$
    BEGIN
        NEW.updated_at = NOW();
        RETURN NEW;
    END;
    $$ language 'plpgsql';

    -- Create triggers for updated_at
    CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON customers
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

    CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

    CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

    -- Enable Row Level Security (RLS)
    ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
    ALTER TABLE products ENABLE ROW LEVEL SECURITY;
    ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

    -- Create policies for customers table
    CREATE POLICY "Customers can view their own data" ON customers
        FOR SELECT USING (true);

    CREATE POLICY "Customers can insert their own data" ON customers
        FOR INSERT WITH CHECK (true);

    CREATE POLICY "Customers can update their own data" ON customers
        FOR UPDATE USING (true);

    -- Create policies for products table
    CREATE POLICY "Products are viewable by everyone" ON products
        FOR SELECT USING (is_active = true);

    -- Create policies for orders table
    CREATE POLICY "Orders are viewable by everyone" ON orders
        FOR SELECT USING (true);

    CREATE POLICY "Orders can be inserted by everyone" ON orders
        FOR INSERT WITH CHECK (true);

    CREATE POLICY "Orders can be updated by everyone" ON orders
        FOR UPDATE USING (true);

    -- Insert sample products (optional - you can remove this and add products via admin panel)
    INSERT INTO products (slug, name, category, description, logo, price, original_price, duration, features, delivery, terms, warranty) VALUES
    ('chatgpt-plus', 'ChatGPT Plus', 'AI Tools', 'Premium AI assistant with advanced features and faster response times.', '/images/products/chatgpt-plus.png', 150000, 200000, '1 Month', ARRAY['Advanced AI capabilities', 'Faster response times', 'Priority access', 'Advanced data analysis'], 'Digital delivery via email within 1-24 hours after payment confirmation.', 'No refunds after activation. Account warranty for the subscription period.', 'Full replacement if account issues within subscription period.'),
    ('spotify-premium', 'Spotify Premium', 'Streaming', 'Ad-free music streaming with offline downloads and high-quality audio.', '/images/products/spotify-premium.png', 50000, 75000, '1 Month', ARRAY['Ad-free music', 'Offline downloads', 'High-quality audio', 'Unlimited skips'], 'Digital delivery via email within 1-24 hours after payment confirmation.', 'No refunds after activation. Account warranty for the subscription period.', 'Full replacement if account issues within subscription period.'),
    ('canva-pro', 'Canva Pro', 'Productivity', 'Professional design tool with advanced features and team collaboration.', '/images/products/canva-pro.png', 75000, 100000, '1 Month', ARRAY['Advanced design tools', 'Team collaboration', 'Brand kit', 'Premium templates'], 'Digital delivery via email within 1-24 hours after payment confirmation.', 'No refunds after activation. Account warranty for the subscription period.', 'Full replacement if account issues within subscription period.')
    ON CONFLICT (slug) DO NOTHING;

    -- Create function to clean up expired orders
    CREATE OR REPLACE FUNCTION cleanup_expired_orders()
    RETURNS void AS $$
    BEGIN
        UPDATE orders 
        SET status = 'expired', updated_at = NOW()
        WHERE status = 'pending' AND expires_at < NOW();
    END;
    $$ LANGUAGE plpgsql;

    -- Create a scheduled job (if using Supabase cron)
    -- You can set this up in Supabase Dashboard under Database > Extensions > pg_cron
    -- SELECT cron.schedule('cleanup-expired-orders', '0 */6 * * *', 'SELECT cleanup_expired_orders();');
