-- Fix integer overflow for price_idr / cost_idr columns
-- Some NOKOS.CO.ID prices can exceed 2.1B IDR (integer max) after markup
-- Change to BIGINT (max ~9.2 quintillion)

-- nokosapi_catalog
ALTER TABLE public.nokosapi_catalog
  ALTER COLUMN cost_idr TYPE BIGINT USING cost_idr::BIGINT;

ALTER TABLE public.nokosapi_catalog
  ALTER COLUMN price_idr TYPE BIGINT USING price_idr::BIGINT;

-- nokos_catalog (same fix for consistency)
ALTER TABLE public.nokos_catalog
  ALTER COLUMN price_idr TYPE BIGINT USING price_idr::BIGINT;
