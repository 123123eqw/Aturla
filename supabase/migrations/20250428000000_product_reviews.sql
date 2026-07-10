-- Product Reviews & Rating System Migration
-- Created: April 28, 2026

-- Enable uuid extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create product_reviews table
CREATE TABLE IF NOT EXISTS product_reviews (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    user_name TEXT NOT NULL,
    user_email TEXT,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title TEXT,
    comment TEXT NOT NULL,
    is_verified_purchase BOOLEAN DEFAULT false,
    is_approved BOOLEAN DEFAULT true,
    helpful_count INTEGER DEFAULT 0,
    images TEXT[] DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create review_votes table for tracking helpful votes
CREATE TABLE IF NOT EXISTS review_votes (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    review_id UUID NOT NULL REFERENCES product_reviews(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    is_helpful BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(review_id, user_id)
);

-- Create product_review_summary view for quick stats
CREATE OR REPLACE VIEW product_review_stats AS
SELECT 
    product_id,
    COUNT(*) as total_reviews,
    ROUND(AVG(rating), 1) as average_rating,
    COUNT(*) FILTER (WHERE rating = 5) as five_star_count,
    COUNT(*) FILTER (WHERE rating = 4) as four_star_count,
    COUNT(*) FILTER (WHERE rating = 3) as three_star_count,
    COUNT(*) FILTER (WHERE rating = 2) as two_star_count,
    COUNT(*) FILTER (WHERE rating = 1) as one_star_count,
    COUNT(*) FILTER (WHERE is_verified_purchase = true) as verified_purchase_count
FROM product_reviews
WHERE is_approved = true
GROUP BY product_id;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON product_reviews(product_id);
CREATE INDEX IF NOT EXISTS idx_reviews_user_id ON product_reviews(user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_rating ON product_reviews(rating);
CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON product_reviews(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_approved ON product_reviews(is_approved) WHERE is_approved = true;
CREATE INDEX IF NOT EXISTS idx_review_votes_review_id ON review_votes(review_id);

-- Create updated_at trigger for reviews
CREATE TRIGGER update_product_reviews_updated_at 
    BEFORE UPDATE ON product_reviews 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Enable RLS on reviews tables
ALTER TABLE product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_votes ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for product_reviews
CREATE POLICY "Reviews are viewable by everyone" 
    ON product_reviews 
    FOR SELECT 
    USING (is_approved = true);

CREATE POLICY "Authenticated users can create reviews" 
    ON product_reviews 
    FOR INSERT 
    TO authenticated 
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own reviews" 
    ON product_reviews 
    FOR UPDATE 
    TO authenticated 
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own reviews" 
    ON product_reviews 
    FOR DELETE 
    TO authenticated 
    USING (user_id = auth.uid());

-- Create RLS policies for review_votes
CREATE POLICY "Review votes are viewable by everyone" 
    ON review_votes 
    FOR SELECT 
    USING (true);

CREATE POLICY "Authenticated users can vote on reviews" 
    ON review_votes 
    FOR INSERT 
    TO authenticated 
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can change their votes" 
    ON review_votes 
    FOR DELETE 
    TO authenticated 
    USING (user_id = auth.uid());

-- Create function to update helpful count
CREATE OR REPLACE FUNCTION update_helpful_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE product_reviews 
        SET helpful_count = helpful_count + 1 
        WHERE id = NEW.review_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE product_reviews 
        SET helpful_count = helpful_count - 1 
        WHERE id = OLD.review_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for helpful count
CREATE TRIGGER update_review_helpful_count
    AFTER INSERT OR DELETE ON review_votes
    FOR EACH ROW
    EXECUTE FUNCTION update_helpful_count();

-- Create function to mark review as verified purchase
CREATE OR REPLACE FUNCTION mark_verified_purchase()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE product_reviews 
    SET is_verified_purchase = true 
    WHERE user_email = NEW.customer_email 
    AND product_id IN (
        SELECT (jsonb_array_elements(items)->>'product_id')::UUID 
        FROM orders 
        WHERE id = NEW.id
    )
    AND NEW.status = 'paid';
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add trigger to mark reviews as verified when order is paid
-- Note: This requires orders table to have items JSONB with product_id
-- CREATE TRIGGER mark_review_verified_on_purchase
--     AFTER UPDATE OF status ON orders
--     FOR EACH ROW
--     WHEN (NEW.status = 'paid')
--     EXECUTE FUNCTION mark_verified_purchase();

-- Insert sample reviews for testing (optional)
-- These will be associated with existing products
INSERT INTO product_reviews (product_id, user_name, rating, title, comment, is_verified_purchase) 
SELECT 
    p.id,
    'Budi Santoso',
    5,
    'Produk bagus banget!',
    'Sangat puas dengan pembelian ini. Proses cepat dan akun berfungsi dengan baik.',
    true
FROM products p 
WHERE p.slug = 'chatgpt-plus'
ON CONFLICT DO NOTHING;

INSERT INTO product_reviews (product_id, user_name, rating, title, comment, is_verified_purchase) 
SELECT 
    p.id,
    'Ani Wijaya',
    4,
    'Bagus tapi ada delay',
    'Produk oke, tapi agak lama prosesnya. Overall recommended.',
    true
FROM products p 
WHERE p.slug = 'spotify-premium'
ON CONFLICT DO NOTHING;
