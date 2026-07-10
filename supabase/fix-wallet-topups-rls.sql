-- Fix RLS policies - DISABLE RLS ON PROFILES
-- Run this in Supabase SQL Editor

-- ============================================
-- STEP 1: COMPLETELY DISABLE RLS ON PROFILES
-- This prevents infinite recursion
-- ============================================

-- First drop ALL existing policies on profiles
DO $$ 
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN 
        SELECT policyname FROM pg_policies WHERE tablename = 'profiles'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON profiles', pol.policyname);
    END LOOP;
END $$;

-- Disable RLS on profiles table completely
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;

-- ============================================
-- STEP 2: CREATE/FIX WALLET_TOPUPS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS wallet_topups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  admin_notes TEXT,
  approved_at TIMESTAMPTZ,
  rejected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wallet_topups' AND column_name = 'rejected_at') THEN
    ALTER TABLE wallet_topups ADD COLUMN rejected_at TIMESTAMPTZ;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wallet_topups' AND column_name = 'approved_at') THEN
    ALTER TABLE wallet_topups ADD COLUMN approved_at TIMESTAMPTZ;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wallet_topups' AND column_name = 'admin_notes') THEN
    ALTER TABLE wallet_topups ADD COLUMN admin_notes TEXT;
  END IF;
END $$;

-- ============================================
-- FIX AFFILIATE VOUCHERS
-- Update existing affiliate vouchers to have 3% discount and 5% commission
-- ============================================
UPDATE vouchers 
SET 
  discount_value = 3,
  commission_percent = 5,
  max_commission = 50000
WHERE affiliate_user_id IS NOT NULL 
  AND discount_value = 0;

-- Add max_commission column if not exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vouchers' AND column_name = 'max_commission') THEN
    ALTER TABLE vouchers ADD COLUMN max_commission INTEGER DEFAULT NULL;
  END IF;
END $$;

ALTER TABLE wallet_topups DISABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_topups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "topups_select" ON wallet_topups;
DROP POLICY IF EXISTS "topups_insert" ON wallet_topups;
DROP POLICY IF EXISTS "topups_update" ON wallet_topups;
DROP POLICY IF EXISTS "Users can view their own topups" ON wallet_topups;
DROP POLICY IF EXISTS "Users can create their own topups" ON wallet_topups;
DROP POLICY IF EXISTS "Admins can view all topups" ON wallet_topups;
DROP POLICY IF EXISTS "Admins can update topups" ON wallet_topups;

-- Simple policies for wallet_topups
CREATE POLICY "topups_select" ON wallet_topups FOR SELECT TO authenticated USING (true);
CREATE POLICY "topups_insert" ON wallet_topups FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "topups_update" ON wallet_topups FOR UPDATE TO authenticated USING (true);

-- ============================================
-- STEP 3: CREATE/FIX WALLET_TRANSACTIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS wallet_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  type TEXT NOT NULL,
  reference_type TEXT,
  reference_id UUID,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE wallet_transactions DISABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "transactions_select" ON wallet_transactions;
DROP POLICY IF EXISTS "transactions_insert" ON wallet_transactions;
DROP POLICY IF EXISTS "Users can view their own transactions" ON wallet_transactions;

-- Policy: Users can view their own transactions
CREATE POLICY "Users can view their own transactions"
ON wallet_transactions
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Policy: Allow insert for authenticated users (for topup records)
CREATE POLICY "Authenticated users can insert transactions"
ON wallet_transactions
FOR INSERT
TO authenticated
WITH CHECK (true);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_user_id ON wallet_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_created_at ON wallet_transactions(created_at DESC);

-- Add wallet_balance column to profiles if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'wallet_balance'
  ) THEN
    ALTER TABLE profiles ADD COLUMN wallet_balance INTEGER DEFAULT 0;
  END IF;
END $$;

-- Grant necessary permissions
GRANT ALL ON wallet_topups TO authenticated;
GRANT ALL ON wallet_transactions TO authenticated;
