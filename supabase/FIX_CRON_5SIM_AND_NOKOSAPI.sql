-- ============================================================
-- FIX: Cron 5SIM & NOKOSAPI — pakai pg_net langsung
-- Masalah: cron lama pakai app.settings.service_role_key
--          yang tidak pernah diset → skip setiap jam
-- Solusi: hardcode URL + key langsung di cron command
-- ============================================================

-- ─── Hapus cron lama yang broken ──────────────────────────────────────────
DO $d$
BEGIN
  -- 5SIM crons lama
  BEGIN PERFORM cron.unschedule('nokos-sync-catalog-hourly'); EXCEPTION WHEN OTHERS THEN NULL; END;
  BEGIN PERFORM cron.unschedule('nokos-catalog-sync');        EXCEPTION WHEN OTHERS THEN NULL; END;
  BEGIN PERFORM cron.unschedule('nokos-5sim-sync-hourly');    EXCEPTION WHEN OTHERS THEN NULL; END;
  -- NOKOSAPI crons lama (pakai app.settings juga)
  BEGIN PERFORM cron.unschedule('nokosapi-sync-catalog-hourly'); EXCEPTION WHEN OTHERS THEN NULL; END;
  BEGIN PERFORM cron.unschedule('nokosapi-cron-sync-active-5min'); EXCEPTION WHEN OTHERS THEN NULL; END;
  RAISE NOTICE 'Old cron jobs removed';
END $d$;


-- ─── Cron baru: 5SIM sync — tiap jam :05 ─────────────────────────────────
SELECT cron.schedule(
  'nokos-5sim-sync-hourly',
  '5 * * * *',
  $cron_5sim$
  SELECT net.http_post(
    url     := 'https://cwuyvdujjyflquoksqww.supabase.co/functions/v1/nokos-sync-catalog',
    headers := jsonb_build_object(
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3dXl2ZHVqanlmbHF1b2tzcXd3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDE5NDQ2NCwiZXhwIjoyMDg5NzcwNDY0fQ.t0b3zsnp2AmW_R8rMIZ5dj_t8E6qSnQrvmYuGGZUEfA',
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  );
  $cron_5sim$
);


-- ─── Cron baru: NOKOSAPI sync — tiap jam :07 ─────────────────────────────
SELECT cron.schedule(
  'nokos-nokosapi-sync-hourly',
  '7 * * * *',
  $cron_nokosapi$
  SELECT net.http_post(
    url     := 'https://cwuyvdujjyflquoksqww.supabase.co/functions/v1/nokosapi-sync-catalog',
    headers := jsonb_build_object(
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3dXl2ZHVqanlmbHF1b2tzcXd3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDE5NDQ2NCwiZXhwIjoyMDg5NzcwNDY0fQ.t0b3zsnp2AmW_R8rMIZ5dj_t8E6qSnQrvmYuGGZUEfA',
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  );
  $cron_nokosapi$
);


-- ─── Cron baru: NOKOSAPI active orders sync — tiap 5 menit ───────────────
SELECT cron.schedule(
  'nokos-nokosapi-active-orders',
  '*/5 * * * *',
  $cron_active$
  SELECT net.http_post(
    url     := 'https://cwuyvdujjyflquoksqww.supabase.co/functions/v1/nokosapi-cron-sync-active',
    headers := jsonb_build_object(
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3dXl2ZHVqanlmbHF1b2tzcXd3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDE5NDQ2NCwiZXhwIjoyMDg5NzcwNDY0fQ.t0b3zsnp2AmW_R8rMIZ5dj_t8E6qSnQrvmYuGGZUEfA',
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  );
  $cron_active$
);


-- ─── Verifikasi semua cron aktif ──────────────────────────────────────────
SELECT
  jobname,
  schedule,
  active,
  CASE
    WHEN command LIKE '%nokos-sync-catalog%'     THEN '5SIM price sync'
    WHEN command LIKE '%nokosapi-sync-catalog%'  THEN 'NOKOS.ID price sync'
    WHEN command LIKE '%nokosapi-cron-sync%'     THEN 'NOKOS.ID active orders'
    WHEN command LIKE '%nokos_auto_timeout%'     THEN '5SIM auto refund'
    ELSE 'other'
  END AS description
FROM cron.job
WHERE jobname LIKE '%nokos%'
ORDER BY jobname;
