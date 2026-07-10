-- ============================================================
-- BACKFILL: Sync semua order paid/completed ke finance_records
-- Jalankan SEKALI setelah migration 20260601_finance_auto_sync.sql
-- ============================================================

SELECT sync_finance_from_order(id)
FROM orders
WHERE status IN ('paid', 'completed')
  AND created_at >= NOW() - INTERVAL '7 days';

-- Ringkasan hasil
SELECT
  COUNT(*)                                                    AS total_records,
  COUNT(CASE WHEN type = 'income' THEN 1 END)                AS income_records,
  SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END)      AS total_revenue,
  SUM(CASE WHEN type = 'income'
      THEN (metadata->>'profit')::NUMERIC ELSE 0 END)        AS total_profit
FROM finance_records
WHERE reference_type = 'order'
  AND date >= CURRENT_DATE - 7;
