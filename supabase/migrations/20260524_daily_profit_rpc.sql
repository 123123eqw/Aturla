-- ============================================================================
-- RPC: get_daily_profit_chart
-- Return per-day: profit_product, profit_nokos, coins_earned
-- Used by AdminAnalytics chart
-- ============================================================================
CREATE OR REPLACE FUNCTION get_daily_profit_chart(
  p_start timestamptz,
  p_end   timestamptz
)
RETURNS TABLE (
  day             date,
  profit_product  numeric,
  profit_nokos    numeric,
  coins_earned    bigint
)
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  -- Profit produk per hari = revenue - COGS (dari product_variants.cost_price)
  WITH product_profit AS (
    SELECT
      o.created_at::date AS day,
      SUM(
        COALESCE((item->>'price')::numeric, 0) * COALESCE((item->>'quantity')::int, 1)
        - COALESCE(pv.cost_price, 0) * COALESCE((item->>'quantity')::int, 1)
      ) AS profit
    FROM orders o
    CROSS JOIN LATERAL jsonb_array_elements(o.items) AS item
    LEFT JOIN product_variants pv
      ON pv.id = NULLIF(item->>'variant_id', '')::uuid
    WHERE o.status IN ('paid', 'completed')
      AND o.created_at BETWEEN p_start AND p_end
    GROUP BY o.created_at::date
  ),
  -- Profit nokos per hari = price_idr - (price_usd * 16000)
  nokos_profit AS (
    SELECT
      created_at::date AS day,
      SUM(
        COALESCE(price_idr, 0) - COALESCE(price_usd, 0) * 16000
      ) AS profit
    FROM nokos_orders
    WHERE status IN ('FINISHED', 'RECEIVED')
      AND refunded_at IS NULL
      AND created_at BETWEEN p_start AND p_end
    GROUP BY created_at::date
  ),
  -- Coin yang diterima user per hari (type = 'earn' atau 'cashback')
  coins_per_day AS (
    SELECT
      created_at::date AS day,
      SUM(amount)::bigint AS coins
    FROM coin_transactions
    WHERE type IN ('earn', 'cashback', 'bonus')
      AND created_at BETWEEN p_start AND p_end
    GROUP BY created_at::date
  ),
  -- Generate all dates in range
  all_days AS (
    SELECT generate_series(p_start::date, p_end::date, '1 day'::interval)::date AS day
  )
  SELECT
    d.day,
    COALESCE(pp.profit, 0)  AS profit_product,
    COALESCE(np.profit, 0)  AS profit_nokos,
    COALESCE(cp.coins, 0)   AS coins_earned
  FROM all_days d
  LEFT JOIN product_profit pp ON pp.day = d.day
  LEFT JOIN nokos_profit    np ON np.day = d.day
  LEFT JOIN coins_per_day   cp ON cp.day = d.day
  ORDER BY d.day;
$$;

GRANT EXECUTE ON FUNCTION get_daily_profit_chart(timestamptz, timestamptz) TO authenticated;

SELECT 'get_daily_profit_chart RPC created' AS result;
