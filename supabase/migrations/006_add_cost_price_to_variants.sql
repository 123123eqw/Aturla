-- ============================================
-- ADD COST PRICE TO PRODUCT VARIANTS
-- For profit margin calculation
-- ============================================

-- Add cost_price column to product_variants table
ALTER TABLE product_variants 
ADD COLUMN IF NOT EXISTS cost_price NUMERIC(12,2) DEFAULT 0;

-- Update existing variants to have cost_price = 0 if null
UPDATE product_variants 
SET cost_price = 0 
WHERE cost_price IS NULL;

-- ============================================
-- DONE
-- ============================================
