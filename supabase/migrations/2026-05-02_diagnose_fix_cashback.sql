-- ============================================================================
-- MIGRATION: Diagnose and Fix Cashback Issues
-- Date: 2026-05-02
-- ============================================================================
-- Run this to diagnose why cashback is not being granted
-- ============================================================================

-- ============================================================================
-- 1. CHECK IF CASHBACK COLUMNS EXIST IN PRODUCT_VARIANTS
-- ============================================================================
SELECT 
    column_name, 
    data_type,
    column_default
FROM information_schema.columns 
WHERE table_name = 'product_variants' 
AND column_name IN ('cashback_type', 'cashback_value');

-- ============================================================================
-- 2. CHECK PRODUCT VARIANTS WITH CASHBACK CONFIGURED
-- ============================================================================
SELECT 
    id,
    name,
    price,
    cashback_type,
    cashback_value,
    CASE 
        WHEN cashback_type = 'percentage' THEN FLOOR(price * cashback_value / 100)
        ELSE cashback_value
    END as calculated_cashback
FROM product_variants 
WHERE cashback_value > 0
LIMIT 10;

-- ============================================================================
-- 3. CHECK RECENT ORDERS AND THEIR CASHBACK STATUS
-- ============================================================================
SELECT 
    o.id,
    o.invoice_code,
    o.user_id,
    o.status,
    o.coin_earned,
    o.paid_at,
    jsonb_array_length(o.items) as item_count,
    (
        SELECT COUNT(*) 
        FROM jsonb_array_elements(o.items) item
        WHERE item->>'variant_id' IS NOT NULL
    ) as items_with_variant
FROM orders o
WHERE o.status = 'paid'
AND o.paid_at > NOW() - INTERVAL '24 hours'
ORDER BY o.paid_at DESC
LIMIT 10;

-- ============================================================================
-- 4. CHECK IF EARN_COINS FUNCTION EXISTS
-- ============================================================================
SELECT 
    routine_name,
    routine_type
FROM information_schema.routines 
WHERE routine_name IN ('earn_coins', 'calculate_and_earn_cashback', 'process_payment_success')
AND routine_schema = 'public';

-- ============================================================================
-- 5. FIX: UPDATE process_payment_success_complete IF IT EXISTS (USED BY APP)
-- ============================================================================
-- Check if the app uses process_payment_success_complete or process_payment_success
SELECT 
    routine_name
FROM information_schema.routines 
WHERE routine_name LIKE '%payment_success%'
AND routine_schema = 'public';

-- ============================================================================
-- 6. CREATE/FIX process_payment_success_complete (if app uses this)
-- ============================================================================
DROP FUNCTION IF EXISTS process_payment_success_complete(UUID, TEXT, JSONB, TEXT);

CREATE OR REPLACE FUNCTION process_payment_success_complete(
    p_order_id UUID,
    p_gateway_ref TEXT DEFAULT NULL,
    p_gateway_payload JSONB DEFAULT '{}',
    p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_order RECORD;
    v_cashback_result JSONB;
    v_coin_result JSONB;
    v_affiliate_result JSONB;
BEGIN
    -- Get order with lock
    SELECT * INTO v_order
    FROM orders
    WHERE id = p_order_id
    FOR UPDATE;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Order not found');
    END IF;
    
    -- Idempotent check
    IF v_order.status IN ('paid', 'completed') THEN
        RETURN jsonb_build_object('success', true, 'message', 'Already processed');
    END IF;
    
    IF v_order.status != 'pending' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Order is not pending');
    END IF;
    
    -- Update order to paid
    UPDATE orders
    SET 
        status = 'paid',
        payment_status = 'paid',
        paid_at = NOW(),
        gateway_ref = COALESCE(p_gateway_ref, gateway_ref),
        gateway_payload = CASE WHEN p_gateway_payload != '{}'::jsonb THEN p_gateway_payload ELSE gateway_payload END,
        updated_at = NOW()
    WHERE id = p_order_id;
    
    -- Confirm coin spend (convert reserve -> spend)
    IF v_order.user_id IS NOT NULL AND COALESCE(v_order.coin_used, 0) > 0 THEN
        BEGIN
            v_coin_result := confirm_coin_spend(v_order.user_id, p_order_id);
            IF NOT (v_coin_result->>'success')::boolean THEN
                RAISE WARNING 'Coin spend confirmation failed: %', v_coin_result->>'error';
            END IF;
        EXCEPTION WHEN OTHERS THEN
            RAISE WARNING 'Coin spend confirmation error: %', SQLERRM;
        END;
    END IF;
    
    -- Calculate and earn cashback - WITH EXCEPTION HANDLING
    BEGIN
        v_cashback_result := calculate_and_earn_cashback(p_order_id);
        RAISE NOTICE 'Cashback result for order %: %', p_order_id, v_cashback_result;
    EXCEPTION WHEN OTHERS THEN
        v_cashback_result := jsonb_build_object('success', false, 'error', SQLERRM);
        RAISE WARNING 'Cashback calculation failed for order %: %', p_order_id, SQLERRM;
    END;
    
    -- Process affiliate commission
    BEGIN
        v_affiliate_result := process_affiliate_commission(p_order_id);
    EXCEPTION WHEN OTHERS THEN
        v_affiliate_result := jsonb_build_object('success', false, 'error', SQLERRM);
        RAISE WARNING 'Affiliate processing failed for order %: %', p_order_id, SQLERRM;
    END;
    
    -- Track user event
    IF v_order.user_id IS NOT NULL THEN
        BEGIN
            PERFORM log_security_event(
                v_order.user_id, 'payment_success', NULL, NULL, NULL,
                jsonb_build_object(
                    'order_id', p_order_id,
                    'amount', v_order.final_amount,
                    'coin_used', COALESCE(v_order.coin_used, 0),
                    'coin_earned', COALESCE((v_cashback_result->>'earned')::BIGINT, 0)
                )
            );
        EXCEPTION WHEN OTHERS THEN
            NULL; -- Ignore logging errors
        END;
    END IF;
    
    RETURN jsonb_build_object(
        'success', true,
        'order_id', p_order_id,
        'invoice_code', v_order.invoice_code,
        'coin_processed', v_coin_result,
        'cashback', v_cashback_result,
        'affiliate', v_affiliate_result
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT EXECUTE ON FUNCTION process_payment_success_complete(UUID, TEXT, JSONB, TEXT) TO authenticated;

-- ============================================================================
-- 7. FUNCTION TO MANUALLY GRANT CASHBACK FOR TESTING
-- ============================================================================
DROP FUNCTION IF EXISTS diagnose_order_cashback(UUID);

CREATE OR REPLACE FUNCTION diagnose_order_cashback(p_order_id UUID)
RETURNS JSONB AS $$
DECLARE
    v_order RECORD;
    v_item JSONB;
    v_variant RECORD;
    v_diagnostics JSONB := '[]'::jsonb;
    v_item_diag JSONB;
BEGIN
    SELECT * INTO v_order FROM orders WHERE id = p_order_id;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Order not found');
    END IF;
    
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_order.items)
    LOOP
        v_item_diag := jsonb_build_object(
            'product_name', v_item->>'product_name',
            'variant_id', v_item->>'variant_id',
            'price', v_item->>'price',
            'quantity', COALESCE((v_item->>'quantity')::INTEGER, 1)
        );
        
        IF v_item->>'variant_id' IS NOT NULL THEN
            SELECT pv.cashback_type, pv.cashback_value, pv.price, pv.name as variant_name
            INTO v_variant
            FROM product_variants pv
            WHERE pv.id = (v_item->>'variant_id')::UUID;
            
            IF FOUND THEN
                v_item_diag := v_item_diag || jsonb_build_object(
                    'variant_found', true,
                    'variant_name', v_variant.variant_name,
                    'cashback_type', v_variant.cashback_type,
                    'cashback_value', v_variant.cashback_value,
                    'calculated_cashback', CASE 
                        WHEN v_variant.cashback_type = 'percentage' THEN 
                            FLOOR((v_item->>'price')::NUMERIC * v_variant.cashback_value / 100)
                        ELSE v_variant.cashback_value 
                    END
                );
            ELSE
                v_item_diag := v_item_diag || jsonb_build_object('variant_found', false);
            END IF;
        ELSE
            v_item_diag := v_item_diag || jsonb_build_object('has_variant_id', false);
        END IF;
        
        v_diagnostics := v_diagnostics || v_item_diag;
    END LOOP;
    
    RETURN jsonb_build_object(
        'success', true,
        'order_id', p_order_id,
        'order_status', v_order.status,
        'user_id', v_order.user_id,
        'coin_earned', v_order.coin_earned,
        'item_diagnostics', v_diagnostics
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION diagnose_order_cashback(UUID) TO authenticated;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
SELECT 'Cashback diagnosis and fix functions created!' as result;
