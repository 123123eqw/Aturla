-- ============================================================
-- FIX SUBSCRIPTION PAYMENT — Run this in Supabase SQL Editor
-- ============================================================
-- Fixes all issues that prevent Pro subscription payment:
-- 1. Ensures subscription-proofs storage bucket exists
-- 2. Fixes storage policies for upload
-- 3. Ensures subscription_requests table has correct RLS
-- 4. Fixes unique constraint on pro_subscriptions
-- ============================================================

-- ============================================================
-- STEP 1: Create storage bucket if not exists
-- ============================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'subscription-proofs', 
  'subscription-proofs', 
  true,
  5242880, -- 5MB limit
  ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

-- ============================================================
-- STEP 2: Fix storage policies (drop and recreate)
-- ============================================================
DROP POLICY IF EXISTS "Authenticated users upload proofs" ON storage.objects;
DROP POLICY IF EXISTS "Public read subscription proofs" ON storage.objects;
DROP POLICY IF EXISTS "Service role manages subscription proofs" ON storage.objects;
DROP POLICY IF EXISTS "Users upload subscription proofs" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can read subscription proofs" ON storage.objects;

-- Allow authenticated users to upload to subscription-proofs bucket
CREATE POLICY "Users upload subscription proofs"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'subscription-proofs');

-- Allow public read (for admin review and URL access)
CREATE POLICY "Anyone can read subscription proofs"
  ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'subscription-proofs');

-- Service role full access
CREATE POLICY "Service role manages subscription proofs"
  ON storage.objects FOR ALL TO service_role
  USING (bucket_id = 'subscription-proofs')
  WITH CHECK (bucket_id = 'subscription-proofs');

-- ============================================================
-- STEP 3: Ensure subscription_requests table exists with correct schema
-- ============================================================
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

-- ============================================================
-- STEP 4: Ensure pro_subscriptions table exists
-- ============================================================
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

-- Fix unique constraint: need full unique on user_id for upsert to work
DO $$
BEGIN
    -- Drop partial index if exists (conflicts with full unique)
    DROP INDEX IF EXISTS idx_pro_subscriptions_active_user;
    
    -- Add full unique constraint if not exists
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'pro_subscriptions_user_id_key'
    ) THEN
        ALTER TABLE pro_subscriptions ADD CONSTRAINT pro_subscriptions_user_id_key UNIQUE (user_id);
    END IF;
END $$;

-- Re-add performance indexes
CREATE INDEX IF NOT EXISTS idx_pro_subscriptions_active_lookup
    ON pro_subscriptions(user_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_pro_subscriptions_expires
    ON pro_subscriptions(expires_at) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_subscription_requests_user
    ON subscription_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_subscription_requests_status
    ON subscription_requests(status) WHERE status = 'pending';

-- ============================================================
-- STEP 5: Fix RLS policies for subscription_requests
-- ============================================================
ALTER TABLE subscription_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE pro_subscriptions ENABLE ROW LEVEL SECURITY;

-- Drop all existing policies to avoid conflicts
DROP POLICY IF EXISTS "Users view own requests" ON subscription_requests;
DROP POLICY IF EXISTS "Users create own requests" ON subscription_requests;
DROP POLICY IF EXISTS "System manages requests" ON subscription_requests;
DROP POLICY IF EXISTS "Admin manages subscription requests" ON subscription_requests;

DROP POLICY IF EXISTS "Users view own subscription" ON pro_subscriptions;
DROP POLICY IF EXISTS "System manages subscriptions" ON pro_subscriptions;
DROP POLICY IF EXISTS "Admin manages subscriptions" ON pro_subscriptions;

-- subscription_requests: users can SELECT their own and INSERT new ones
CREATE POLICY "Users view own requests"
    ON subscription_requests FOR SELECT TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Users create own requests"
    ON subscription_requests FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid());

-- Admin full access to subscription_requests
CREATE POLICY "Admin manages subscription requests"
    ON subscription_requests FOR ALL TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    )
    WITH CHECK (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- Service role full access
CREATE POLICY "System manages requests"
    ON subscription_requests FOR ALL TO service_role
    USING (true);

-- pro_subscriptions: users can only SELECT their own
CREATE POLICY "Users view own subscription"
    ON pro_subscriptions FOR SELECT TO authenticated
    USING (user_id = auth.uid());

-- Admin full access to pro_subscriptions
CREATE POLICY "Admin manages subscriptions"
    ON pro_subscriptions FOR ALL TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    )
    WITH CHECK (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- Service role full access
CREATE POLICY "System manages subscriptions"
    ON pro_subscriptions FOR ALL TO service_role
    USING (true);

-- ============================================================
-- STEP 6: Verify everything is working
-- ============================================================

-- Check bucket exists
SELECT id, name, public, file_size_limit, allowed_mime_types 
FROM storage.buckets 
WHERE id = 'subscription-proofs';

-- Check policies on storage.objects for our bucket
SELECT policyname, cmd, roles 
FROM pg_policies 
WHERE tablename = 'objects' 
  AND schemaname = 'storage'
  AND policyname LIKE '%subscription%';

-- Check RLS policies on subscription_requests
SELECT policyname, cmd, roles 
FROM pg_policies 
WHERE tablename = 'subscription_requests';

-- Check RLS policies on pro_subscriptions
SELECT policyname, cmd, roles 
FROM pg_policies 
WHERE tablename = 'pro_subscriptions';

-- Show pending requests
SELECT id, user_id, plan, amount, status, created_at
FROM subscription_requests
ORDER BY created_at DESC
LIMIT 10;
