-- ============================================================
-- FIX DISK IO: Reduce nokos sync frequency from every 1 min to every 2 hours
-- This is the #1 cause of disk IO exhaustion
-- ============================================================

-- Step 1: Check current cron schedule
SELECT jobid, schedule, command, jobname 
FROM cron.job 
WHERE command LIKE '%nokos%' OR jobname LIKE '%nokos%';

-- Step 2: Update cron to run every 2 hours instead of every minute
-- (Replace the jobid/jobname from Step 1 results)
-- Option A: If using function call
SELECT cron.unschedule('nokos-sync'); -- adjust name from Step 1
SELECT cron.schedule(
  'nokos-sync',
  '0 */2 * * *',  -- Every 2 hours (was likely */1 * * * * = every minute)
  $$SELECT public.nokos_cron_sync_via_edge()$$
);

-- Step 3: Clean up old cron run details (these accumulate and waste IO)
DELETE FROM cron.job_run_details 
WHERE end_time < NOW() - INTERVAL '24 hours';

-- Step 4: Verify the new schedule
SELECT jobid, schedule, command, jobname FROM cron.job WHERE command LIKE '%nokos%';

-- ============================================================
-- OPTIONAL: Reduce realtime subscription overhead
-- If you don't need realtime on nokos_catalog, disable it:
-- ============================================================
-- ALTER PUBLICATION supabase_realtime DROP TABLE nokos_catalog;
