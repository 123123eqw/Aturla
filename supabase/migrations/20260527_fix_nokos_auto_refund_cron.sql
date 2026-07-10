-- ============================================================
-- FIX: Nokos Auto-Refund Cron Job
-- ============================================================
-- Problem: Orders stuck in PENDING/RECEIVED for hours without auto-refund
-- Root cause: 
--   1. pg_cron job uses current_setting('app.settings.supabase_url') WITHOUT 
--      missing_ok=true, causing ERROR if setting doesn't exist
--   2. No hard timeout — relies on 5SIM's expires_at which can be very long
--   3. Cron job silently fails, no orders get synced/refunded
--
-- Fix:
--   1. Recreate cron job with proper fallback URL
--   2. Add wrapper function with error handling
--   3. Run every 2 minutes instead of 5 (faster detection)
-- ============================================================

-- Create a robust wrapper function for the active order sync cron
CREATE OR REPLACE FUNCTION public.nokos_cron_sync_active_orders()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  _supabase_url text;
  _service_key text;
BEGIN
  -- Get settings with missing_ok=true to avoid ERROR
  _supabase_url := current_setting('app.settings.supabase_url', true);
  _service_key := current_setting('app.settings.service_role_key', true);

  -- Fallback to hardcoded project URL if setting is missing
  IF _supabase_url IS NULL OR _supabase_url = '' THEN
    _supabase_url := 'https://cwuyvdujjyflquoksqww.supabase.co';
  END IF;

  -- If service key is still missing, we can't proceed
  IF _service_key IS NULL OR _service_key = '' THEN
    RAISE WARNING 'nokos_cron_sync_active_orders: service_role_key not configured! Orders will NOT be auto-refunded.';
    RETURN;
  END IF;

  -- Call the edge function via pg_net (async HTTP)
  PERFORM net.http_post(
    url := _supabase_url || '/functions/v1/nokos-cron-sync-active',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || _service_key,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  );

  RAISE NOTICE 'nokos_cron_sync_active_orders: triggered at %', now();
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'nokos_cron_sync_active_orders FAILED: % %', SQLERRM, SQLSTATE;
END;
$$;

-- Revoke public access
REVOKE ALL ON FUNCTION public.nokos_cron_sync_active_orders() FROM PUBLIC;

-- Reschedule the cron job: every 2 minutes (was 5 minutes)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    -- Remove old schedule
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'nokos-sync-active-orders') THEN
      PERFORM cron.unschedule('nokos-sync-active-orders');
    END IF;

    -- Schedule: run every 2 minutes for faster timeout detection
    PERFORM cron.schedule(
      'nokos-sync-active-orders',
      '*/2 * * * *',
      'SELECT public.nokos_cron_sync_active_orders();'
    );

    RAISE NOTICE 'pg_cron: nokos-sync-active-orders rescheduled (every 2 minutes with robust fallback)';
  ELSE
    RAISE WARNING 'pg_cron not enabled — nokos auto-refund will NOT work! Enable pg_cron in Supabase Dashboard.';
  END IF;
END $$;

-- ============================================================
-- IMMEDIATE FIX: Force-timeout all orders stuck > 20 minutes
-- This handles the currently stuck orders shown in the screenshot
-- ============================================================
UPDATE public.nokos_orders
SET 
  status = 'TIMEOUT',
  updated_at = now()
WHERE 
  status IN ('PENDING', 'RECEIVED')
  AND refunded_at IS NULL
  AND otp IS NULL
  AND created_at < now() - INTERVAL '20 minutes';

-- Log how many were fixed
DO $$
DECLARE
  _count integer;
BEGIN
  SELECT count(*) INTO _count
  FROM public.nokos_orders
  WHERE status = 'TIMEOUT'
    AND refunded_at IS NULL
    AND updated_at > now() - INTERVAL '1 minute';
  
  IF _count > 0 THEN
    RAISE NOTICE 'Fixed % stuck orders → TIMEOUT (refund will be triggered by next cron run)', _count;
  END IF;
END $$;

COMMENT ON FUNCTION public.nokos_cron_sync_active_orders() IS 
  'Robust cron wrapper: syncs active nokos orders every 2 min, auto-refunds expired/failed ones. Has fallback URL.';
