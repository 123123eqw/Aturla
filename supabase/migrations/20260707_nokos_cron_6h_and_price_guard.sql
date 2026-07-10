-- ============================================================
-- Nokos Cron: Tiap 6 jam + price guard
-- Dibuat: Juli 2026
--
-- Perubahan:
-- 1. Sync tiap 6 jam (00:00, 06:00, 12:00, 18:00 WIB)
-- 2. IDR_RATE di sync functions = 18.000 (proteksi kurs dolar naik)
-- 3. Markup minimum 30% di atas modal (safety guard di code)
-- 4. Minimum profit Rp 5.000 per transaksi
--
-- Jalankan di: Supabase Dashboard → SQL Editor
-- ============================================================

-- ── Step 1: Hapus semua cron lama ─────────────────────────────
DO $d$
BEGIN
  FOR r IN (
    SELECT jobname FROM cron.job
    WHERE jobname LIKE '%nokos%' OR jobname LIKE '%5sim%'
  ) LOOP
    BEGIN
      PERFORM cron.unschedule(r.jobname);
      RAISE NOTICE 'Unscheduled: %', r.jobname;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Could not unschedule %: %', r.jobname, SQLERRM;
    END;
  END LOOP;
END $d$;

-- ── Step 2: Jadwalkan sync tiap 6 jam ─────────────────────────
-- 5SIM: menit 0 tiap 6 jam (23:00, 05:00, 11:00, 17:00 UTC = 06:00, 12:00, 18:00, 00:00 WIB)
SELECT cron.schedule(
  'nokos-5sim-every-6h',
  '0 */6 * * *',
  $sql$
  SELECT net.http_post(
    url     := 'https://cwuyvdujjyflquoksqww.supabase.co/functions/v1/nokos-sync-catalog',
    headers := jsonb_build_object(
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3dXl2ZHVqanlmbHF1b2tzcXd3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDE5NDQ2NCwiZXhwIjoyMDg5NzcwNDY0fQ.t0b3zsnp2AmW_R8rMIZ5dj_t8E6qSnQrvmYuGGZUEfA',
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 300000
  );
  $sql$
);

-- NOKOS.CO.ID: 30 menit setelah 5SIM
SELECT cron.schedule(
  'nokos-nokosapi-every-6h',
  '30 */6 * * *',
  $sql2$
  SELECT net.http_post(
    url     := 'https://cwuyvdujjyflquoksqww.supabase.co/functions/v1/nokosapi-sync-catalog',
    headers := jsonb_build_object(
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3dXl2ZHVqanlmbHF1b2tzcXd3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDE5NDQ2NCwiZXhwIjoyMDg5NzcwNDY0fQ.t0b3zsnp2AmW_R8rMIZ5dj_t8E6qSnQrvmYuGGZUEfA',
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 300000
  );
  $sql2$
);

-- Active orders sync: tiap 5 menit (tidak berubah)
SELECT cron.schedule(
  'nokos-nokosapi-active-orders',
  '*/5 * * * *',
  $sql3$
  SELECT net.http_post(
    url     := 'https://cwuyvdujjyflquoksqww.supabase.co/functions/v1/nokosapi-cron-sync-active',
    headers := jsonb_build_object(
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3dXl2ZHVqanlmbHF1b2tzcXd3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDE5NDQ2NCwiZXhwIjoyMDg5NzcwNDY0fQ.t0b3zsnp2AmW_R8rMIZ5dj_t8E6qSnQrvmYuGGZUEfA',
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $sql3$
);

-- 5SIM auto-refund: tiap 5 menit (tidak berubah)
SELECT cron.schedule(
  'nokos-5sim-auto-refund',
  '*/5 * * * *',
  $sql4$
  SELECT net.http_post(
    url     := 'https://cwuyvdujjyflquoksqww.supabase.co/functions/v1/nokos-cron-sync-active',
    headers := jsonb_build_object(
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3dXl2ZHVqanlmbHF1b2tzcXd3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDE5NDQ2NCwiZXhwIjoyMDg5NzcwNDY0fQ.t0b3zsnp2AmW_R8rMIZ5dj_t8E6qSnQrvmYuGGZUEfA',
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $sql4$
);

-- ── Step 3: Verifikasi schedule ────────────────────────────────
SELECT jobname, schedule, active
FROM cron.job
WHERE jobname LIKE '%nokos%' OR jobname LIKE '%5sim%'
ORDER BY jobname;

-- ── Step 4: Reactivate entries yang stale ─────────────────────
-- Entries yang ter-deactivate saat sync gagal dikembalikan
-- Sync berikutnya update harga + stok terbaru dari provider
UPDATE nokosapi_catalog
SET is_active = true
WHERE is_active = false
  AND synced_at > NOW() - INTERVAL '7 days';

UPDATE nokos_catalog
SET is_active = true
WHERE is_active = false
  AND synced_at > NOW() - INTERVAL '7 days';

-- ── Step 5: Cek data stats ─────────────────────────────────────
SELECT
  'nokosapi_catalog (nokos.co.id)' AS tabel,
  COUNT(*) AS total,
  COUNT(*) FILTER (WHERE is_active) AS active,
  COUNT(*) FILTER (WHERE stock > 0 AND is_active) AS in_stock,
  MAX(synced_at) AS last_synced,
  ROUND(EXTRACT(EPOCH FROM (NOW() - MAX(synced_at)))/3600, 1) AS hours_ago
FROM nokosapi_catalog
UNION ALL
SELECT
  'nokos_catalog (5SIM)' AS tabel,
  COUNT(*) AS total,
  COUNT(*) FILTER (WHERE is_active) AS active,
  COUNT(*) FILTER (WHERE stock > 0 AND is_active) AS in_stock,
  MAX(synced_at) AS last_synced,
  ROUND(EXTRACT(EPOCH FROM (NOW() - MAX(synced_at)))/3600, 1) AS hours_ago
FROM nokos_catalog;
