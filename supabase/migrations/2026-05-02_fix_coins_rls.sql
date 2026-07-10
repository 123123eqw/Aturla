-- ============================================================================
-- MIGRATION: Fix Coins RLS Policies
-- Date: 2026-05-02
-- ============================================================================

-- ============================================================================
-- 1. FIX USER_COINS RLS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "users_view_own_coins" ON user_coins;
DROP POLICY IF EXISTS "admin_manage_coins" ON user_coins;

-- Enable RLS
ALTER TABLE user_coins ENABLE ROW LEVEL SECURITY;

-- User can view own coins
CREATE POLICY "users_view_own_coins"
ON user_coins FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- Admin can manage all coins
CREATE POLICY "admin_manage_coins"
ON user_coins FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = auth.uid() 
        AND r.name = 'admin'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = auth.uid() 
        AND r.name = 'admin'
    )
);

-- ============================================================================
-- 2. FIX COIN_TRANSACTIONS RLS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "users_view_own_coin_tx" ON coin_transactions;
DROP POLICY IF EXISTS "admin_manage_coin_tx" ON coin_transactions;
DROP POLICY IF EXISTS "system_insert_coin_tx" ON coin_transactions;

-- Enable RLS
ALTER TABLE coin_transactions ENABLE ROW LEVEL SECURITY;

-- User can view own transactions
CREATE POLICY "users_view_own_coin_tx"
ON coin_transactions FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- Admin can manage all transactions
CREATE POLICY "admin_manage_coin_tx"
ON coin_transactions FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = auth.uid() 
        AND r.name = 'admin'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = auth.uid() 
        AND r.name = 'admin'
    )
);

-- ============================================================================
-- 3. GRANT PERMISSIONS
-- ============================================================================
GRANT SELECT ON user_coins TO anon;
GRANT ALL ON user_coins TO authenticated;
GRANT SELECT ON coin_transactions TO anon;
GRANT ALL ON coin_transactions TO authenticated;

-- ============================================================================
-- 4. ADD TO REALTIME
-- ============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' 
        AND schemaname = 'public'
        AND tablename = 'user_coins'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE user_coins;
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' 
        AND schemaname = 'public'
        AND tablename = 'coin_transactions'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE coin_transactions;
    END IF;
END $$;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
SELECT 'Coins RLS policies fixed successfully!' as result;
