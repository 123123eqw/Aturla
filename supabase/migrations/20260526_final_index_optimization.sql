-- ============================================================
-- Final Index Optimization — Covering remaining gaps
-- Date: 2026-05-26
-- ============================================================
-- Focuses on:
-- 1. nokos_catalog active+stock filter (most common query pattern)
-- 2. nokos_orders refund tracking
-- 3. wallet_transactions reference lookups
-- 4. Composite indexes for common JOIN patterns
-- ============================================================

-- ── nokos_catalog: The most queried table for nokos ──
-- Query pattern: WHERE country = X AND is_active = true AND stock > 0
-- Current idx_nokos_catalog_lookup covers (country, product, operator) but not active+stock filter
CREATE INDEX IF NOT EXISTS idx_nokos_catalog_active_country
  ON public.nokos_catalog (country, product)
  WHERE is_active = true AND stock > 0;

-- For sync: find stale entries to deactivate
CREATE INDEX IF NOT EXISTS idx_nokos_catalog_synced_at
  ON public.nokos_catalog (synced_at)
  WHERE is_active = true;

-- ── nokos_orders: refund tracking ──
CREATE INDEX IF NOT EXISTS idx_nokos_orders_refunded
  ON public.nokos_orders (refunded_at)
  WHERE refunded_at IS NOT NULL;

-- For admin: recent orders with status
CREATE INDEX IF NOT EXISTS idx_nokos_orders_created_status
  ON public.nokos_orders (created_at DESC, status);

-- ── wallet_transactions: reference lookups ──
-- Query: WHERE reference_type = 'nokos_order' AND reference_id = X
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_reference
  ON public.wallet_transactions (reference_type, reference_id)
  WHERE reference_type IS NOT NULL;

-- ── products: image lookup for SEO prerender ──
CREATE INDEX IF NOT EXISTS idx_products_slug_active
  ON public.products (slug)
  WHERE is_active = true;

-- ── orders: payment confirmation lookup ──
CREATE INDEX IF NOT EXISTS idx_orders_invoice_status
  ON public.orders (invoice_code, status);

-- ── Partial index for pending wallet topups (admin approval queue) ──
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'wallet_topups') THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_wallet_topups_pending ON public.wallet_topups (created_at DESC) WHERE status = ''pending''';
  END IF;
END $$;

-- ── ANALYZE all affected tables ──
ANALYZE public.nokos_catalog;
ANALYZE public.nokos_orders;
ANALYZE public.wallet_transactions;
ANALYZE public.products;
ANALYZE public.orders;

SELECT 'Final index optimization complete' AS result;
