-- ============================================================
-- DIAGNOSE: Kenapa sync_finance_from_order gagal semua?
-- Jalankan satu per satu di Supabase SQL Editor
-- ============================================================

-- ─── 1. Cek apakah tabel finance ada ────────────────────────────────────────
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('finance_categories', 'finance_records');

-- ─── 2. Cek apakah RPC ada ──────────────────────────────────────────────────
SELECT routine_name, routine_type
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name IN (
    'sync_finance_from_order',
    'sync_all_finance_from_orders',
    'get_finance_summary',
    'get_finance_profit_detail'
  );

-- ─── 3. Test langsung sync 1 order terbaru ──────────────────────────────────
-- (Harus return success:true jika semua OK)
SELECT sync_finance_from_order(id) AS result
FROM orders
WHERE status IN ('paid','completed')
ORDER BY created_at DESC
LIMIT 1;

-- ─── 4. Cek format kolom items di orders ────────────────────────────────────
SELECT
  id,
  invoice_code,
  status,
  jsonb_typeof(items) AS items_type,
  jsonb_array_length(items) AS items_length,
  items -> 0 AS first_item
FROM orders
WHERE status IN ('paid','completed')
ORDER BY created_at DESC
LIMIT 5;

-- ─── 5. Cek apakah finance_categories sudah ada isinya ──────────────────────
SELECT id, name, type FROM finance_categories LIMIT 5;

-- ─── 6. Manual test sync_finance_from_order dan lihat error-nya ─────────────
-- Ganti UUID di bawah dengan order ID yang ada di database kamu
DO $$
DECLARE
  v_result JSONB;
  v_order_id UUID;
BEGIN
  SELECT id INTO v_order_id
  FROM orders
  WHERE status IN ('paid','completed')
  ORDER BY created_at DESC
  LIMIT 1;

  v_result := sync_finance_from_order(v_order_id);
  RAISE NOTICE 'Result: %', v_result;
END $$;
