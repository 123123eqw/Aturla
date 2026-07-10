-- ============================================================
-- FIX Nokos Cron — FINAL (Juni 2026)
-- ============================================================
-- MASALAH: Cron jobs nokos gagal sync karena:
--   1. app.settings.service_role_key TIDAK PERNAH di-set
--      → current_setting() return NULL → Authorization header kosong
--   2. FIX_CRON_5SIM_AND_NOKOSAPI.sql hardcode JWT yang bisa expired
--      atau invalid setelah service_role key di-rotate
--   3. pg_cron / pg_net mungkin tidak enabled
--
-- SOLUSI:
--   Step A: Set app.settings SEKALI di database level
--   Step B: Semua cron jobs pakai current_setting() (single source of truth)
--   Step C: Kalau service_role key berubah, cukup update setting,
--           tidak perlu edit setiap cron job
-- ============================================================

-- ═══════════════════════════════════════════════════════════
-- BAGIAN 1: DIAGNOSA — jalankan dulu untuk lihat status
-- ═══════════════════════════════════════════════════════════

-- 1a. Cek apakah pg_cron extension enabled
SELECT extname, extversion 
FROM pg_extension 
WHERE extname IN ('pg_cron', 'pg_net', 'http');

-- 1b. Cek semua cron jobs terkait nokos
SELECT
  jobid,
  jobname,
  schedule,
  active,
  database,
  username,
  CASE WHEN command LIKE '%net.http_post%' THEN 'pg_net HTTP call' ELSE 'SQL' END AS type,
  LEFT(command, 200) AS command_preview
FROM cron.job
WHERE jobname LIKE '%nokos%' OR jobname LIKE '%5sim%'
ORDER BY jobname;

-- 1b-2. Cek history eksekusi cron (last run / next run)
SELECT
  jobid,
  runid,
  job_pid,
  database,
  username,
  command,
  status,
  return_message,
  start_time AS last_run,
  end_time
FROM cron.job_run_details
WHERE jobid IN (
  SELECT jobid FROM cron.job
  WHERE jobname LIKE '%nokos%' OR jobname LIKE '%5sim%'
)
ORDER BY start_time DESC
LIMIT 20;

-- 1c. Cek apakah app.settings sudah pernah di-set
SELECT 
  current_setting('app.settings.supabase_url', true) AS supabase_url_set,
  CASE 
    WHEN current_setting('app.settings.service_role_key', true) IS NOT NULL 
    THEN 'SET (length: ' || length(current_setting('app.settings.service_role_key', true)) || ' chars)'
    ELSE 'NOT SET — INI MASALAHNYA!'
  END AS service_role_key_status;

-- 1d. Cek status sync terakhir dari nokosapi_catalog
SELECT 
  'nokosapi_catalog' AS tabel,
  COUNT(*) AS total_rows,
  COUNT(*) FILTER (WHERE is_active) AS active_rows,
  COUNT(*) FILTER (WHERE stock > 0) AS in_stock,
  MAX(synced_at) AS last_synced,
  EXTRACT(EPOCH FROM (NOW() - MAX(synced_at)))/3600 AS hours_since_last_sync
FROM nokosapi_catalog
UNION ALL
SELECT 
  'nokos_catalog' AS tabel,
  COUNT(*) AS total_rows,
  COUNT(*) FILTER (WHERE is_active) AS active_rows,
  COUNT(*) FILTER (WHERE stock > 0) AS in_stock,
  MAX(synced_at) AS last_synced,
  EXTRACT(EPOCH FROM (NOW() - MAX(synced_at)))/3600 AS hours_since_last_sync
FROM nokos_catalog;

-- 1e. Cek apakah ada data di nokosapi_catalog sama sekali
SELECT 
  CASE 
    WHEN COUNT(*) = 0 THEN '❌ KOSONG — sync belum pernah jalan!'
    WHEN MAX(synced_at) < NOW() - INTERVAL '6 hours' THEN '⚠️  Data STALE — sync terakhir > 6 jam lalu'
    ELSE '✅ Data FRESH'
  END AS status,
  COUNT(*) AS total_rows,
  MAX(synced_at) AS last_synced
FROM nokosapi_catalog;


-- ═══════════════════════════════════════════════════════════
-- BAGIAN 2: PERBAIKAN — jalankan setelah diagnosis
-- ═══════════════════════════════════════════════════════════

-- ⚠️  SEBELUM JALANKAN BAGIAN 2:
--    1. Buka Supabase Dashboard → Project Settings → API
--    2. Copy "service_role key" (bukan anon key!)
--    3. Ganti 'YOUR_SERVICE_ROLE_KEY_HERE' di bawah dengan key asli
--    4. Ganti URL jika project Supabase berbeda

-- ─── Step 2a: Set app.settings di database level ─────────────────
-- Ini adalah SINGLE SOURCE OF TRUTH untuk semua cron jobs.
-- Cukup update di sini kalau key berubah, tidak perlu edit tiap cron.

ALTER DATABASE postgres SET app.settings.supabase_url = 'https://cwuyvdujjyflquoksqww.supabase.co';

-- ⚠️ GANTI dengan service_role key yang valid dari Supabase Dashboard!
ALTER DATABASE postgres SET app.settings.service_role_key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3dXl2ZHVqanlmbHF1b2tzcXd3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDE5NDQ2NCwiZXhwIjoyMDg5NzcwNDY0fQ.t0b3zsnp2AmW_R8rMIZ5dj_t8E6qSnQrvmYuGGZUEfA';

-- Reload config agar setting langsung aktif
SELECT pg_reload_conf();

-- Verifikasi setting sudah tersimpan
SELECT 
  current_setting('app.settings.supabase_url', true) AS url,
  CASE 
    WHEN current_setting('app.settings.service_role_key', true) IS NOT NULL
    THEN '✅ service_role_key SET (' || length(current_setting('app.settings.service_role_key', true)) || ' chars)'
    ELSE '❌ MASIH KOSONG — ganti placeholder dan jalankan lagi!'
  END AS key_status;


-- ─── Step 2b: HAPUS SEMUA cron jobs lama (bersihkan) ──────────────

DO $cleanup$
DECLARE
  r RECORD;
BEGIN
  FOR r IN 
    SELECT jobname FROM cron.job 
    WHERE jobname LIKE '%nokos%' OR jobname LIKE '%5sim%'
  LOOP
    BEGIN
      PERFORM cron.unschedule(r.jobname);
      RAISE NOTICE '✅ Unscheduled: %', r.jobname;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE '⚠️  Could not unschedule %: %', r.jobname, SQLERRM;
    END;
  END LOOP;
END $cleanup$;


-- ─── Step 2c: Jadwalkan ulang SEMUA cron jobs ─────────────────────
-- Menggunakan current_setting() → single source of truth
-- Kalau service_role key berubah, cukup update ALTER DATABASE di Step 2a

-- Pastikan pg_net extension enabled
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Cron 1: 5SIM price sync — tiap jam menit :05
SELECT cron.schedule(
  'nokos-5sim-sync-hourly',
  '5 * * * *',
  $cron_5sim$
  SELECT net.http_post(
    url     := current_setting('app.settings.supabase_url') || '/functions/v1/nokos-sync-catalog',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 300000
  );
  $cron_5sim$
);

-- Cron 2: NOKOS.CO.ID price sync — tiap jam menit :07 (offset 2 menit dari 5SIM)
SELECT cron.schedule(
  'nokos-nokosapi-sync-hourly',
  '7 * * * *',
  $cron_nokosapi$
  SELECT net.http_post(
    url     := current_setting('app.settings.supabase_url') || '/functions/v1/nokosapi-sync-catalog',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 300000
  );
  $cron_nokosapi$
);

-- Cron 3: NOKOS.CO.ID active orders sync — tiap 5 menit
SELECT cron.schedule(
  'nokos-nokosapi-active-orders',
  '*/5 * * * *',
  $cron_active$
  SELECT net.http_post(
    url     := current_setting('app.settings.supabase_url') || '/functions/v1/nokosapi-cron-sync-active',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $cron_active$
);

-- Cron 4: 5SIM auto-refund expired orders — tiap 5 menit
SELECT cron.schedule(
  'nokos-5sim-auto-refund',
  '*/5 * * * *',
  $cron_refund$
  SELECT net.http_post(
    url     := current_setting('app.settings.supabase_url') || '/functions/v1/nokos-cron-sync-active',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $cron_refund$
);


-- ═══════════════════════════════════════════════════════════
-- BAGIAN 3: VERIFIKASI — jalankan setelah perbaikan
-- ═══════════════════════════════════════════════════════════

-- 3a. Daftar cron jobs yang sudah dijadwalkan
SELECT
  jobname,
  schedule,
  active,
  CASE
    WHEN command LIKE '%nokos-sync-catalog%'     THEN '5SIM price sync'
    WHEN command LIKE '%nokosapi-sync-catalog%'  THEN 'NOKOS.CO.ID price sync'
    WHEN command LIKE '%nokosapi-cron-sync%'     THEN 'NOKOS.CO.ID active orders'
    WHEN command LIKE '%nokos-cron-sync-active%' THEN '5SIM auto refund'
    ELSE 'other'
  END AS description,
  CASE
    WHEN command LIKE '%current_setting%' THEN '✅ Dynamic (current_setting)'
    WHEN command LIKE '%eyJ%' THEN '⚠️  Hardcoded JWT (akan expired)'
    ELSE '❓ Unknown'
  END AS auth_method
FROM cron.job
WHERE jobname LIKE '%nokos%'
ORDER BY jobname;

-- 3b. Test langsung: panggil Edge Function dari SQL
-- (Harus return HTTP 200 jika semua berfungsi)
DO $test$
DECLARE
  req_id BIGINT;
BEGIN
  SELECT net.http_post(
    url     := current_setting('app.settings.supabase_url') || '/functions/v1/nokosapi-sync-catalog',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 300000
  ) INTO req_id;
  
  RAISE NOTICE '✅ Test request sent! net.http_post request_id: %', req_id;
  RAISE NOTICE '⏳ Tunggu ~30 detik, lalu cek hasilnya:';
  RAISE NOTICE '   SELECT * FROM net.http_response WHERE id = %;', req_id;
END $test$;

-- 3c. Cek response dari test di atas (jalankan setelah ~30 detik)
-- SELECT 
--   status_code,
--   content,
--   error_msg
-- FROM net.http_response 
-- WHERE id = <request_id dari output di atas>;

-- ═══════════════════════════════════════════════════════════
-- PANDUAN: Kalau service_role key berubah di masa depan
-- ═══════════════════════════════════════════════════════════
-- 
-- Cukup jalankan 1 perintah ini (tidak perlu edit cron jobs):
--
--   ALTER DATABASE postgres SET app.settings.service_role_key = 'KUNCI_BARU';
--   SELECT pg_reload_conf();
--
-- Semua cron jobs otomatis pakai kunci baru karena mereka
-- membaca dari current_setting('app.settings.service_role_key').
-- ═══════════════════════════════════════════════════════════
