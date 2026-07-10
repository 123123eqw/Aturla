-- ============================================
-- Fix: Manually activate approved subscriptions
-- ============================================
-- Run this if a user's subscription_request is 'approved'
-- but their pro_subscriptions row is missing or not 'active'.
-- This inserts/updates the pro_subscriptions row for all
-- users whose latest request is approved but have no active sub.
-- ============================================

-- Upsert active subscription for all users with approved requests
-- but no active pro_subscription row yet.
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
  AND NOT EXISTS (
    SELECT 1 FROM pro_subscriptions ps
    WHERE ps.user_id = sr.user_id
      AND ps.status = 'active'
      AND ps.expires_at > NOW()
  )
ORDER BY sr.user_id, sr.created_at DESC
ON CONFLICT (user_id) DO UPDATE
    SET plan       = EXCLUDED.plan,
        status     = 'active',
        starts_at  = EXCLUDED.starts_at,
        expires_at = EXCLUDED.expires_at,
        updated_at = NOW();

-- Show result
SELECT 
    ps.user_id,
    ps.plan,
    ps.status,
    ps.starts_at,
    ps.expires_at
FROM pro_subscriptions ps
WHERE ps.status = 'active'
ORDER BY ps.updated_at DESC;
