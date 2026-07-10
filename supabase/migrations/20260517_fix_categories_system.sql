-- ============================================================================
-- MIGRATION: Fix Categories System
-- Date: 2026-05-17
-- 
-- Issues Fixed:
-- 1. Ensure all required columns exist on categories table
-- 2. Fix RLS policies (clean slate, no conflicts)
-- 3. Sync categories from products table
-- 4. Fix case sensitivity issues
-- ============================================================================

-- ============================================================================
-- 1. ENSURE ALL COLUMNS EXIST
-- ============================================================================
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS icon TEXT;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

-- Ensure NOT NULL defaults are set
UPDATE public.categories SET is_active = true WHERE is_active IS NULL;
UPDATE public.categories SET sort_order = 0 WHERE sort_order IS NULL;

-- ============================================================================
-- 2. FIX RLS POLICIES (drop ALL existing, create clean set)
-- ============================================================================
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

-- Drop ALL possible policy names to avoid conflicts
DROP POLICY IF EXISTS "categories_select" ON public.categories;
DROP POLICY IF EXISTS "categories_public_select" ON public.categories;
DROP POLICY IF EXISTS "categories_public_read" ON public.categories;
DROP POLICY IF EXISTS "categories_admin_all" ON public.categories;
DROP POLICY IF EXISTS "categories_admin_insert" ON public.categories;
DROP POLICY IF EXISTS "categories_admin_update" ON public.categories;
DROP POLICY IF EXISTS "categories_admin_delete" ON public.categories;
DROP POLICY IF EXISTS "Categories are viewable by everyone" ON public.categories;
DROP POLICY IF EXISTS "Admin can manage categories" ON public.categories;

-- Create clean policies
-- Everyone can read all categories (no filter on is_active in RLS, let app filter)
CREATE POLICY "categories_read_all" ON public.categories
  FOR SELECT TO anon, authenticated
  USING (true);

-- Admin can insert categories
CREATE POLICY "categories_admin_insert" ON public.categories
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    OR is_admin()
  );

-- Admin can update categories
CREATE POLICY "categories_admin_update" ON public.categories
  FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    OR is_admin()
  );

-- Admin can delete categories
CREATE POLICY "categories_admin_delete" ON public.categories
  FOR DELETE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    OR is_admin()
  );

-- ============================================================================
-- 3. SYNC CATEGORIES FROM PRODUCTS TABLE
--    Insert any category that exists in products but not in categories table
-- ============================================================================
INSERT INTO public.categories (name, slug, is_active, sort_order)
SELECT DISTINCT 
  p.category AS name,
  lower(regexp_replace(regexp_replace(p.category, '[^a-zA-Z0-9\s-]', '', 'g'), '[\s]+', '-', 'g')) AS slug,
  true AS is_active,
  0 AS sort_order
FROM public.products p
WHERE p.category IS NOT NULL 
  AND p.category != ''
  AND p.is_active = true
  AND NOT EXISTS (
    SELECT 1 FROM public.categories c WHERE lower(c.name) = lower(p.category)
  )
ON CONFLICT (name) DO NOTHING;

-- Also handle slug conflicts (update slug if it conflicts)
-- This handles cases where different names generate the same slug
DO $$
DECLARE
  r RECORD;
  new_slug TEXT;
BEGIN
  FOR r IN 
    SELECT id, name, slug, ROW_NUMBER() OVER (PARTITION BY slug ORDER BY created_at) as rn
    FROM public.categories
  LOOP
    IF r.rn > 1 THEN
      new_slug := r.slug || '-' || r.rn::TEXT;
      UPDATE public.categories SET slug = new_slug WHERE id = r.id;
    END IF;
  END LOOP;
END $$;

-- ============================================================================
-- 4. UPDATE SORT ORDER BY PRODUCT COUNT
-- ============================================================================
WITH category_counts AS (
  SELECT 
    c.id,
    COALESCE(COUNT(p.id), 0) as product_count,
    ROW_NUMBER() OVER (ORDER BY COUNT(p.id) DESC, c.name ASC) as rn
  FROM public.categories c
  LEFT JOIN public.products p ON lower(p.category) = lower(c.name) AND p.is_active = true
  GROUP BY c.id, c.name
)
UPDATE public.categories 
SET sort_order = cc.rn
FROM category_counts cc
WHERE categories.id = cc.id;

-- ============================================================================
-- 5. CREATE INDEX FOR FASTER CATEGORY LOOKUPS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_categories_slug ON public.categories(slug);
CREATE INDEX IF NOT EXISTS idx_categories_active_sort ON public.categories(is_active, sort_order);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
CREATE INDEX IF NOT EXISTS idx_products_category_lower ON public.products(lower(category));

-- ============================================================================
-- 6. GRANT PERMISSIONS
-- ============================================================================
GRANT SELECT ON public.categories TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories TO authenticated;

-- ============================================================================
SELECT 'Categories system fixed successfully' AS result;

