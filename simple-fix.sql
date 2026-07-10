-- Simple fix for awaiting_confirmation status
-- Run this in Supabase SQL Editor

-- Drop and recreate constraint
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;

ALTER TABLE orders ADD CONSTRAINT orders_status_check 
CHECK (status IN ('pending', 'awaiting_confirmation', 'paid', 'processing', 'completed', 'cancelled', 'expired', 'failed', 'refunded'));

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_awaiting_confirmation ON orders(status) 
WHERE status = 'awaiting_confirmation';

-- Simple verification
SELECT conname 
FROM pg_constraint 
WHERE conrelid = 'orders'::regclass 
AND contype = 'c'
AND conname = 'orders_status_check';
