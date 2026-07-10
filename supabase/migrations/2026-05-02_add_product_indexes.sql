-- ============================================================================
-- MIGRATION: Add Performance Indexes for Product Queries
-- Date: 2026-05-02
-- ============================================================================
-- Problem: Product and variant queries are slow due to missing indexes
-- Solution: Add indexes on frequently queried columns
-- ============================================================================

-- Index for product slug lookups (used in product detail page)
CREATE INDEX IF NOT EXISTS idx_products_slug ON products(slug);

-- Index for active products filtering
CREATE INDEX IF NOT EXISTS idx_products_is_active ON products(is_active) WHERE is_active = true;

-- Index for product category filtering
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);

-- Index for related products queries (exclude current product + category)
CREATE INDEX IF NOT EXISTS idx_products_active_category ON products(is_active, category) WHERE is_active = true;

-- Index for product variants - foreign key to products
CREATE INDEX IF NOT EXISTS idx_product_variants_product_id ON product_variants(product_id);

-- Index for active variants filtering
CREATE INDEX IF NOT EXISTS idx_product_variants_active ON product_variants(product_id, is_active, price) WHERE is_active = true;

-- Index for variant price ordering (used for showing lowest price)
CREATE INDEX IF NOT EXISTS idx_product_variants_price ON product_variants(product_id, price);

-- Index for product created_at ordering (newest first)
CREATE INDEX IF NOT EXISTS idx_products_created_at ON products(created_at DESC);

-- Composite index for product list query with variants
CREATE INDEX IF NOT EXISTS idx_products_active_created ON products(is_active, created_at DESC) WHERE is_active = true;

-- Enable trigram extension for fuzzy text search (if not already enabled)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Trigram index for fast ilike name searches (e.g. WHERE name ILIKE '%netflix%')
CREATE INDEX IF NOT EXISTS idx_products_name_trgm ON products USING gin(name gin_trgm_ops);

-- Analyze tables after adding indexes
ANALYZE products;
ANALYZE product_variants;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
SELECT 'Product performance indexes created successfully!' as result;
