-- Recently Viewed Products Migration
-- Created: April 28, 2026

-- Enable uuid extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create recently_viewed table
CREATE TABLE IF NOT EXISTS recently_viewed (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    viewed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, product_id)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_recently_viewed_user_id ON recently_viewed(user_id);
CREATE INDEX IF NOT EXISTS idx_recently_viewed_product_id ON recently_viewed(product_id);
CREATE INDEX IF NOT EXISTS idx_recently_viewed_viewed_at ON recently_viewed(viewed_at DESC);

-- Enable RLS on recently_viewed table
ALTER TABLE recently_viewed ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for recently_viewed
CREATE POLICY "Users can view their own recently viewed" 
    ON recently_viewed 
    FOR SELECT 
    TO authenticated 
    USING (user_id = auth.uid());

CREATE POLICY "Users can add to their recently viewed" 
    ON recently_viewed 
    FOR INSERT 
    TO authenticated 
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their recently viewed" 
    ON recently_viewed 
    FOR UPDATE 
    TO authenticated 
    USING (user_id = auth.uid());

CREATE POLICY "Users can remove from their recently viewed" 
    ON recently_viewed 
    FOR DELETE 
    TO authenticated 
    USING (user_id = auth.uid());

-- Create function to cleanup old recently viewed items (keep only last 50 per user)
CREATE OR REPLACE FUNCTION cleanup_old_recently_viewed()
RETURNS void AS $$
BEGIN
    DELETE FROM recently_viewed
    WHERE id IN (
        SELECT id FROM (
            SELECT id, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY viewed_at DESC) as rn
            FROM recently_viewed
        ) sub
        WHERE rn > 50
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create view for recently viewed with product details
CREATE OR REPLACE VIEW user_recently_viewed_with_products AS
SELECT 
    rv.id,
    rv.user_id,
    rv.product_id,
    rv.viewed_at,
    p.name as product_name,
    p.slug as product_slug,
    p.logo as product_image,
    p.category,
    p.price,
    p.original_price,
    p.is_active
FROM recently_viewed rv
JOIN products p ON rv.product_id = p.id
WHERE p.is_active = true
ORDER BY rv.viewed_at DESC;
