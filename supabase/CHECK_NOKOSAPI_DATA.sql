-- ============================================================
-- DIAGNOSA: Cek kenapa NOKOS.CO.ID tidak muncul di widget
-- Jalankan di Supabase SQL Editor → lihat hasilnya
-- ============================================================

-- 1. Cek total data di nokosapi_catalog
SELECT 
  'nokosapi_catalog' AS tabel,
  COUNT(*) AS total_rows,
  COUNT(*) FILTER (WHERE is_active = true) AS active_rows,
  COUNT(*) FILTER (WHERE is_active = true AND stock > 0) AS active_with_stock,
  COUNT(DISTINCT country) FILTER (WHERE is_active = true AND stock > 0) AS total_countries,
  COUNT(DISTINCT product) FILTER (WHERE is_active = true AND stock > 0) AS total_products,
  MAX(synced_at) AS last_synced
FROM nokosapi_catalog;

-- 2. Cek data Indonesia + WhatsApp spesifik
SELECT country, product, server, price_idr, stock, is_active, synced_at
FROM nokosapi_catalog
WHERE country = 'indonesia' AND product = 'whatsapp'
ORDER BY server;

-- 3. Cek semua produk Indonesia yang tersedia
SELECT country, product, server, price_idr, stock
FROM nokosapi_catalog
WHERE country = 'indonesia' AND is_active = true AND stock > 0
ORDER BY product, server
LIMIT 30;

-- 4. Cek sync log terakhir
SELECT synced_rows, skipped_rows, deactivated_rows, duration_ms, error, created_at
FROM nokosapi_sync_log
ORDER BY created_at DESC
LIMIT 5;

-- 5. Cek sample data yang ada (negara apa saja)
SELECT country, COUNT(*) AS products, SUM(stock) AS total_stock
FROM nokosapi_catalog
WHERE is_active = true AND stock > 0
GROUP BY country
ORDER BY total_stock DESC
LIMIT 20;
