-- ============================================
-- Fix: pro_subscriptions RLS + upsert conflict
-- ============================================
-- Problems:
-- 1. Only service_role can write to pro_subscriptions — admin users
--    (authenticated with role='admin') cannot approve subscriptions.
-- 2. The upsert onConflict:'user_id' fails because the unique index is
--    partial (WHERE status = 'active'), which Postgres cannot use for
--    conflict resolution. A full unique constraint is required.
-- ============================================

-- ============================================
-- 1. Add admin RLS policies (safe: drop first)
-- ============================================

DROP POLICY IF EXISTS "Admin manages subscriptions" ON pro_subscriptions;
CREATE POLICY "Admin manages subscriptions"
    ON pro_subscriptions FOR ALL TO authenticated
    USING (is_admin())
    WITH CHECK (is_admin());

DROP POLICY IF EXISTS "Admin manages subscription requests" ON subscription_requests;
CREATE POLICY "Admin manages subscription requests"
    ON subscription_requests FOR ALL TO authenticated
    USING (is_admin())
    WITH CHECK (is_admin());

-- ============================================
-- 2. Add a full unique constraint on user_id
--    so upsert onConflict:'user_id' works.
-- ============================================

-- Drop the partial index first
DROP INDEX IF EXISTS idx_pro_subscriptions_active_user;

-- Add a full unique constraint on user_id (safe: skip if exists)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'pro_subscriptions_user_id_key'
      AND conrelid = 'pro_subscriptions'::regclass
  ) THEN
    ALTER TABLE pro_subscriptions
      ADD CONSTRAINT pro_subscriptions_user_id_key UNIQUE (user_id);
  END IF;
END $$;

-- Re-add the partial index for query performance
CREATE INDEX IF NOT EXISTS idx_pro_subscriptions_active_user
    ON pro_subscriptions(user_id) WHERE status = 'active';
