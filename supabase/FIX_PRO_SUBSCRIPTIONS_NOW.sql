-- ============================================================
-- FIX PRO SUBSCRIPTIONS — Run this in Supabase SQL Editor
-- ============================================================
-- This script is safe to run multiple times (idempotent).
-- It creates the tables if missing, fixes RLS, fixes the
-- unique constraint, and activates approved subscriptions.
-- ============================================================

-- STEP 1: Create pro_subscriptions table if it doesn't exist
CREATE TABLE IF NOT EXISTS pro_subscriptions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    plan TEXT NOT NULL CHECK (plan IN ('basic', 'premium')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'expired', 'cancelled')),
    starts_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- STEP 2: Create subscription_requests table if it doesn't exist
CREATE TABLE IF NOT EXISTS subscription_requests (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    plan TEXT NOT NULL CHECK (plan IN ('basic', 'premium')),
    amount INTEGER NOT NULL CHECK (amount > 0),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    payment_proof_url TEXT NOT NULL,
    rejection_reason TEXT,
    reviewed_by UUID REFERENCES auth.users(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- STEP 3: Add full unique constraint on user_id (needed for upsert onConflict)
-- Drop partial index first if it exists
DROP INDEX IF EXISTS idx_pro_subscriptions_active_user;

-- Add full unique constraint (safe if already exists)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'pro_subscriptions_user_id_key'
    ) THEN
        ALTER TABLE pro_subscriptions ADD CONSTRAINT pro_subscriptions_user_id_key UNIQUE (user_id);
    END IF;
END $$;

-- Re-add partial index for query performance
CREATE INDEX IF NOT EXISTS idx_pro_subscriptions_active_user
    ON pro_subscriptions(user_id) WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_pro_subscriptions_expires
    ON pro_subscriptions(expires_at) WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_subscription_requests_user
    ON subscription_requests(user_id);

CREATE INDEX IF NOT EXISTS idx_subscription_requests_status
    ON subscription_requests(status) WHERE status = 'pending';

-- STEP 4: Enable RLS
ALTER TABLE pro_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_requests ENABLE ROW LEVEL SECURITY;

-- STEP 5: Drop old policies and recreate cleanly
DROP POLICY IF EXISTS "Users view own subscription" ON pro_subscriptions;
DROP POLICY IF EXISTS "System manages subscriptions" ON pro_subscriptions;
DROP POLICY IF EXISTS "Admin manages subscriptions" ON pro_subscriptions;

DROP POLICY IF EXISTS "Users view own requests" ON subscription_requests;
DROP POLICY IF EXISTS "Users create own requests" ON subscription_requests;
DROP POLICY IF EXISTS "System manages requests" ON subscription_requests;
DROP POLICY IF EXISTS "Admin manages subscription requests" ON subscription_requests;

-- pro_subscriptions policies
CREATE POLICY "Users view own subscription"
    ON pro_subscriptions FOR SELECT TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Admin manages subscriptions"
    ON pro_subscriptions FOR ALL TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    )
    WITH CHECK (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );

CREATE POLICY "System manages subscriptions"
    ON pro_subscriptions FOR ALL TO service_role
    USING (true);

-- subscription_requests policies
CREATE POLICY "Users view own requests"
    ON subscription_requests FOR SELECT TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Users create own requests"
    ON subscription_requests FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admin manages subscription requests"
    ON subscription_requests FOR ALL TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    )
    WITH CHECK (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );

CREATE POLICY "System manages requests"
    ON subscription_requests FOR ALL TO service_role
    USING (true);

-- STEP 6: Activate all approved subscriptions that don't have an active row yet
INSERT INTO pro_subscriptions (user_id, plan, status, starts_at, expires_at, updated_at)
SELECT DISTINCT ON (sr.user_id)
    sr.user_id,
    sr.plan,
    'active',
    COALESCE(sr.reviewed_at, NOW()),
    COALESCE(sr.reviewed_at, NOW()) + INTERVAL '30 days',
    NOW()
FROM subscription_requests sr
WHERE sr.status = 'approved'
ORDER BY sr.user_id, sr.created_at DESC
ON CONFLICT (user_id) DO UPDATE
    SET plan       = EXCLUDED.plan,
        status     = 'active',
        starts_at  = EXCLUDED.starts_at,
        expires_at = EXCLUDED.expires_at,
        updated_at = NOW()
WHERE pro_subscriptions.status != 'active' 
   OR pro_subscriptions.expires_at < NOW();

-- STEP 7: Show current state
SELECT 
    'pro_subscriptions' as table_name,
    COUNT(*) as total_rows,
    COUNT(*) FILTER (WHERE status = 'active') as active,
    COUNT(*) FILTER (WHERE status = 'pending') as pending
FROM pro_subscriptions
UNION ALL
SELECT 
    'subscription_requests',
    COUNT(*),
    COUNT(*) FILTER (WHERE status = 'approved'),
    COUNT(*) FILTER (WHERE status = 'pending')
FROM subscription_requests;

-- STEP 8: Show active subscriptions
SELECT 
    ps.user_id,
    p.email,
    ps.plan,
    ps.status,
    ps.expires_at,
    ps.expires_at > NOW() as is_valid
FROM pro_subscriptions ps
LEFT JOIN profiles p ON p.id = ps.user_id
ORDER BY ps.updated_at DESC;
