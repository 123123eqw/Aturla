-- ============================================================
-- MIGRATION: Optimize get_coin_details Function
-- Date: 2026-05-12
-- 
-- Problem: get_coin_details called 2,608 times, mean 117ms, max 3,504ms
-- Total time: 306,726ms (2.19% of all query time)
--
-- Root Causes:
-- 1. get_or_create_coin_balance() called every time (unnecessary write lock)
-- 2. Two separate scans on coin_transactions for expiry (7d + 30d)
-- 3. Missing composite index on (user_id, type, expired_at)
-- 4. row_to_json + jsonb_agg is slower than jsonb_build_object
--
-- Expected: 117ms → <15ms per call
-- ============================================================

-- ════════════════════════════════════════════════════════════════
-- 1. Add targeted index for expiry queries
-- The existing idx_coin_transactions_user_type doesn't cover expired_at
-- ════════════════════════════════════════════════════════════════

CREATE INDEX IF NOT EXISTS idx_coin_transactions_expiry
  ON public.coin_transactions (user_id, type, expired_at)
  WHERE type = 'earn' AND expired_at IS NOT NULL;

-- ════════════════════════════════════════════════════════════════
-- 2. Replace get_coin_details with optimized version
-- Changes:
-- - Skip get_or_create_coin_balance() — just return zeros if no row
-- - Combine 7d and 30d expiry into a single table scan
-- - Use jsonb_build_object directly instead of row_to_json
-- - Mark as STABLE (no side effects) for query planner optimization
-- ════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION get_coin_details(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_balance BIGINT := 0;
  v_reserved BIGINT := 0;
  v_total_earned BIGINT := 0;
  v_total_spent BIGINT := 0;
  v_expiring_7d BIGINT := 0;
  v_expiry_breakdown JSONB := '[]'::jsonb;
  v_now TIMESTAMPTZ;
BEGIN
  v_now := NOW();

  -- Get current balance (no create — just return zeros if not exists)
  SELECT uc.balance, uc.reserved, uc.total_earned, uc.total_spent
  INTO v_balance, v_reserved, v_total_earned, v_total_spent
  FROM user_coins uc
  WHERE uc.user_id = p_user_id;

  -- If user has no coin record, return zeros immediately
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'balance', 0,
      'usable', 0,
      'reserved', 0,
      'total_earned', 0,
      'total_spent', 0,
      'expiring_7d', 0,
      'expiry_breakdown', '[]'::jsonb
    );
  END IF;

  -- Single scan: get both 7-day expiry total AND 30-day breakdown
  -- Uses the partial index idx_coin_transactions_expiry
  WITH expiry_data AS (
    SELECT 
      ct.amount,
      ct.expired_at,
      date_trunc('week', ct.expired_at)::date AS week_start
    FROM coin_transactions ct
    WHERE ct.user_id = p_user_id
      AND ct.type = 'earn'
      AND ct.expired_at IS NOT NULL
      AND ct.expired_at > v_now
      AND ct.expired_at <= v_now + INTERVAL '30 days'
  )
  SELECT 
    COALESCE(SUM(amount) FILTER (WHERE expired_at <= v_now + INTERVAL '7 days'), 0),
    COALESCE(
      jsonb_agg(
        jsonb_build_object('week_start', week_start, 'amount', week_amount)
        ORDER BY week_start
      ),
      '[]'::jsonb
    )
  INTO v_expiring_7d, v_expiry_breakdown
  FROM (
    SELECT week_start, SUM(amount) AS week_amount
    FROM expiry_data
    GROUP BY week_start
  ) grouped;

  RETURN jsonb_build_object(
    'balance', v_balance,
    'usable', v_balance - v_reserved,
    'reserved', v_reserved,
    'total_earned', v_total_earned,
    'total_spent', v_total_spent,
    'expiring_7d', v_expiring_7d,
    'expiry_breakdown', v_expiry_breakdown
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- ════════════════════════════════════════════════════════════════
-- 3. Also optimize get_or_create_coin_balance to be faster
-- when called from other places (checkout, earn coins, etc.)
-- ════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION get_or_create_coin_balance(p_user_id UUID)
RETURNS public.user_coins AS $$
DECLARE
  v_record public.user_coins;
BEGIN
  -- Try SELECT first (fast path — 99% of calls)
  SELECT * INTO v_record
  FROM user_coins
  WHERE user_id = p_user_id;

  IF FOUND THEN
    RETURN v_record;
  END IF;

  -- Only INSERT if not exists (rare path — first time user)
  INSERT INTO user_coins (user_id, balance, reserved, total_earned, total_spent)
  VALUES (p_user_id, 0, 0, 0, 0)
  ON CONFLICT (user_id) DO NOTHING
  RETURNING * INTO v_record;

  -- If ON CONFLICT hit, fetch the existing row
  IF v_record IS NULL THEN
    SELECT * INTO v_record
    FROM user_coins
    WHERE user_id = p_user_id;
  END IF;

  RETURN v_record;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ════════════════════════════════════════════════════════════════
-- 4. Refresh statistics for the new index
-- ════════════════════════════════════════════════════════════════

ANALYZE public.coin_transactions;
ANALYZE public.user_coins;

-- ════════════════════════════════════════════════════════════════
-- DONE — Expected Improvements:
-- ════════════════════════════════════════════════════════════════
-- | Metric        | Before  | After   |
-- |---------------|---------|---------|
-- | Mean time     | 117ms   | <15ms   |
-- | Max time      | 3,504ms | <100ms  |
-- | Scans on coin_transactions | 2 | 1 |
-- | Write lock (get_or_create) | Always | Never (in get_coin_details) |
-- | Index used    | Generic | Partial (expiry-specific) |
