-- ============================================================================
-- FIX: get_cogs_for_period & get_daily_profit_chart
-- Problem: CROSS JOIN LATERAL jsonb_array_elements(o.items) fails with 400
-- when o.items is NULL or not a JSONB array.
-- Solution: Add WHERE clause to filter out NULL/non-array items before CROSS JOIN.
-- ============================================================================

-- ── Fix get_cogs_for_period ─────────────────────────────────────────────────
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
    AND o.created_at BETWEEN p_start AND p_end
    AND o.items IS NOT NULL
    AND jsonb_typeof(o.items) = 'array'
    AND jsonb_array_length(o.items) > 0;
$$;

-- ── Fix get_daily_profit_chart ──────────────────────────────────────────────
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
      AND o.items IS NOT NULL
      AND jsonb_typeof(o.items) = 'array'
      AND jsonb_array_length(o.items) > 0
    GROUP BY o.created_at::date
  ),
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
  coins_per_day AS (
    SELECT
      created_at::date AS day,
      SUM(amount)::bigint AS coins
    FROM coin_transactions
    WHERE type IN ('earn', 'cashback', 'bonus')
      AND created_at BETWEEN p_start AND p_end
    GROUP BY created_at::date
  ),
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

SELECT 'Analytics RPCs fixed — NULL items handled' AS result;
