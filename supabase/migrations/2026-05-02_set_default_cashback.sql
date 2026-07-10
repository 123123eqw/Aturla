-- ============================================================================
-- MIGRATION: Set Default Cashback for Products
-- Date: 2026-05-02
-- ============================================================================
-- Set default cashback 1% for all variants that don't have cashback configured
-- ============================================================================

-- ============================================================================
-- 1. UPDATE VARIANTS WITHOUT CASHBACK (Set 1% default)
-- ============================================================================
UPDATE product_variants 
SET 
    cashback_type = 'percentage',
    cashback_value = 1.0
WHERE 
    cashback_value IS NULL 
    OR cashback_value = 0;

-- ============================================================================
-- 2. VERIFY UPDATE
-- ============================================================================
SELECT 
    COUNT(*) as total_variants,
    COUNT(CASE WHEN cashback_value > 0 THEN 1 END) as with_cashback,
    COUNT(CASE WHEN cashback_value = 0 OR cashback_value IS NULL THEN 1 END) as without_cashback
FROM product_variants
WHERE is_active = true;

-- ============================================================================
-- 3. SHOW SAMPLE VARIANTS WITH CASHBACK
-- ============================================================================
SELECT 
    pv.id,
    pv.name,
    p.name as product_name,
    pv.price,
    pv.cashback_type,
    pv.cashback_value,
    CASE 
        WHEN pv.cashback_type = 'percentage' THEN FLOOR(pv.price * pv.cashback_value / 100)
        ELSE pv.cashback_value
    END as coin_reward
FROM product_variants pv
JOIN products p ON pv.product_id = p.id
WHERE pv.cashback_value > 0
AND pv.is_active = true
LIMIT 10;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
SELECT 'Default cashback set successfully!' as result;
