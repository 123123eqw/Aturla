-- Fix orders_status_check constraint to include awaiting_confirmation
-- This allows users to mark orders as "awaiting_confirmation" after payment

-- First, drop the existing constraint
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;

-- Add the new constraint with all valid statuses
ALTER TABLE orders ADD CONSTRAINT orders_status_check 
CHECK (status IN ('pending', 'awaiting_confirmation', 'paid', 'processing', 'completed', 'cancelled', 'expired', 'refunded'));

-- Also ensure RLS allows updates for guests (if not already set)
-- This is handled separately in RLS policies

COMMENT ON CONSTRAINT orders_status_check ON orders IS 
'Status flow: pending → awaiting_confirmation → paid/processing → completed';
