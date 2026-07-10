-- ============================================================
-- Fee Calculator Pro — Tier System & New Pricing
-- ============================================================
-- Updates pricing from 14900/29900 to 7900/17900
-- Adds daily_usage_logs table for tracking calculation limits
-- ============================================================

-- ============================================================
-- STEP 1: Update subscription_requests amount constraint
-- Allow new pricing (7900 basic, 17900 premium)
-- Also keep old prices valid for existing records
-- ============================================================
ALTER TABLE subscription_requests DROP CONSTRAINT IF EXISTS subscription_requests_amount_check;
ALTER TABLE subscription_requests ADD CONSTRAINT subscription_requests_amount_check 
  CHECK (amount > 0);

-- ============================================================
-- STEP 2: Create daily usage tracking table
-- Tracks per-user daily calculation count for tier limits
-- ============================================================
CREATE TABLE IF NOT EXISTS fee_calculator_daily_usage (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
    calc_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, usage_date)
);

-- For anonymous/guest users, track by session (nullable user_id)
CREATE INDEX IF NOT EXISTS idx_daily_usage_user_date 
    ON fee_calculator_daily_usage(user_id, usage_date);
CREATE INDEX IF NOT EXISTS idx_daily_usage_date 
    ON fee_calculator_daily_usage(usage_date);

-- RLS for daily usage
ALTER TABLE fee_calculator_daily_usage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own usage" ON fee_calculator_daily_usage;
DROP POLICY IF EXISTS "Users update own usage" ON fee_calculator_daily_usage;
DROP POLICY IF EXISTS "System manages usage" ON fee_calculator_daily_usage;

CREATE POLICY "Users view own usage"
    ON fee_calculator_daily_usage FOR SELECT TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Users update own usage"
    ON fee_calculator_daily_usage FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "System manages usage"
    ON fee_calculator_daily_usage FOR ALL TO service_role
    USING (true);

-- ============================================================
-- STEP 3: Auto-cleanup old usage data (keep 7 days)
-- ============================================================
CREATE OR REPLACE FUNCTION cleanup_old_daily_usage()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    DELETE FROM fee_calculator_daily_usage
    WHERE usage_date < CURRENT_DATE - INTERVAL '7 days';
END;
$$;

-- ============================================================
-- STEP 4: Add tier info comment to pro_subscriptions
-- ============================================================
COMMENT ON TABLE pro_subscriptions IS 'Pro subscription tiers: basic (Rp 7.900/mo, 250 calc/day, 100 CSV) | premium (Rp 17.900/mo, unlimited)';
COMMENT ON TABLE subscription_requests IS 'Manual payment requests. Amount: 7900 (basic) or 17900 (premium)';

-- ============================================================
-- STEP 5: Verify
-- ============================================================
SELECT 'tier_system_pricing migration complete' as status;
