-- ============================================
-- FIX: Add invoice_code column to wallet_topups
-- Error: 400 when inserting because column doesn't exist
-- Run this in Supabase SQL Editor
-- ============================================

-- Add invoice_code column if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'wallet_topups' AND column_name = 'invoice_code'
  ) THEN
    ALTER TABLE wallet_topups ADD COLUMN invoice_code TEXT;
  END IF;
END $$;

-- Add payment_proof_url column for upload bukti feature
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'wallet_topups' AND column_name = 'payment_proof_url'
  ) THEN
    ALTER TABLE wallet_topups ADD COLUMN payment_proof_url TEXT;
  END IF;
END $$;

-- Add unique index on invoice_code
CREATE UNIQUE INDEX IF NOT EXISTS idx_wallet_topups_invoice_code 
ON wallet_topups(invoice_code) WHERE invoice_code IS NOT NULL;

-- Ensure RLS policies allow insert with invoice_code
-- Drop and recreate insert policy to include invoice_code
DROP POLICY IF EXISTS "topups_insert" ON wallet_topups;
CREATE POLICY "topups_insert" ON wallet_topups 
  FOR INSERT TO authenticated 
  WITH CHECK (auth.uid() = user_id);

-- Ensure grant
GRANT ALL ON wallet_topups TO authenticated;
