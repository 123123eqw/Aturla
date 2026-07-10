-- ============================================================
-- get_nokos_apps RPC
-- Returns all unique app/product slugs from both 5SIM and NOKOS.CO.ID
-- Used by /nokos order widget "Pilih Aplikasi" dropdown.
-- Mirrors what the nokos-get-options edge function does in mode='apps',
-- but callable directly from the client (works in dev where the edge
-- function CORS preflight fails).
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_nokos_apps()
RETURNS TABLE(product TEXT)
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT DISTINCT product
  FROM nokos_catalog
  WHERE is_active = true AND stock > 0
  UNION
  SELECT DISTINCT product
  FROM nokosapi_catalog
  WHERE is_active = true AND stock > 0
  ORDER BY product;
$$;

GRANT EXECUTE ON FUNCTION public.get_nokos_apps() TO authenticated, anon;

COMMENT ON FUNCTION public.get_nokos_apps()
  IS 'All unique app/product slugs from both 5SIM and NOKOS.CO.ID catalogs';
