-- ============================================================================
-- MIGRATION: Affiliate leaderboard materialised view + scheduled refresh
-- Date: 2026-05-18
--
-- Replaces the 3-query JS join in src/pages/AffiliateLeaderboard.tsx with a
-- single read against `affiliate_leaderboard_mv`. Refresh runs hourly via
-- pg_cron (best-effort — the migration tolerates pg_cron not being enabled).
--
-- Idempotent: uses CREATE MATERIALIZED VIEW IF NOT EXISTS, CREATE OR REPLACE
-- for any companion functions.
-- ============================================================================

CREATE MATERIALIZED VIEW IF NOT EXISTS public.affiliate_leaderboard_mv AS
WITH agg AS (
  SELECT
    v.affiliate_user_id      AS user_id,
    p.email,
    p.name,
    p.avatar_url,
    COUNT(c.id) FILTER (WHERE c.status IN ('approved', 'paid')) AS sales_count,
    COALESCE(SUM(c.amount) FILTER (WHERE c.status IN ('approved', 'paid')), 0) AS total_earnings,
    COUNT(c.id) FILTER (WHERE c.status = 'pending') AS pending_count,
    COALESCE(SUM(c.amount) FILTER (WHERE c.status = 'pending'), 0) AS pending_earnings
  FROM   public.vouchers v
  JOIN   public.profiles p ON p.id = v.affiliate_user_id
  LEFT   JOIN public.commissions c ON c.voucher_code = v.code
  WHERE  v.affiliate_user_id IS NOT NULL
  GROUP  BY v.affiliate_user_id, p.email, p.name, p.avatar_url
)
SELECT user_id, email, name, avatar_url, sales_count, total_earnings,
       pending_count, pending_earnings
FROM   agg
ORDER  BY total_earnings DESC, sales_count DESC;

-- A unique index on user_id allows REFRESH MATERIALIZED VIEW CONCURRENTLY,
-- which avoids long ACCESS EXCLUSIVE locks during refresh.
CREATE UNIQUE INDEX IF NOT EXISTS idx_affiliate_leaderboard_mv_user
  ON public.affiliate_leaderboard_mv (user_id);

CREATE INDEX IF NOT EXISTS idx_affiliate_leaderboard_mv_earnings
  ON public.affiliate_leaderboard_mv (total_earnings DESC);

-- Anon should be able to read the public leaderboard subset (email is masked
-- on the client). Granting SELECT on a MV does not bypass RLS on the base
-- tables — it just exposes the snapshotted rows.
GRANT SELECT ON public.affiliate_leaderboard_mv TO anon, authenticated;

-- Convenience RPC: one round-trip + one set of params.
CREATE OR REPLACE FUNCTION public.get_affiliate_leaderboard(p_limit int DEFAULT 10)
RETURNS TABLE (
  user_id          uuid,
  email            text,
  name             text,
  avatar_url       text,
  sales_count      bigint,
  total_earnings   numeric
)
LANGUAGE sql STABLE AS $$
  SELECT user_id, email, name, avatar_url, sales_count, total_earnings
  FROM   public.affiliate_leaderboard_mv
  ORDER  BY total_earnings DESC, sales_count DESC
  LIMIT  GREATEST(LEAST(COALESCE(p_limit, 10), 100), 1);
$$;

REVOKE ALL ON FUNCTION public.get_affiliate_leaderboard(int) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.get_affiliate_leaderboard(int) TO anon, authenticated, service_role;

-- Refresh helper — also invokable manually after a payout sweep.
CREATE OR REPLACE FUNCTION public.refresh_affiliate_leaderboard()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  -- CONCURRENTLY requires the unique index above and the prior population pass.
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.affiliate_leaderboard_mv;
EXCEPTION WHEN feature_not_supported THEN
  -- Cluster doesn't support CONCURRENTLY — fall back.
  REFRESH MATERIALIZED VIEW public.affiliate_leaderboard_mv;
END
$$;

REVOKE ALL ON FUNCTION public.refresh_affiliate_leaderboard() FROM PUBLIC;

-- Schedule hourly refresh via pg_cron when available.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    -- Drop any prior schedule with the same name, then re-add.
    PERFORM cron.unschedule('refresh-affiliate-leaderboard')
    WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-affiliate-leaderboard');

    PERFORM cron.schedule(
      'refresh-affiliate-leaderboard',
      '0 * * * *',
      $$SELECT public.refresh_affiliate_leaderboard()$$
    );
  ELSE
    RAISE NOTICE 'pg_cron not enabled — refresh schedule skipped. Refresh the MV manually or wire your own cron.';
  END IF;
END $$;

-- First population pass.
REFRESH MATERIALIZED VIEW public.affiliate_leaderboard_mv;

SELECT 'affiliate_leaderboard_mv installed' AS result;
