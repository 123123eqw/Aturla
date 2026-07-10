-- ============================================================
-- FIX RLS: products, product_variants, nokos_catalog, nokosapi_catalog
-- 
-- Jalankan di Supabase SQL Editor:
-- https://app.supabase.com/project/cwuyvdujjyflquoksqww/sql/new
--
-- Script ini aman dijalankan berulang kali (IF NOT EXISTS / OR REPLACE).
-- ============================================================

-- ── STEP 1: DIAGNOSA — cek status RLS sebelum fix ───────────
SELECT
  relname                AS table_name,
  relrowsecurity         AS rls_enabled,
  relforcerowsecurity    AS rls_forced
FROM pg_class
WHERE relname IN ('products', 'product_variants', 'nokos_catalog', 'nokosapi_catalog')
ORDER BY relname;

-- ── STEP 2: DIAGNOSA — lihat semua policy yang ada ──────────
SELECT
  tablename,
  policyname,
  cmd,
  roles,
  qual
FROM pg_policies
WHERE tablename IN ('products', 'product_variants', 'nokos_catalog', 'nokosapi_catalog')
ORDER BY tablename, policyname;

-- ── STEP 3: DIAGNOSA — cek jumlah data (bypass RLS sbg superuser) ──
SELECT 'products'          AS tbl, COUNT(*) AS total, COUNT(*) FILTER (WHERE is_active) AS active FROM products
UNION ALL
SELECT 'product_variants'  AS tbl, COUNT(*) AS total, COUNT(*) FILTER (WHERE is_active) AS active FROM product_variants
UNION ALL
SELECT 'nokos_catalog'     AS tbl, COUNT(*) AS total, COUNT(*) FILTER (WHERE is_active AND stock > 0) AS active FROM nokos_catalog
UNION ALL
SELECT 'nokosapi_catalog'  AS tbl, COUNT(*) AS total, COUNT(*) FILTER (WHERE is_active AND stock > 0) AS active FROM nokosapi_catalog;


-- ============================================================
-- FIX 1: TABEL products
-- ============================================================

-- Aktifkan RLS jika belum aktif
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

-- Hapus policy lama yang mungkin konflik
DROP POLICY IF EXISTS "products_public_read"         ON products;
DROP POLICY IF EXISTS "products_anon_read"            ON products;
DROP POLICY IF EXISTS "allow_public_read"             ON products;
DROP POLICY IF EXISTS "public_read_products"          ON products;
DROP POLICY IF EXISTS "products_service_role_all"     ON products;
DROP POLICY IF EXISTS "service_role_all_products"     ON products;

-- Policy 1: siapa saja (termasuk anon/browser) bisa baca produk yang aktif
CREATE POLICY "products_public_read"
  ON products
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

-- Policy 2: service_role (server API routes) bisa baca semua produk
CREATE POLICY "products_service_role_all"
  ON products
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Grant minimal untuk PostgREST
GRANT SELECT ON products TO anon, authenticated;
GRANT ALL    ON products TO service_role;


-- ============================================================
-- FIX 2: TABEL product_variants
-- ============================================================

ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "variants_public_read"         ON product_variants;
DROP POLICY IF EXISTS "product_variants_anon_read"   ON product_variants;
DROP POLICY IF EXISTS "allow_public_read"             ON product_variants;
DROP POLICY IF EXISTS "variants_service_role_all"    ON product_variants;

-- Anon/authenticated bisa baca variant yang aktif
CREATE POLICY "variants_public_read"
  ON product_variants
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

-- service_role full access
CREATE POLICY "variants_service_role_all"
  ON product_variants
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

GRANT SELECT ON product_variants TO anon, authenticated;
GRANT ALL    ON product_variants TO service_role;


-- ============================================================
-- FIX 3: TABEL nokos_catalog
-- ============================================================

ALTER TABLE nokos_catalog ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "nokos_catalog_public_read"    ON nokos_catalog;
DROP POLICY IF EXISTS "allow_public_read"             ON nokos_catalog;
DROP POLICY IF EXISTS "nokos_catalog_service_all"    ON nokos_catalog;
DROP POLICY IF EXISTS "service_role_all"              ON nokos_catalog;

-- Publik bisa baca catalog yang aktif dan ada stok
-- Ini dibutuhkan untuk NokosAppsPage dan useNokosSearch
CREATE POLICY "nokos_catalog_public_read"
  ON nokos_catalog
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

-- service_role full access (untuk cron sync dan API routes)
CREATE POLICY "nokos_catalog_service_all"
  ON nokos_catalog
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

GRANT SELECT            ON nokos_catalog TO anon, authenticated;
GRANT ALL               ON nokos_catalog TO service_role;


-- ============================================================
-- FIX 4: TABEL nokosapi_catalog
-- ============================================================

ALTER TABLE nokosapi_catalog ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "nokosapi_catalog_public_read"  ON nokosapi_catalog;
DROP POLICY IF EXISTS "allow_public_read"              ON nokosapi_catalog;
DROP POLICY IF EXISTS "nokosapi_catalog_service_all"  ON nokosapi_catalog;
DROP POLICY IF EXISTS "service_role_all"               ON nokosapi_catalog;

CREATE POLICY "nokosapi_catalog_public_read"
  ON nokosapi_catalog
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

CREATE POLICY "nokosapi_catalog_service_all"
  ON nokosapi_catalog
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

GRANT SELECT            ON nokosapi_catalog TO anon, authenticated;
GRANT ALL               ON nokosapi_catalog TO service_role;


-- ============================================================
-- STEP 4: VERIFIKASI AKHIR — jalankan setelah semua fix ──────
-- ============================================================

-- Pastikan semua tabel punya RLS aktif
SELECT
  relname             AS table_name,
  relrowsecurity      AS rls_enabled
FROM pg_class
WHERE relname IN ('products', 'product_variants', 'nokos_catalog', 'nokosapi_catalog')
ORDER BY relname;

-- Pastikan policy terbuat dengan benar
SELECT
  tablename,
  policyname,
  cmd,
  roles
FROM pg_policies
WHERE tablename IN ('products', 'product_variants', 'nokos_catalog', 'nokosapi_catalog')
ORDER BY tablename, policyname;

-- Test SELECT sebagai anon (simulasi browser call)
-- Harusnya return data jika ada rows dengan is_active = true
SET LOCAL role = anon;
SELECT COUNT(*) AS anon_can_see_products      FROM products        WHERE is_active = true;
SELECT COUNT(*) AS anon_can_see_variants      FROM product_variants WHERE is_active = true;
SELECT COUNT(*) AS anon_can_see_nokos         FROM nokos_catalog    WHERE is_active = true AND stock > 0;
SELECT COUNT(*) AS anon_can_see_nokosapi      FROM nokosapi_catalog WHERE is_active = true AND stock > 0;
RESET role;
