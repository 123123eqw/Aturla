-- Fixed SQL script to add awaiting_confirmation status
-- Run this manually in your Supabase SQL Editor

-- Step 1: Drop existing constraint if it exists
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;

-- Step 2: Add the updated constraint with awaiting_confirmation
ALTER TABLE orders ADD CONSTRAINT orders_status_check 
CHECK (status IN ('pending', 'awaiting_confirmation', 'paid', 'processing', 'completed', 'cancelled', 'expired', 'failed', 'refunded'));

-- Step 3: Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_awaiting_confirmation ON orders(status) 
WHERE status = 'awaiting_confirmation';

-- Step 4: Add comment for documentation
COMMENT ON COLUMN orders.status IS 'Order status: pending, awaiting_confirmation, paid, processing, completed, cancelled, expired, failed, refunded';

-- Step 5: Verify the constraint was added
SELECT conname, pg_get_constraintdef(oid) as constraint_def
FROM pg_constraint 
WHERE conrelid = 'orders'::regclass 
AND contype = 'c';
