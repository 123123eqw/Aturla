-- ============================================================================
-- MIGRATION: Fix Supabase Disk IO Exhaustion (zuxop.com)
-- Date: 2026-05-18
--
-- Context: Nano instance is exhausting daily Disk IO budget despite ~1 active
-- user. This migration adds the indexes that have been observed missing or
-- dropped by prior cleanup migrations, so frequently-run queries stop doing
-- sequential scans on hot tables (orders, products, product_variants,
-- categories, order_items).
--
-- All statements are CREATE INDEX IF NOT EXISTS / ALTER ... IF EXISTS so the
-- migration is idempotent and safe to re-run.
-- ============================================================================

-- Make sure pg_trgm is available (some indexes below depend on it)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ────────────────────────────────────────────────────────────────────────────
-- products
-- ────────────────────────────────────────────────────────────────────────────
-- Active product filter (homepage, category pages, search)
CREATE INDEX IF NOT EXISTS idx_products_is_active
  ON public.products(is_active) WHERE is_active = true;

-- Slug lookup (product detail page)
CREATE INDEX IF NOT EXISTS idx_products_slug
  ON public.products(slug);

-- Category filter (CategoryPage, CategoriesSection aggregation)
-- Note: zuxop.com schema uses `category` (text), NOT `category_id`
CREATE INDEX IF NOT EXISTS idx_products_category
  ON public.products(category);

-- Composite for "active products in category, newest first" — the dominant pattern
CREATE INDEX IF NOT EXISTS idx_products_active_category_created
  ON public.products(is_active, category, created_at DESC)
  WHERE is_active = true;

-- Trigram index for ILIKE name search (header search dropdown)
CREATE INDEX IF NOT EXISTS idx_products_name_trgm
  ON public.products USING gin(name gin_trgm_ops);

-- ────────────────────────────────────────────────────────────────────────────
-- product_variants  (NOT "variants" — actual schema name)
-- ────────────────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_product_variants_product_id
  ON public.product_variants(product_id);

-- Active variants per product, ordered by price (lowest-price displayed)
CREATE INDEX IF NOT EXISTS idx_product_variants_active_price
  ON public.product_variants(product_id, is_active, price)
  WHERE is_active = true;

-- ────────────────────────────────────────────────────────────────────────────
-- categories
-- ────────────────────────────────────────────────────────────────────────────
-- Active categories sorted (CategoriesSection, MegaMenu)
CREATE INDEX IF NOT EXISTS idx_categories_active_sort
  ON public.categories(is_active, sort_order)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_categories_slug
  ON public.categories(slug);

-- ────────────────────────────────────────────────────────────────────────────
-- orders
-- ────────────────────────────────────────────────────────────────────────────
-- These were dropped by 20260512_index_cleanup.sql and only partially restored.
-- Recreate composite (user_id, status, created_at DESC) — matches the most
-- common dashboard query: list a user's orders newest first.
CREATE INDEX IF NOT EXISTS idx_orders_user_status_created
  ON public.orders(user_id, status, created_at DESC);

-- Standalone status index (admin filters by status)
CREATE INDEX IF NOT EXISTS idx_orders_status
  ON public.orders(status);

-- Created_at DESC (admin order list, no filter)
CREATE INDEX IF NOT EXISTS idx_orders_created_at
  ON public.orders(created_at DESC);

-- Invoice code lookup (InvoicePage polling, GuestProductAccess)
CREATE INDEX IF NOT EXISTS idx_orders_invoice_code
  ON public.orders(invoice_code);

-- ────────────────────────────────────────────────────────────────────────────
-- order_items
-- ────────────────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_order_items_order_id
  ON public.order_items(order_id);

CREATE INDEX IF NOT EXISTS idx_order_items_product_id
  ON public.order_items(product_id);

-- ────────────────────────────────────────────────────────────────────────────
-- banners / promo_banners (mounted on every page load)
-- ────────────────────────────────────────────────────────────────────────────
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'banners') THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_banners_active_sort ON public.banners(is_active, sort_order) WHERE is_active = true';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'promo_banners') THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_promo_banners_active_priority ON public.promo_banners(is_active, priority DESC) WHERE is_active = true';
  END IF;
END $$;

-- ────────────────────────────────────────────────────────────────────────────
-- ANALYZE so the planner picks up the new indexes immediately
-- ────────────────────────────────────────────────────────────────────────────
ANALYZE public.products;
ANALYZE public.product_variants;
ANALYZE public.categories;
ANALYZE public.orders;
ANALYZE public.order_items;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
SELECT 'Disk IO indexes installed' AS result;
