-- FIX: Re-activate all nokos_catalog entries that have stock > 0
-- The sync cron job's 2-hour deactivation window was too aggressive
-- and deactivated most entries when the sync failed/stopped running.
-- 
-- Run this in Supabase SQL Editor to immediately restore all countries:

-- Step 1: Re-activate all entries that have stock > 0
UPDATE nokos_catalog 
SET is_active = true 
WHERE stock > 0 AND is_active = false;

-- Step 2: Verify the fix - should show 180+ countries
SELECT COUNT(DISTINCT country) as total_countries 
FROM nokos_catalog 
WHERE is_active = true AND stock > 0;

-- Step 3: Check top countries by product count
SELECT country, COUNT(*) as products, SUM(stock) as total_stock
FROM nokos_catalog 
WHERE is_active = true AND stock > 0
GROUP BY country 
ORDER BY products DESC 
LIMIT 20;
