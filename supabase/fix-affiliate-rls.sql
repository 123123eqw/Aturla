-- ============================================
-- FIX AFFILIATE ACTIVATION RLS POLICIES
-- Run this in Supabase SQL Editor
-- ============================================

-- 1. Allow users to insert their own affiliate vouchers
DROP POLICY IF EXISTS "allow_user_insert_own_voucher" ON vouchers;
CREATE POLICY "allow_user_insert_own_voucher"
ON vouchers
FOR INSERT
TO authenticated
WITH CHECK (affiliate_user_id = auth.uid());

-- 2. Allow users to update their own profile
DROP POLICY IF EXISTS "allow_users_update_own_profile" ON profiles;
CREATE POLICY "allow_users_update_own_profile"
ON profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- 3. Add affiliate columns to profiles if not exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'is_affiliate'
  ) THEN
    ALTER TABLE profiles ADD COLUMN is_affiliate BOOLEAN DEFAULT false;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'affiliate_code'
  ) THEN
    ALTER TABLE profiles ADD COLUMN affiliate_code TEXT;
  END IF;
END $$;

-- 4. Ensure vouchers table has required columns
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'vouchers' AND column_name = 'affiliate_user_id'
  ) THEN
    ALTER TABLE vouchers ADD COLUMN affiliate_user_id UUID REFERENCES profiles(id);
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'vouchers' AND column_name = 'commission_percent'
  ) THEN
    ALTER TABLE vouchers ADD COLUMN commission_percent NUMERIC DEFAULT 0;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'vouchers' AND column_name = 'used_count'
  ) THEN
    ALTER TABLE vouchers ADD COLUMN used_count INTEGER DEFAULT 0;
  END IF;
END $$;

-- Done!
SELECT 'Affiliate RLS policies fixed successfully!' as result;
