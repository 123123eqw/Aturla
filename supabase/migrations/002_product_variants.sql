-- ============================================
-- PRODUCT VARIANTS TABLE
-- Run this in Supabase SQL Editor
-- ============================================

-- Create product_variants table
CREATE TABLE IF NOT EXISTS product_variants (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price NUMERIC(12,2) NOT NULL DEFAULT 0,
  stock INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_product_variants_product_id ON product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_product_variants_is_active ON product_variants(is_active);

-- Trigger for updated_at
DROP TRIGGER IF EXISTS update_product_variants_updated_at ON product_variants;
CREATE TRIGGER update_product_variants_updated_at 
  BEFORE UPDATE ON product_variants 
  FOR EACH ROW 
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;

-- Public can view active variants
DROP POLICY IF EXISTS "Variants viewable by everyone" ON product_variants;
CREATE POLICY "Variants viewable by everyone" ON product_variants
  FOR SELECT USING (is_active = true);

-- Admin can do everything
DROP POLICY IF EXISTS "Admin full access variants" ON product_variants;
CREATE POLICY "Admin full access variants" ON product_variants
  FOR ALL USING (is_admin());

-- ============================================
-- ENABLE REALTIME
-- ============================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' 
        AND schemaname = 'public'
        AND tablename = 'product_variants'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE product_variants;
    END IF;
END $$;

-- ============================================
-- DONE
-- ============================================
