-- ============================================================================
-- FIX: Warranty RPC Functions - Final Fix
-- Date: 2026-05-02
-- Problem: RPC functions return 400 error, warranty features not working
-- Fix: Simplify functions without complex auth checks, rely on RLS
-- ============================================================================

-- ============================================================================
-- 1. DROP POLICIES FIRST (they depend on the function)
-- ============================================================================
DROP POLICY IF EXISTS "warranties_user_select" ON warranties;
DROP POLICY IF EXISTS "warranties_admin_all" ON warranties;
DROP POLICY IF EXISTS "warranties_admin_select" ON warranties;
DROP POLICY IF EXISTS "warranties_admin_manage" ON warranties;
DROP POLICY IF EXISTS "Users can view own warranties" ON warranties;
DROP POLICY IF EXISTS "Admin can manage all warranties" ON warranties;

-- ============================================================================
-- 2. DROP ALL EXISTING WARRANTY RPC FUNCTIONS
-- ============================================================================
DROP FUNCTION IF EXISTS get_all_warranties(TEXT, TEXT, INTEGER, INTEGER);
DROP FUNCTION IF EXISTS get_warranty_stats();
DROP FUNCTION IF EXISTS is_warranty_admin() CASCADE;

-- ============================================================================
-- 3. FIX RLS POLICIES - Allow admin full access
-- ============================================================================

-- User: only see own warranties
CREATE POLICY "warranties_user_select"
ON warranties FOR SELECT 
TO authenticated
USING (user_id = auth.uid());

-- Admin: full access (using profiles.role)
CREATE POLICY "warranties_admin_all"
ON warranties FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
);

-- ============================================================================
-- 4. CREATE SIMPLIFIED get_all_warranties (NO SECURITY DEFINER)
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
AS $$
BEGIN
    -- This function relies on RLS policies for access control
    -- Admin policy must allow access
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

-- Grant execute
GRANT EXECUTE ON FUNCTION get_all_warranties(TEXT, TEXT, INTEGER, INTEGER) TO authenticated;

-- ============================================================================
-- 5. CREATE SIMPLIFIED get_warranty_stats
-- ============================================================================
CREATE OR REPLACE FUNCTION get_warranty_stats()
RETURNS TABLE (
    active BIGINT,
    expired BIGINT,
    claimed BIGINT,
    total_claims BIGINT,
    total_account_changes BIGINT,
    total BIGINT
)
AS $$
BEGIN
    -- Relies on RLS policies for access control
    RETURN QUERY
    SELECT 
        COUNT(*) FILTER (WHERE w.status = 'active')::BIGINT as active,
        COUNT(*) FILTER (WHERE w.status = 'expired')::BIGINT as expired,
        COUNT(*) FILTER (WHERE w.status = 'claimed')::BIGINT as claimed,
        COALESCE(SUM(w.warranty_claims_count), 0)::BIGINT as total_claims,
        COALESCE(SUM(w.account_changes_count), 0)::BIGINT as total_account_changes,
        COUNT(*)::BIGINT as total
    FROM warranties w;
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION get_warranty_stats() TO authenticated;

-- ============================================================================
-- 6. FIX claim_warranty RPC
-- ============================================================================
DROP FUNCTION IF EXISTS claim_warranty(UUID, TEXT);

CREATE OR REPLACE FUNCTION claim_warranty(
    p_warranty_id UUID,
    p_reason TEXT DEFAULT 'Garansi claim'
)
RETURNS JSONB
AS $$
DECLARE
    v_warranty RECORD;
    v_new_count INTEGER;
BEGIN
    -- Get warranty
    SELECT * INTO v_warranty FROM warranties WHERE id = p_warranty_id;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Warranty not found');
    END IF;
    
    -- Check if expired
    IF v_warranty.status = 'expired' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Warranty has expired');
    END IF;
    
    -- Check max claims
    IF v_warranty.warranty_claims_count >= v_warranty.max_warranty_claims THEN
        RETURN jsonb_build_object('success', false, 'error', 'Maximum warranty claims reached');
    END IF;
    
    -- Update warranty
    v_new_count := v_warranty.warranty_claims_count + 1;
    
    UPDATE warranties SET
        warranty_claims_count = v_new_count,
        last_claimed_at = NOW(),
        claim_history = claim_history || jsonb_build_object(
            'claimed_at', NOW(),
            'reason', p_reason,
            'claim_number', v_new_count
        ),
        status = CASE WHEN v_new_count >= max_warranty_claims THEN 'claimed' ELSE status END,
        updated_at = NOW()
    WHERE id = p_warranty_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'claims_count', v_new_count,
        'remaining_claims', v_warranty.max_warranty_claims - v_new_count
    );
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION claim_warranty(UUID, TEXT) TO authenticated;

-- ============================================================================
-- 7. FIX change_warranty_account RPC
-- ============================================================================
DROP FUNCTION IF EXISTS change_warranty_account(UUID, TEXT);

CREATE OR REPLACE FUNCTION change_warranty_account(
    p_warranty_id UUID,
    p_new_account TEXT
)
RETURNS JSONB
AS $$
DECLARE
    v_warranty RECORD;
    v_new_count INTEGER;
BEGIN
    -- Get warranty
    SELECT * INTO v_warranty FROM warranties WHERE id = p_warranty_id;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Warranty not found');
    END IF;
    
    -- Check if expired
    IF v_warranty.status = 'expired' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Warranty has expired');
    END IF;
    
    -- Check max changes
    IF v_warranty.account_changes_count >= v_warranty.max_account_changes THEN
        RETURN jsonb_build_object('success', false, 'error', 'Maximum account changes reached');
    END IF;
    
    -- Update warranty
    v_new_count := v_warranty.account_changes_count + 1;
    
    UPDATE warranties SET
        account_changes_count = v_new_count,
        last_account_change_at = NOW(),
        account_change_history = account_change_history || jsonb_build_object(
            'changed_at', NOW(),
            'new_account', p_new_account,
            'change_number', v_new_count
        ),
        updated_at = NOW()
    WHERE id = p_warranty_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'changes_count', v_new_count,
        'remaining_changes', v_warranty.max_account_changes - v_new_count
    );
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION change_warranty_account(UUID, TEXT) TO authenticated;

-- ============================================================================
-- 8. GRANT TABLE PERMISSIONS
-- ============================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON warranties TO authenticated;

-- ============================================================================
-- 9. VERIFY
-- ============================================================================
SELECT 'Warranty RPC functions fixed with simplified permissions!' as status;
