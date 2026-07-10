-- ============================================================
-- Migration: Search Analytics & CRO Optimization
-- Date: 2026-06-03
-- Purpose: Track search queries, failed searches, and user
--          behavior for conversion rate optimization.
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. SEARCH ANALYTICS TABLE
-- Track what users search for — especially zero-result queries
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS search_analytics (
  id           UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  query        TEXT NOT NULL,
  results_count INTEGER DEFAULT 0,
  user_id      UUID REFERENCES profiles(id) ON DELETE SET NULL,
  session_id   TEXT,
  page         TEXT DEFAULT 'products',  -- products, nokos, games, etc.
  clicked_slug TEXT,    -- if user clicked a result, which one
  converted    BOOLEAN DEFAULT false,    -- did they buy after search
  locale       TEXT DEFAULT 'id',
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_analytics_query ON search_analytics(query);
CREATE INDEX IF NOT EXISTS idx_search_analytics_results_count ON search_analytics(results_count);
CREATE INDEX IF NOT EXISTS idx_search_analytics_created_at ON search_analytics(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_search_zero_results ON search_analytics(query, created_at DESC)
  WHERE results_count = 0;

-- ────────────────────────────────────────────────────────────
-- 2. CONVERSION FUNNEL TABLE
-- Track drop-off points in the purchase journey
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS funnel_events (
  id         UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  event_name TEXT NOT NULL,
  -- events: product_view, variant_select, add_to_cart, checkout_start,
  --         payment_select, payment_submit, order_created, order_paid
  user_id    UUID REFERENCES profiles(id) ON DELETE SET NULL,
  session_id TEXT,
  product_slug TEXT,
  variant_id UUID,
  order_id   UUID,
  amount     NUMERIC(12,2),
  locale     TEXT DEFAULT 'id',
  metadata   JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_funnel_event_name ON funnel_events(event_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_funnel_user_id ON funnel_events(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_funnel_session ON funnel_events(session_id, event_name);

-- ────────────────────────────────────────────────────────────
-- 3. RLS: Only admin can read analytics data
-- ────────────────────────────────────────────────────────────
ALTER TABLE search_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE funnel_events ENABLE ROW LEVEL SECURITY;

-- Anyone can insert (for tracking)
DROP POLICY IF EXISTS "Allow insert search analytics" ON search_analytics;
CREATE POLICY "Allow insert search analytics" ON search_analytics
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Admin read search analytics" ON search_analytics;
CREATE POLICY "Admin read search analytics" ON search_analytics
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

DROP POLICY IF EXISTS "Allow insert funnel" ON funnel_events;
CREATE POLICY "Allow insert funnel" ON funnel_events
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Admin read funnel" ON funnel_events;
CREATE POLICY "Admin read funnel" ON funnel_events
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- ────────────────────────────────────────────────────────────
-- 4. RPC: Get zero-result searches (high-value for product decisions)
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION get_zero_result_searches(
  p_days INTEGER DEFAULT 7,
  p_limit INTEGER DEFAULT 20
)
RETURNS TABLE(
  query TEXT,
  search_count BIGINT,
  last_searched TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    sa.query,
    COUNT(*) as search_count,
    MAX(sa.created_at) as last_searched
  FROM search_analytics sa
  WHERE sa.results_count = 0
    AND sa.created_at >= NOW() - (p_days || ' days')::INTERVAL
  GROUP BY sa.query
  ORDER BY search_count DESC, last_searched DESC
  LIMIT p_limit;
END;
$$;

GRANT EXECUTE ON FUNCTION get_zero_result_searches TO authenticated;

-- ────────────────────────────────────────────────────────────
-- 5. RPC: Get popular searches
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION get_popular_searches(
  p_days INTEGER DEFAULT 7,
  p_limit INTEGER DEFAULT 20
)
RETURNS TABLE(
  query TEXT,
  search_count BIGINT,
  avg_results NUMERIC,
  last_searched TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    sa.query,
    COUNT(*) as search_count,
    AVG(sa.results_count)::NUMERIC(10,1) as avg_results,
    MAX(sa.created_at) as last_searched
  FROM search_analytics sa
  WHERE sa.created_at >= NOW() - (p_days || ' days')::INTERVAL
    AND LENGTH(sa.query) >= 2
  GROUP BY sa.query
  ORDER BY search_count DESC
  LIMIT p_limit;
END;
$$;

GRANT EXECUTE ON FUNCTION get_popular_searches TO authenticated;

-- ────────────────────────────────────────────────────────────
-- 6. RPC: Funnel analysis - conversion rates per step
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION get_funnel_conversion_rates(
  p_days INTEGER DEFAULT 7
)
RETURNS TABLE(
  event_name TEXT,
  total_count BIGINT,
  unique_sessions BIGINT,
  conversion_from_view NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_views BIGINT;
BEGIN
  -- Get product views for denominator
  SELECT COUNT(DISTINCT session_id) INTO v_views
  FROM funnel_events
  WHERE event_name = 'product_view'
    AND created_at >= NOW() - (p_days || ' days')::INTERVAL;

  IF v_views = 0 THEN v_views = 1; END IF;

  RETURN QUERY
  SELECT
    fe.event_name,
    COUNT(*) as total_count,
    COUNT(DISTINCT fe.session_id) as unique_sessions,
    ROUND((COUNT(DISTINCT fe.session_id)::NUMERIC / v_views) * 100, 2) as conversion_from_view
  FROM funnel_events fe
  WHERE fe.created_at >= NOW() - (p_days || ' days')::INTERVAL
  GROUP BY fe.event_name
  ORDER BY
    CASE fe.event_name
      WHEN 'product_view' THEN 1
      WHEN 'variant_select' THEN 2
      WHEN 'add_to_cart' THEN 3
      WHEN 'checkout_start' THEN 4
      WHEN 'payment_select' THEN 5
      WHEN 'payment_submit' THEN 6
      WHEN 'order_created' THEN 7
      WHEN 'order_paid' THEN 8
      ELSE 9
    END;
END;
$$;

GRANT EXECUTE ON FUNCTION get_funnel_conversion_rates TO authenticated;

-- ────────────────────────────────────────────────────────────
-- 7. CLEANUP: Auto-delete old analytics (keep 90 days)
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION cleanup_old_analytics()
RETURNS void AS $$
BEGIN
  DELETE FROM search_analytics WHERE created_at < NOW() - INTERVAL '90 days';
  DELETE FROM funnel_events WHERE created_at < NOW() - INTERVAL '90 days';
END;
$$ LANGUAGE plpgsql;

-- ────────────────────────────────────────────────────────────
-- 8. PRODUCTS: Add missing SEO fields
-- These help AI understand product context better
-- ────────────────────────────────────────────────────────────
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS seo_title TEXT,
  ADD COLUMN IF NOT EXISTS seo_description TEXT,
  ADD COLUMN IF NOT EXISTS seo_keywords TEXT[],
  ADD COLUMN IF NOT EXISTS canonical_url TEXT,
  ADD COLUMN IF NOT EXISTS structured_data JSONB,
  ADD COLUMN IF NOT EXISTS search_volume INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ai_description TEXT; -- Rich description for AI citation

-- Index for SEO queries
CREATE INDEX IF NOT EXISTS idx_products_search_volume
  ON products(search_volume DESC)
  WHERE is_active = true AND search_volume > 0;

-- ────────────────────────────────────────────────────────────
-- 9. Add search vector for full-text search on products
-- ────────────────────────────────────────────────────────────
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS search_vector tsvector;

-- Create GIN index for fast full-text search
CREATE INDEX IF NOT EXISTS idx_products_search_vector
  ON products USING gin(search_vector);

-- Function to update search vector
CREATE OR REPLACE FUNCTION update_product_search_vector()
RETURNS TRIGGER AS $$
BEGIN
  NEW.search_vector :=
    to_tsvector('indonesian',
      COALESCE(NEW.name, '') || ' ' ||
      COALESCE(NEW.category, '') || ' ' ||
      COALESCE(NEW.description, '') || ' ' ||
      COALESCE(array_to_string(NEW.seo_keywords, ' '), '')
    );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_product_search_vector_trigger ON products;
CREATE TRIGGER update_product_search_vector_trigger
  BEFORE INSERT OR UPDATE ON products
  FOR EACH ROW
  EXECUTE FUNCTION update_product_search_vector();

-- Backfill existing products
UPDATE products SET
  search_vector = to_tsvector('indonesian',
    COALESCE(name, '') || ' ' ||
    COALESCE(category, '') || ' ' ||
    COALESCE(description, '')
  );

-- ────────────────────────────────────────────────────────────
-- 10. RPC: Full-text product search with analytics tracking
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION search_products_with_tracking(
  p_query TEXT,
  p_page TEXT DEFAULT 'products',
  p_user_id UUID DEFAULT NULL,
  p_session_id TEXT DEFAULT NULL,
  p_locale TEXT DEFAULT 'id',
  p_limit INTEGER DEFAULT 20
)
RETURNS TABLE(
  id UUID,
  slug TEXT,
  name TEXT,
  category TEXT,
  description TEXT,
  price NUMERIC,
  original_price NUMERIC,
  logo TEXT,
  is_active BOOLEAN,
  rank REAL
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_results_count INTEGER;
  v_tsquery tsquery;
BEGIN
  -- Build tsquery safely
  BEGIN
    v_tsquery := plainto_tsquery('indonesian', p_query);
  EXCEPTION WHEN OTHERS THEN
    v_tsquery := plainto_tsquery('simple', p_query);
  END;

  -- Get results
  CREATE TEMP TABLE _search_results ON COMMIT DROP AS
  SELECT
    p.id, p.slug, p.name, p.category, p.description,
    p.price, p.original_price, p.logo, p.is_active,
    COALESCE(ts_rank(p.search_vector, v_tsquery), 0) as rank
  FROM products p
  WHERE p.is_active = true
    AND (
      p.search_vector @@ v_tsquery
      OR p.name ILIKE '%' || p_query || '%'
      OR p.category ILIKE '%' || p_query || '%'
    )
  ORDER BY rank DESC, p.sort_order ASC
  LIMIT p_limit;

  GET DIAGNOSTICS v_results_count = ROW_COUNT;

  -- Track the search
  INSERT INTO search_analytics(query, results_count, user_id, session_id, page, locale)
  VALUES(p_query, v_results_count, p_user_id, p_session_id, p_page, p_locale);

  -- Return results
  RETURN QUERY SELECT * FROM _search_results;
END;
$$;

GRANT EXECUTE ON FUNCTION search_products_with_tracking TO anon, authenticated;

COMMENT ON TABLE search_analytics IS 'Tracks user search queries for product discovery and zero-result analysis. Used by admin dashboard to identify missing products.';
COMMENT ON TABLE funnel_events IS 'Tracks conversion funnel events from product view to order paid. Used for CRO optimization.';
