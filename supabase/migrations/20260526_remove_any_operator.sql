-- ============================================================
-- Remove "any" operator from nokos_catalog
-- ============================================================
-- Operator "any" di 5SIM tidak menjamin harga tertentu.
-- 5SIM bisa assign operator mahal ($0.50) padahal "any" 
-- ditampilkan dengan harga murah ($0.14).
-- 
-- Solusi: hapus semua entry "any" dari catalog, hanya simpan
-- operator spesifik (virtual2, virtual4, dll) yang harganya pasti.
-- ============================================================

-- Deactivate all "any" operator entries
UPDATE nokos_catalog
SET is_active = false
WHERE operator = 'any';

-- Count affected rows for logging
DO $$
DECLARE
  affected_count integer;
BEGIN
  SELECT count(*) INTO affected_count
  FROM nokos_catalog
  WHERE operator = 'any';
  
  RAISE NOTICE 'Deactivated % "any" operator entries from nokos_catalog', affected_count;
END $$;
