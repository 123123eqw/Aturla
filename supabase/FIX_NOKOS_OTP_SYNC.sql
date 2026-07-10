-- ============================================================================
-- SYNC ALL NOKOS OTP FROM 5SIM DATA
-- Run this in Supabase SQL Editor
-- ============================================================================

-- Orders with OTP received (from 5SIM dashboard)
-- upstream_id 1018879749 → OTP: 419384 (Whatsapp, 10:32)
UPDATE nokos_orders SET otp = '419384', status = 'FINISHED'
WHERE upstream_id = '1018879749' AND (otp IS NULL OR otp = '');

-- upstream_id 1018811473 → OTP: 258310 (Whatsapp, 07:56)
UPDATE nokos_orders SET otp = '258310', status = 'FINISHED'
WHERE upstream_id = '1018811473' AND (otp IS NULL OR otp = '');

-- upstream_id 1018607663 → OTP: 361322 (Shopee, 29-05 23:47)
UPDATE nokos_orders SET otp = '361322', status = 'FINISHED'
WHERE upstream_id = '1018607663' AND (otp IS NULL OR otp = '');

-- Orders WITHOUT OTP (Code = 0 in 5SIM = no SMS received)
-- These should be TIMEOUT + refunded

-- upstream_id 1018905996 (Twitter/X, 11:24) → 0 SMS
UPDATE nokos_orders SET status = 'TIMEOUT'
WHERE upstream_id = '1018905996' AND status NOT IN ('TIMEOUT', 'CANCELED', 'FINISHED');

-- upstream_id 1018873484 (Twitter/X, 10:20) → 0 SMS
UPDATE nokos_orders SET status = 'TIMEOUT'
WHERE upstream_id = '1018873484' AND status NOT IN ('TIMEOUT', 'CANCELED', 'FINISHED');

-- upstream_id 1018833859 (Whatsapp, 08:59) → 0 SMS
UPDATE nokos_orders SET status = 'TIMEOUT'
WHERE upstream_id = '1018833859' AND status NOT IN ('TIMEOUT', 'CANCELED', 'FINISHED');

-- upstream_id 1018811974 (Whatsapp, 07:57) → 0 SMS
UPDATE nokos_orders SET status = 'TIMEOUT'
WHERE upstream_id = '1018811974' AND status NOT IN ('TIMEOUT', 'CANCELED', 'FINISHED');

-- upstream_id 1018620152 (Shopee, 00:08) → 0 SMS
UPDATE nokos_orders SET status = 'TIMEOUT'
WHERE upstream_id = '1018620152' AND status NOT IN ('TIMEOUT', 'CANCELED', 'FINISHED');

-- upstream_id 1018615319 (Shopee, 00:00) → 0 SMS
UPDATE nokos_orders SET status = 'TIMEOUT'
WHERE upstream_id = '1018615319' AND status NOT IN ('TIMEOUT', 'CANCELED', 'FINISHED');

-- upstream_id 1017292473 (Amazon Germany, 27-05) → 0 SMS
UPDATE nokos_orders SET status = 'TIMEOUT'
WHERE upstream_id = '1017292473' AND status NOT IN ('TIMEOUT', 'CANCELED', 'FINISHED');

-- Bulk fix: Any order older than 20 min still PENDING/RECEIVED without OTP → TIMEOUT
UPDATE nokos_orders
SET status = 'TIMEOUT'
WHERE status IN ('PENDING', 'RECEIVED')
  AND otp IS NULL
  AND created_at < NOW() - INTERVAL '20 minutes';

-- Verify results
SELECT 
  upstream_id,
  service,
  country,
  phone,
  status,
  otp,
  price_idr,
  refunded_at,
  created_at
FROM nokos_orders
WHERE created_at > NOW() - INTERVAL '4 days'
ORDER BY created_at DESC;
