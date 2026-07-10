-- =============================================
-- FIX: Warranty RLS - Use is_admin() function
-- Created: April 29, 2026
-- 
-- Problem: Admin bisa lihat stats tapi tidak bisa lihat data warranties
-- Cause: RLS policy pakai subquery EXISTS langsung, tidak konsisten
-- Fix: Gunakan is_admin() function yang sudah ada
-- =============================================

-- Pastikan is_admin() function exists
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- FIX: Warranty RLS Policies
-- =============================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view own warranties" ON warranties;
DROP POLICY IF EXISTS "Admin can manage all warranties" ON warranties;
DROP POLICY IF EXISTS "warranty_user_select" ON warranties;
DROP POLICY IF EXISTS "warranty_admin_all" ON warranties;
DROP POLICY IF EXISTS "warranties_user_select" ON warranties;
DROP POLICY IF EXISTS "warranties_admin_all" ON warranties;

-- User hanya bisa lihat warranty sendiri
CREATE POLICY "warranties_user_select"
ON warranties FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- Admin bisa lihat semua warranties (gunakan is_admin())
CREATE POLICY "warranties_admin_all"
ON warranties FOR ALL TO authenticated
USING (is_admin());

-- =============================================
-- FIX: Wishlists RLS juga (jika belum benar)
-- =============================================
DROP POLICY IF EXISTS "wishlists_admin_all" ON wishlists;
CREATE POLICY "wishlists_admin_all"
ON wishlists FOR ALL TO authenticated
USING (is_admin());

-- =============================================
-- Enable RLS jika belum
-- =============================================
ALTER TABLE warranties ENABLE ROW LEVEL SECURITY;
ALTER TABLE wishlists ENABLE ROW LEVEL SECURITY;

-- =============================================
-- VERIFIKASI: Test query sebagai admin
-- =============================================
-- Untuk test, jalankan sebagai admin:
-- SELECT * FROM warranties LIMIT 5;
-- Harusnya return data (bukan empty)

SELECT 'Warranty RLS fixed with is_admin()!' as status;
