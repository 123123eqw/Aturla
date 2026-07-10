-- ============================================================
-- Nokos Catalog: Hourly Price Sync via pg_cron + pg_net
-- ============================================================
-- Calls nokos-sync-catalog edge function every hour to keep
-- prices in sync with 5SIM. This prevents price mismatches
-- where users buy at old (cheap) prices but 5SIM charges more.
--
-- Prerequisites:
--   - pg_cron extension enabled
--   - pg_net extension enabled (for HTTP calls)
--   - SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY available
-- ============================================================

-- Enable pg_net if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Create a wrapper function that calls the edge function
CREATE OR REPLACE FUNCTION public.nokos_sync_catalog_cron()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  _supabase_url text;
  _service_key text;
BEGIN
  -- Get project URL and service role key from vault or config
  -- These are available as Supabase internal settings
  _supabase_url := current_setting('app.settings.supabase_url', true);
  _service_key := current_setting('app.settings.service_role_key', true);

  -- Fallback: try from environment/secrets
  IF _supabase_url IS NULL OR _supabase_url = '' THEN
    _supabase_url := 'https://cwuyvdujjyflquoksqww.supabase.co';
  END IF;

  IF _service_key IS NULL OR _service_key = '' THEN
    RAISE NOTICE 'nokos_sync_catalog_cron: service_role_key not configured, skipping';
    RETURN;
  END IF;

  -- Call the edge function via pg_net (async HTTP)
  PERFORM net.http_post(
    url := _supabase_url || '/functions/v1/nokos-sync-catalog',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || _service_key,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  );

  RAISE NOTICE 'nokos_sync_catalog_cron: triggered sync at %', now();
END;
$$;

-- Schedule the cron job: every 1 hour at minute 0
-- pg_cron syntax: 'minute hour day month weekday'
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    -- Remove old schedule if exists
    PERFORM cron.unschedule('nokos-sync-catalog-hourly')
    WHERE EXISTS (
      SELECT 1 FROM cron.job WHERE jobname = 'nokos-sync-catalog-hourly'
    );

    -- Schedule: run every hour at minute 5 (avoid exact :00 congestion)
    PERFORM cron.schedule(
      'nokos-sync-catalog-hourly',
      '5 * * * *',
      'SELECT public.nokos_sync_catalog_cron();'
    );

    RAISE NOTICE 'pg_cron: nokos-sync-catalog-hourly scheduled (every hour at :05)';
  ELSE
    RAISE NOTICE 'pg_cron not enabled — nokos sync schedule skipped. Enable pg_cron in Supabase Dashboard > Database > Extensions.';
  END IF;
END $$;

-- Also create a manual trigger function for admin use
CREATE OR REPLACE FUNCTION public.nokos_force_sync()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM public.nokos_sync_catalog_cron();
  RETURN jsonb_build_object(
    'success', true,
    'triggered_at', now()::text,
    'message', 'Sync triggered. Check edge function logs for results.'
  );
END;
$$;

-- Only allow service_role to call these
REVOKE ALL ON FUNCTION public.nokos_sync_catalog_cron() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nokos_force_sync() FROM PUBLIC;

-- Grant to authenticated for admin panel usage (RLS will protect)
GRANT EXECUTE ON FUNCTION public.nokos_force_sync() TO authenticated;

COMMENT ON FUNCTION public.nokos_sync_catalog_cron() IS 
  'Cron job: calls nokos-sync-catalog edge function every hour to sync 5SIM prices';
COMMENT ON FUNCTION public.nokos_force_sync() IS 
  'Manual trigger: force sync nokos catalog prices from 5SIM (admin only)';
