-- ============================================================
-- RPCs untuk nokos-get-options edge function
-- Menggantikan paginated REST queries dengan SQL yang efisien
-- ============================================================

-- ─── 1. get_nokos_countries ────────────────────────────────
-- Returns ALL unique country slugs from both providers
CREATE OR REPLACE FUNCTION public.get_nokos_countries()
RETURNS TABLE(country TEXT)
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT DISTINCT country
  FROM nokos_catalog
  WHERE is_active = true AND stock > 0
  UNION
  SELECT DISTINCT country
  FROM nokosapi_catalog
  WHERE is_active = true AND stock > 0
  ORDER BY country;
$$;

GRANT EXECUTE ON FUNCTION public.get_nokos_countries() TO authenticated, anon;

-- ─── 2. get_nokos_services_5sim ────────────────────────────
-- Returns 5SIM services for a country (product, operator, stock, price_idr, rate)
CREATE OR REPLACE FUNCTION public.get_nokos_services_5sim(p_country TEXT)
RETURNS TABLE(product TEXT, operator TEXT, stock INT, price_idr INT, rate NUMERIC)
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT product, operator, stock, price_idr, rate
  FROM nokos_catalog
  WHERE country = p_country
    AND is_active = true
    AND stock > 0
    AND operator <> 'any'
  ORDER BY product, price_idr;
$$;

GRANT EXECUTE ON FUNCTION public.get_nokos_services_5sim(TEXT) TO authenticated, anon;

-- ─── 3. get_nokos_services_nokosapi ───────────────────────
-- Returns NOKOS.CO.ID services for a country (product, server, stock, price_idr)
CREATE OR REPLACE FUNCTION public.get_nokos_services_nokosapi(p_country TEXT)
RETURNS TABLE(product TEXT, server TEXT, stock INT, price_idr INT)
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT product, server, stock, price_idr
  FROM nokosapi_catalog
  WHERE country = p_country
    AND is_active = true
    AND stock > 0
  ORDER BY product, server;
$$;

GRANT EXECUTE ON FUNCTION public.get_nokos_services_nokosapi(TEXT) TO authenticated, anon;

-- ─── 4. get_nokos_operators_combined ──────────────────────
-- Returns operators (5SIM + NOKOS) for a country with totals
CREATE OR REPLACE FUNCTION public.get_nokos_operators_combined(p_country TEXT)
RETURNS TABLE(
  operator_key TEXT,
  total_stock  BIGINT,
  product_count BIGINT,
  provider TEXT
)
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT
    operator           AS operator_key,
    SUM(stock)         AS total_stock,
    COUNT(*)           AS product_count,
    '5sim'             AS provider
  FROM nokos_catalog
  WHERE country = p_country
    AND is_active = true
    AND stock > 0
    AND operator <> 'any'
  GROUP BY operator

  UNION ALL

  SELECT
    'nokos:' || server AS operator_key,
    SUM(stock)         AS total_stock,
    COUNT(*)           AS product_count,
    'nokos'            AS provider
  FROM nokosapi_catalog
  WHERE country = p_country
    AND is_active = true
    AND stock > 0
  GROUP BY server

  ORDER BY product_count DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_nokos_operators_combined(TEXT) TO authenticated, anon;

-- ─── 5. get_nokos_products_nokosapi ───────────────────────
-- Returns products for a country + server from NOKOS.CO.ID
CREATE OR REPLACE FUNCTION public.get_nokos_products_nokosapi(p_country TEXT, p_server TEXT)
RETURNS TABLE(product TEXT, server TEXT, price_idr INT, stock INT)
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT product, server, price_idr, stock
  FROM nokosapi_catalog
  WHERE country = p_country
    AND server = p_server
    AND is_active = true
    AND stock > 0
  ORDER BY price_idr;
$$;

GRANT EXECUTE ON FUNCTION public.get_nokos_products_nokosapi(TEXT, TEXT) TO authenticated, anon;

COMMENT ON FUNCTION public.get_nokos_countries()
  IS 'All unique country slugs from both 5SIM and NOKOS.CO.ID catalogs';
COMMENT ON FUNCTION public.get_nokos_services_5sim(TEXT)
  IS 'All 5SIM services (product+operator+price) for a given country';
COMMENT ON FUNCTION public.get_nokos_services_nokosapi(TEXT)
  IS 'All NOKOS.CO.ID services (product+server+price) for a given country';
