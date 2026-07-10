-- =============================================
-- FIX: Enable pgcrypto extension
-- Issue: gen_random_bytes() function requires pgcrypto extension
-- Error: "function gen_random_bytes(integer) does not exist"
-- =============================================

-- Enable pgcrypto extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Verify extension is installed
SELECT 
    extname, 
    extversion, 
    extnamespace::regnamespace as schema
FROM pg_extension 
WHERE extname = 'pgcrypto';
