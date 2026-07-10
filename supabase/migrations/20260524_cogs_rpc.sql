-- ============================================================================
-- RPC: get_cogs_for_orders
-- Hitung COGS langsung dari orders.items JSONB + product_variants.cost_price
-- Dipakai sebagai fallback jika order_items kosong
-- ============================================================================
CREATE OR REPLACE FUNCTION get_cogs_for_period(
  p_start timestamptz,
  p_end   timestamptz
)
RETURNS NUMERIC
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT COALESCE(SUM(
    COALESCE(pv.cost_price, 0) * COALESCE((item->>'quantity')::INTEGER, 1)
  ), 0)
  FROM orders o
  CROSS JOIN LATERAL jsonb_array_elements(o.items) AS item
  LEFT JOIN product_variants pv
    ON pv.id = NULLIF(item->>'variant_id', '')::UUID
  WHERE o.status IN ('paid', 'completed')
    AND o.created_at BETWEEN p_start AND p_end;
$$;

GRANT EXECUTE ON FUNCTION get_cogs_for_period(timestamptz, timestamptz) TO authenticated;

SELECT 'get_cogs_for_period RPC created' AS result;
