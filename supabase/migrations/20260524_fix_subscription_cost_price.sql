-- ============================================================================
-- MIGRATION: Add cost_price to subscription_requests
-- Date: 2026-05-24
-- Reason: Analytics needs to separate revenue vs cost (profit) for subscriptions
-- ============================================================================

-- Add cost_price column (modal/biaya operasional per subscription)
ALTER TABLE subscription_requests
  ADD COLUMN IF NOT EXISTS cost_price INTEGER NOT NULL DEFAULT 0;

-- Add notes for admin
COMMENT ON COLUMN subscription_requests.cost_price IS 
  'Harga modal/biaya operasional subscription ini (diisi admin saat approve)';

-- Update existing approved rows: default cost = 0 (unknown)
-- Admin can update manually via AdminSubscriptions

SELECT 'subscription_requests.cost_price column added' AS result;
