-- ============================================================
-- VERIFIKASI: Nokos Auto-Refund Fix
-- Jalankan di Supabase Dashboard SQL Editor
-- ============================================================

-- 1. Cek cron job aktif
SELECT jobid, jobname, schedule, command, active
FROM cron.job
WHERE jobname LIKE '%nokos%';

-- 2. Cek apakah ada order yang stuck sekarang
SELECT 
  id, 
  status, 
  created_at,
  expires_at,
  refunded_at,
  round(extract(epoch from (now() - created_at)) / 60) AS age_minutes
FROM nokos_orders
WHERE status IN ('PENDING', 'RECEIVED')
  AND refunded_at IS NULL
  AND otp IS NULL
ORDER BY created_at ASC;

-- 3. Cek order gagal yang belum di-refund
SELECT 
  id, 
  status, 
  created_at,
  refunded_at,
  price_idr
FROM nokos_orders
WHERE status IN ('CANCELED', 'TIMEOUT', 'BANNED')
  AND refunded_at IS NULL
ORDER BY created_at DESC
LIMIT 20;

-- 4. Kalau ada yang stuck, jalankan ini untuk force-fix:
-- SELECT public.nokos_auto_timeout_and_refund();

-- 5. Cek hasil cron terakhir (apakah pernah jalan)
SELECT *
FROM cron.job_run_details
WHERE jobid IN (SELECT jobid FROM cron.job WHERE jobname LIKE '%nokos-auto-refund%')
ORDER BY start_time DESC
LIMIT 10;
