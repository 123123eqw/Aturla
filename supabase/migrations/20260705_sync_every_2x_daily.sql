-- ============================================================
-- Update cron: 5SIM dan NOKOS.CO.ID sync 2x sehari
-- Schedule: jam 06:00 dan 18:00 WIB (UTC+7 = 23:00 dan 11:00 UTC)
--
--   5SIM       → 0 23,11 * * *  (jam 23:00 dan 11:00 UTC)
--   nokos.co.id → 30 23,11 * * * (30 menit setelah 5SIM)
--
-- Selaras dengan cache TTL 11 jam di Redis.
-- Jalankan di: Supabase Dashboard → SQL Editor
-- ============================================================

-- Hapus cron lama (semua variannya)
DO $d$
BEGIN
  FOR r IN (SELECT jobname FROM cron.job WHERE jobname LIKE '%nokos%' OR jobname LIKE '%5sim%')
  LOOP
    BEGIN PERFORM cron.unschedule(r.jobname); EXCEPTION WHEN OTHERS THEN NULL; END;
  END LOOP;
END $d$;

-- 5SIM sync — jam 06:00 dan 18:00 WIB (23:00 dan 11:00 UTC)
SELECT cron.schedule(
  'nokos-5sim-2x-daily',
  '0 23,11 * * *',
  $sql$
  SELECT net.http_post(
    url     := 'https://cwuyvdujjyflquoksqww.supabase.co/functions/v1/nokos-sync-catalog',
    headers := jsonb_build_object(
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3dXl2ZHVqanlmbHF1b2tzcXd3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDE5NDQ2NCwiZXhwIjoyMDg5NzcwNDY0fQ.t0b3zsnp2AmW_R8rMIZ5dj_t8E6qSnQrvmYuGGZUEfA',
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  );
  $sql$
);

-- NOKOS.CO.ID sync — 30 menit setelah 5SIM
SELECT cron.schedule(
  'nokos-nokosapi-2x-daily',
  '30 23,11 * * *',
  $sql2$
  SELECT net.http_post(
    url     := 'https://cwuyvdujjyflquoksqww.supabase.co/functions/v1/nokosapi-sync-catalog',
    headers := jsonb_build_object(
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3dXl2ZHVqanlmbHF1b2tzcXd3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDE5NDQ2NCwiZXhwIjoyMDg5NzcwNDY0fQ.t0b3zsnp2AmW_R8rMIZ5dj_t8E6qSnQrvmYuGGZUEfA',
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  );
  $sql2$
);

-- Verifikasi
SELECT jobname, schedule, active FROM cron.job WHERE jobname LIKE '%nokos%' ORDER BY jobname;
