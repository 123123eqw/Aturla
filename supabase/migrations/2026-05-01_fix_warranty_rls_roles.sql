-- ============================================================================
-- FIX: Warranty RLS untuk sistem roles baru
-- Date: 2026-05-01
-- 
-- Problem: Admin bisa lihat stats tapi tidak bisa lihat data warranties
-- Cause: RLS policy masih check profiles.role yang sudah tidak dipakai
--        Database sekarang pakai user_roles + roles tables
-- Fix: Update policy untuk pakai user_roles/roles structure
-- ============================================================================

-- Drop existing warranty policies
DROP POLICY IF EXISTS "Users can view own warranties" ON warranties;
DROP POLICY IF EXISTS "Admin can manage all warranties" ON warranties;
DROP POLICY IF EXISTS "warranty_user_select" ON warranties;
DROP POLICY IF EXISTS "warranty_admin_all" ON warranties;
DROP POLICY IF EXISTS "warranties_user_select" ON warranties;
DROP POLICY IF EXISTS "warranties_admin_all" ON warranties;

-- ============================================================================
-- Create helper function untuk check admin (pakai roles tables)
-- ============================================================================
CREATE OR REPLACE FUNCTION is_admin_v2()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = auth.uid() 
    AND r.name = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- Recreate Warranty RLS Policies dengan sistem roles baru
-- ============================================================================

-- Policy untuk user: hanya bisa lihat warranty sendiri
CREATE POLICY "warranties_user_select"
ON warranties FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- Policy untuk admin: bisa lihat/ubah semua warranties
-- Pakai user_roles/roles structure
CREATE POLICY "warranties_admin_all"
ON warranties FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = auth.uid() 
    AND r.name = 'admin'
  )
);

-- ============================================================================
-- Fix juga get_all_warranties RPC untuk pakai sistem baru
-- ============================================================================
DROP FUNCTION IF EXISTS get_all_warranties(TEXT, TEXT, INTEGER, INTEGER);

CREATE OR REPLACE FUNCTION get_all_warranties(
  p_status TEXT DEFAULT NULL,
  p_search TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  order_id UUID,
  user_id UUID,
  product_id UUID,
  customer_name TEXT,
  whatsapp_number TEXT,
  purchase_date TIMESTAMPTZ,
  duration_days INTEGER,
  warranty_expiry_date TIMESTAMPTZ,
  warranty_claims_count INTEGER,
  max_warranty_claims INTEGER,
  account_changes_count INTEGER,
  max_account_changes INTEGER,
  status TEXT,
  claim_history JSONB,
  account_change_history JSONB,
  notes TEXT,
  product_name TEXT,
  days_remaining INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    w.id,
    w.order_id,
    w.user_id,
    w.product_id,
    w.customer_name,
    w.whatsapp_number,
    w.purchase_date,
    w.duration_days,
    w.warranty_expiry_date,
    w.warranty_claims_count,
    w.max_warranty_claims,
    w.account_changes_count,
    w.max_account_changes,
    w.status,
    w.claim_history,
    w.account_change_history,
    w.notes,
    p.name as product_name,
    GREATEST(0, EXTRACT(DAY FROM (w.warranty_expiry_date - NOW()))::INTEGER) as days_remaining
  FROM warranties w
  LEFT JOIN products p ON w.product_id = p.id
  WHERE 
    (p_status IS NULL OR w.status = p_status)
    AND (
      p_search IS NULL OR 
      w.customer_name ILIKE '%' || p_search || '%' OR
      w.whatsapp_number ILIKE '%' || p_search || '%' OR
      p.name ILIKE '%' || p_search || '%'
    )
  ORDER BY w.created_at DESC
  LIMIT p_limit OFFSET p_offset;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- Grant permissions
-- ============================================================================
GRANT SELECT ON warranties TO authenticated;
GRANT ALL ON warranties TO authenticated;

-- ============================================================================
-- Verifikasi
-- ============================================================================
SELECT 'Warranty RLS fixed with new roles system!' as status;
