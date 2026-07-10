-- ============================================================
-- MIGRATION: Fix Products Public Read Policy for Sitemap/Index
-- Date: 2026-05-12
-- 
-- Problem: Sitemap only showing ~60 products instead of 200+
-- Root Cause: The "products_public_select" policy may have been
-- dropped or overridden by the RLS performance migration.
-- 
-- This migration ensures:
-- 1. Public SELECT policy exists for products (anon + authenticated)
-- 2. No row limit interference from RLS
-- ============================================================

-- ════════════════════════════════════════════════════════════════
-- 1. Ensure RLS is enabled
-- ════════════════════════════════════════════════════════════════
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- ════════════════════════════════════════════════════════════════
-- 2. Re-create public SELECT policy for products
-- This allows anon (sitemap API) and authenticated users to read
-- all active products without needing auth.uid()
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "products_public_select" ON public.products;
DROP POLICY IF EXISTS "Products are viewable by everyone" ON public.products;
DROP POLICY IF EXISTS "allow_public_read_products" ON public.products;

CREATE POLICY "products_public_select"
ON public.products FOR SELECT
TO anon, authenticated
USING (is_active = true);

-- ════════════════════════════════════════════════════════════════
-- 3. Ensure admin policy still exists (with optimized auth.uid())
-- ════════════════════════════════════════════════════════════════
DROP POLICY IF EXISTS "products_admin_all" ON public.products;
CREATE POLICY "products_admin_all"
ON public.products FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (select auth.uid()) AND role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (select auth.uid()) AND role = 'admin'
  )
);

-- ════════════════════════════════════════════════════════════════
-- 4. Re-create public SELECT policy for product_variants
-- Variants must also be readable by anon/authenticated for product pages
-- ════════════════════════════════════════════════════════════════
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "product_variants_public_select" ON public.product_variants;
DROP POLICY IF EXISTS "Product variants are viewable by everyone" ON public.product_variants;
DROP POLICY IF EXISTS "allow_public_read_product_variants" ON public.product_variants;

CREATE POLICY "product_variants_public_select"
ON public.product_variants FOR SELECT
TO anon, authenticated
USING (is_active = true);

-- ════════════════════════════════════════════════════════════════
-- 5. Grant permissions
-- ════════════════════════════════════════════════════════════════
GRANT SELECT ON public.products TO anon;
GRANT ALL ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;

GRANT SELECT ON public.product_variants TO anon;
GRANT ALL ON public.product_variants TO authenticated;
GRANT ALL ON public.product_variants TO service_role;

-- ════════════════════════════════════════════════════════════════
-- 5. Verify: Count active products (should be 200+)
-- Run this manually to check:
-- ════════════════════════════════════════════════════════════════
-- SELECT count(*) FROM public.products WHERE is_active = true;

-- ════════════════════════════════════════════════════════════════
-- 6. If products count is low, check if is_active was bulk-updated
-- Run this to see recently deactivated products:
-- ════════════════════════════════════════════════════════════════
-- SELECT id, name, slug, is_active, updated_at 
-- FROM public.products 
-- ORDER BY updated_at DESC 
-- LIMIT 50;

-- ════════════════════════════════════════════════════════════════
-- 7. ALSO fix the sitemap API to not rely on default Supabase limit
-- Supabase JS client defaults to 1000 rows max.
-- If you have more than 1000 products, you need pagination.
-- But for 200 products this shouldn't be an issue.
-- ════════════════════════════════════════════════════════════════

