-- ============================================================================
-- FIX: Warranty Admin RPC - Fix 400 error and empty data
-- Date: 2026-05-02
-- Problem: get_all_warranties RPC returns 400 error, warranties not showing
-- ============================================================================

-- ============================================================================
-- 1. DROP EXISTING RPC FUNCTION
-- ============================================================================
DROP FUNCTION IF EXISTS get_all_warranties(TEXT, TEXT, INTEGER, INTEGER);
DROP FUNCTION IF EXISTS get_all_warranties(TEXT, TEXT, INTEGER);
DROP FUNCTION IF EXISTS get_all_warranties(TEXT, TEXT);
DROP FUNCTION IF EXISTS get_all_warranties();

-- ============================================================================
-- 2. CREATE OR REPLACE IS_ADMIN FUNCTION (compat dengan profile.role)
-- ============================================================================
CREATE OR REPLACE FUNCTION is_warranty_admin()
RETURNS BOOLEAN AS $$
BEGIN
  -- Check profiles.role = 'admin' (current system)
  IF EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  ) THEN
    RETURN TRUE;
  END IF;
  
  -- Fallback: check user_roles system
  IF EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = auth.uid() AND r.name = 'admin'
  ) THEN
    RETURN TRUE;
  END IF;
  
  RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 3. FIX RLS POLICIES - Ensure admin can access all warranties
-- ============================================================================
DROP POLICY IF EXISTS "warranties_user_select" ON warranties;
DROP POLICY IF EXISTS "warranties_admin_all" ON warranties;
DROP POLICY IF EXISTS "warranties_admin_select" ON warranties;
DROP POLICY IF EXISTS "warranties_admin_manage" ON warranties;

-- User: only see own warranties
CREATE POLICY "warranties_user_select"
ON warranties FOR SELECT 
TO authenticated
USING (user_id = auth.uid());

-- Admin: full access (bypass RLS)
CREATE POLICY "warranties_admin_all"
ON warranties FOR ALL
TO authenticated
USING (is_warranty_admin())
WITH CHECK (is_warranty_admin());

-- ============================================================================
-- 4. CREATE FIXED get_all_warranties RPC with ADMIN CHECK
-- ============================================================================
CREATE OR REPLACE FUNCTION get_all_warranties(
  p_status TEXT DEFAULT NULL,
  p_search TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 100,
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
) 
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if caller is admin
  IF NOT is_warranty_admin() THEN
    RAISE EXCEPTION 'Access denied: Admin only';
  END IF;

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
$$ LANGUAGE plpgsql;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION get_all_warranties(TEXT, TEXT, INTEGER, INTEGER) TO authenticated;

-- ============================================================================
-- 5. ALSO FIX get_warranty_stats RPC
-- ============================================================================
DROP FUNCTION IF EXISTS get_warranty_stats();

CREATE OR REPLACE FUNCTION get_warranty_stats()
RETURNS TABLE (
  active BIGINT,
  expired BIGINT,
  claimed BIGINT,
  total_claims BIGINT,
  total_account_changes BIGINT,
  total BIGINT
)
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if caller is admin
  IF NOT is_warranty_admin() THEN
    RAISE EXCEPTION 'Access denied: Admin only';
  END IF;

  RETURN QUERY
  SELECT 
    COUNT(*) FILTER (WHERE status = 'active')::BIGINT as active,
    COUNT(*) FILTER (WHERE status = 'expired')::BIGINT as expired,
    COUNT(*) FILTER (WHERE status = 'claimed')::BIGINT as claimed,
    COALESCE(SUM(warranty_claims_count), 0)::BIGINT as total_claims,
    COALESCE(SUM(account_changes_count), 0)::BIGINT as total_account_changes,
    COUNT(*)::BIGINT as total
  FROM warranties;
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION get_warranty_stats() TO authenticated;

-- ============================================================================
-- 6. GRANT TABLE PERMISSIONS
-- ============================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON warranties TO authenticated;
-- Note: warranties table uses UUID (gen_random_uuid()), no sequence needed

-- ============================================================================
-- 7. VERIFY
-- ============================================================================
SELECT 'Warranty RPC functions fixed!' as status;
