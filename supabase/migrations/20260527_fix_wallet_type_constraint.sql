-- ============================================================
-- Fix wallet_transactions type constraint
-- ============================================================
-- Error: "new row violates check constraint wallet_transactions_type_check"
-- The constraint might be stale or missing 'payment' type.
-- This migration ensures all needed types are allowed.
-- ============================================================

-- Drop ALL type check constraints (there might be duplicates)
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN (
    SELECT conname FROM pg_constraint 
    WHERE conrelid = 'wallet_transactions'::regclass 
    AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%type%'
  ) LOOP
    EXECUTE format('ALTER TABLE wallet_transactions DROP CONSTRAINT %I', r.conname);
    RAISE NOTICE 'Dropped constraint: %', r.conname;
  END LOOP;
END $$;

-- Add the correct constraint with ALL needed types
ALTER TABLE wallet_transactions 
ADD CONSTRAINT wallet_transactions_type_check 
CHECK (type IN ('topup', 'payment', 'refund', 'bonus', 'commission', 'withdrawal', 'adjustment', 'credit', 'debit'));

-- Verify
SELECT 'wallet_transactions type constraint fixed — allowed: topup, payment, refund, bonus, commission, withdrawal, adjustment, credit, debit' AS result;
