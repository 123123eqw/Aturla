-- ============================================================
-- PERFORMANCE OPTIMIZATION - Jalankan setelah Disk IO reset
-- ============================================================

-- 1. Index untuk query services per country (paling sering dipanggil)
CREATE INDEX IF NOT EXISTS idx_nokos_catalog_country_active 
ON nokos_catalog(country) 
WHERE is_active = true AND stock > 0;

-- 2. Index untuk search by product name
CREATE INDEX IF NOT EXISTS idx_nokos_catalog_product_search
ON nokos_catalog(product text_pattern_ops)
WHERE is_active = true AND stock > 0;

-- 3. Composite index untuk exact match (order creation)
CREATE INDEX IF NOT EXISTS idx_nokos_catalog_lookup
ON nokos_catalog(country, product, operator)
WHERE is_active = true;

-- 4. Index untuk wallets (sering di-query per user)
CREATE INDEX IF NOT EXISTS idx_wallets_user_id ON wallets(user_id);

-- 5. Index untuk wallet_transactions
CREATE INDEX IF NOT EXISTS idx_wallet_tx_user_created 
ON wallet_transactions(user_id, created_at DESC);

-- 6. Index untuk notifications
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
ON notifications(user_id, created_at DESC)
WHERE is_read = false;

-- 7. Index untuk orders per user
CREATE INDEX IF NOT EXISTS idx_orders_user_created
ON orders(user_id, created_at DESC);

-- 8. Index untuk nokos_orders per user
CREATE INDEX IF NOT EXISTS idx_nokos_orders_user
ON nokos_orders(user_id, created_at DESC);

-- 9. Ubah cron sync ke 6 jam
SELECT cron.unschedule('sync-nokos-catalog');
SELECT cron.schedule(
  'sync-nokos-catalog',
  '0 */6 * * *',
  $$SELECT net.http_post(
    url:='https://cwuyvdujjyflquoksqww.supabase.co/functions/v1/nokos-sync-catalog',
    headers:='{"Authorization": "Bearer YOUR_SERVICE_ROLE_KEY"}'::jsonb,
    body:='{}'::jsonb
  )$$
);

-- 10. Verify
SELECT indexname, tablename FROM pg_indexes 
WHERE tablename IN ('nokos_catalog', 'wallets', 'wallet_transactions', 'notifications', 'orders', 'nokos_orders')
ORDER BY tablename, indexname;
