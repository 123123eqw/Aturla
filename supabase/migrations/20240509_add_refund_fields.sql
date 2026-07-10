-- Add refund fields to nokos_orders table
ALTER TABLE nokos_orders 
ADD COLUMN refunded_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN refund_reason TEXT;

-- Add index for faster queries on refunded orders
CREATE INDEX idx_nokos_orders_refunded_at ON nokos_orders(refunded_at) WHERE refunded_at IS NOT NULL;
