-- Add awaiting_confirmation status to orders table
-- Migration: 004_add_awaiting_confirmation_status.sql

-- First, drop the existing check constraint
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;

-- Note: orders.status uses TEXT type with CHECK constraint, not enum
-- Just update the check constraint to include awaiting_confirmation

-- Recreate the check constraint with all valid statuses
ALTER TABLE orders ADD CONSTRAINT orders_status_check 
  CHECK (status IN ('pending', 'awaiting_confirmation', 'paid', 'processing', 'completed', 'cancelled', 'expired', 'failed', 'refunded'));

-- Add index for better query performance on status
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

-- Add index for awaiting_confirmation orders specifically
CREATE INDEX IF NOT EXISTS idx_orders_awaiting_confirmation ON orders(status) 
WHERE status = 'awaiting_confirmation';

-- Add comment for documentation
COMMENT ON COLUMN orders.status IS 'Order status: pending, awaiting_confirmation, paid, cancelled, expired, failed, refunded';
