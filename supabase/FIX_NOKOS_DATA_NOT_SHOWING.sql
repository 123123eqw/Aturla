-- ============================================================
-- DIAGNOSE & FIX: Data NOKOS.CO.ID tidak muncul
-- Jalankan query ini di Supabase SQL Editor
-- ============================================================

-- ── 1. CEK STATUS TABEL ─────────────────────────────────────
-- Cek berapa banyak data di masing-masing catalog

SELECT
  '5SIM (nokos_catalog)'        AS provider,
  COUNT(*)                       AS total_rows,
  COUNT(*) FILTER (WHERE is_active AND stock > 0) AS active_with_stock,
  COUNT(DISTINCT country) FILTER (WHERE is_active AND stock > 0) AS countries,
  COUNT(DISTINCT product)  FILTER (WHERE is_active AND stock > 0) AS products,
  MAX(synced_at)                 AS last_synced
FROM nokos_catalog

UNION ALL

SELECT
  'NOKOS.CO.ID (nokosapi_catalog)' AS provider,
  COUNT(*)                          AS total_rows,
  COUNT(*) FILTER (WHERE is_active AND stock > 0) AS active_with_stock,
  COUNT(DISTINCT country) FILTER (WHERE is_active AND stock > 0) AS countries,
  COUNT(DISTINCT product)  FILTER (WHERE is_active AND stock > 0) AS products,
  MAX(synced_at)                    AS last_synced
FROM nokosapi_catalog;

-- ── 2. CEK LOG SYNC TERAKHIR NOKOS.CO.ID ────────────────────

SELECT
  id,
  synced_rows,
  skipped_rows,
  deactivated_rows,
  duration_ms,
  error,
  created_at
FROM nokosapi_sync_log
ORDER BY created_at DESC
LIMIT 10;

-- ── 3. SAMPLE DATA DARI NOKOSAPI_CATALOG ────────────────────
-- Kalau hasilnya kosong berarti sync belum pernah jalan

SELECT country, product, server, price_idr, stock, synced_at
FROM nokosapi_catalog
WHERE is_active = true AND stock > 0
ORDER BY synced_at DESC
LIMIT 20;

-- ── 4. SAMPLE DATA DARI NOKOS_CATALOG (5SIM) ────────────────

SELECT country, product, operator, price_idr, stock
FROM nokos_catalog
WHERE is_active = true AND stock > 0
ORDER BY created_at DESC
LIMIT 20;

-- ── 5. CEK APAKAH pg_cron AKTIF ─────────────────────────────

SELECT extname, extversion
FROM pg_extension
WHERE extname IN ('pg_cron', 'pg_net');

-- ── 6. CEK SCHEDULED JOBS (jika pg_cron aktif) ──────────────

-- Uncomment baris berikut jika pg_cron aktif:
-- SELECT jobname, schedule, command, active
-- FROM cron.job
-- WHERE jobname LIKE 'nokosapi%';

-- ── 7. GET STATS DARI FUNCTION ──────────────────────────────

SELECT public.get_nokosapi_catalog_stats();

-- ── 8. INSTRUKSI JIKA nokosapi_catalog MASIH KOSONG ─────────
/*
  Jika nokosapi_catalog masih kosong, lakukan langkah ini:

  A. Set NOKOS_API_KEY di Supabase Dashboard:
     → Settings → Edge Functions → Secrets → Add New Secret
     Key: NOKOS_API_KEY
     Value: <API key dari nokos.co.id dashboard kamu>

  B. Deploy edge function jika belum:
     supabase functions deploy nokosapi-sync-catalog

  C. Trigger sync pertama kali MANUAL via curl:
     curl -X POST \
       -H "Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>" \
       -H "Content-Type: application/json" \
       -d '{}' \
       https://cwuyvdujjyflquoksqww.supabase.co/functions/v1/nokosapi-sync-catalog

     ATAU dari GitHub Actions:
     → Actions tab → "NOKOS.CO.ID Catalog Price Sync" → Run workflow

  D. Setelah sync, verifikasi dengan query nomor 3 di atas.
     Harusnya ada ribuan baris.
*/
