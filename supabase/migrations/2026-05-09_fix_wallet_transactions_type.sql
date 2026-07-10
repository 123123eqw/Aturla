-- ============================================================================
-- MIGRATION: Fix wallet_transactions type constraint conflict
-- ============================================================================
-- Issue: wallet_transactions has conflicting type constraints between
--   - wallet-schema.sql: type IN ('credit', 'debit')
--   - schema.sql: type IN ('topup', 'payment', 'refund', 'bonus')
-- 
-- Functions credit_wallet and debit_wallet use 'credit'/'debit' but
-- constraint in schema.sql only allows 'topup'/'payment'/'refund'/'bonus'
--
-- Solution:
-- 1. Drop old constraint
-- 2. Migrate existing data: 'credit' -> 'topup', 'debit' -> 'payment'
-- 3. Add new constraint matching schema.sql
-- 4. Update functions to use new types
-- ============================================================================

-- ============================================================================
-- 1. DROP OLD CONSTRAINT (if exists)
-- ============================================================================
DO $$
BEGIN
    -- Check if old constraint exists and drop it
    IF EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'wallet_transactions_type_check' 
        AND conrelid = 'wallet_transactions'::regclass
    ) THEN
        ALTER TABLE wallet_transactions DROP CONSTRAINT wallet_transactions_type_check;
    END IF;
EXCEPTION WHEN OTHERS THEN
    NULL; -- Constraint might not exist
END $$;

-- ============================================================================
-- 2. UPDATE EXISTING DATA (if any)
-- ============================================================================
-- Migrate old type values to new ones
UPDATE wallet_transactions 
SET type = 'topup' 
WHERE type = 'credit' OR type IS NULL;

UPDATE wallet_transactions 
SET type = 'payment' 
WHERE type = 'debit';

-- ============================================================================
-- 3. ADD NEW CONSTRAINT (matching schema.sql)
-- ============================================================================
ALTER TABLE wallet_transactions 
ADD CONSTRAINT wallet_transactions_type_check 
CHECK (type IN ('topup', 'payment', 'refund', 'bonus'));

-- ============================================================================
-- 4. UPDATE credit_wallet FUNCTION
-- ============================================================================
CREATE OR REPLACE FUNCTION credit_wallet(
    p_user_id UUID,
    p_amount NUMERIC,
    p_description TEXT DEFAULT NULL,
    p_reference_type TEXT DEFAULT NULL,
    p_reference_id UUID DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
    v_wallet_id UUID;
    v_balance_before NUMERIC;
    v_balance_after NUMERIC;
BEGIN
    -- Get or create wallet
    v_wallet_id := get_or_create_wallet(p_user_id);
    
    -- Get current balance
    SELECT balance INTO v_balance_before FROM wallets WHERE id = v_wallet_id FOR UPDATE;
    
    -- Calculate new balance
    v_balance_after := v_balance_before + p_amount;
    
    -- Update wallet balance
    UPDATE wallets 
    SET balance = v_balance_after, updated_at = NOW()
    WHERE id = v_wallet_id;
    
    -- Insert transaction record with 'topup' type (was 'credit')
    INSERT INTO wallet_transactions (
        user_id, wallet_id, type, amount, 
        balance_before, balance_after, 
        description, reference_type, reference_id
    ) VALUES (
        p_user_id, v_wallet_id, 'topup', p_amount,
        v_balance_before, v_balance_after,
        p_description, p_reference_type, p_reference_id
    );
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 5. UPDATE debit_wallet FUNCTION
-- ============================================================================
CREATE OR REPLACE FUNCTION debit_wallet(
    p_user_id UUID,
    p_amount NUMERIC,
    p_description TEXT DEFAULT NULL,
    p_reference_type TEXT DEFAULT NULL,
    p_reference_id UUID DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
    v_wallet_id UUID;
    v_balance_before NUMERIC;
    v_balance_after NUMERIC;
BEGIN
    -- Get wallet
    SELECT id, balance INTO v_wallet_id, v_balance_before 
    FROM wallets WHERE user_id = p_user_id FOR UPDATE;
    
    -- Check if wallet exists
    IF v_wallet_id IS NULL THEN
        RAISE EXCEPTION 'Wallet not found';
    END IF;
    
    -- Check sufficient balance
    IF v_balance_before < p_amount THEN
        RAISE EXCEPTION 'Insufficient balance';
    END IF;
    
    -- Calculate new balance
    v_balance_after := v_balance_before - p_amount;
    
    -- Update wallet balance
    UPDATE wallets 
    SET balance = v_balance_after, updated_at = NOW()
    WHERE id = v_wallet_id;
    
    -- Insert transaction record with 'payment' type (was 'debit')
    INSERT INTO wallet_transactions (
        user_id, wallet_id, type, amount,
        balance_before, balance_after,
        description, reference_type, reference_id
    ) VALUES (
        p_user_id, v_wallet_id, 'payment', p_amount,
        v_balance_before, v_balance_after,
        p_description, p_reference_type, p_reference_id
    );
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 6. GRANT PERMISSIONS
-- ============================================================================
GRANT EXECUTE ON FUNCTION credit_wallet(UUID, NUMERIC, TEXT, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION debit_wallet(UUID, NUMERIC, TEXT, TEXT, UUID) TO authenticated;

-- ============================================================================
-- VERIFICATION
-- ============================================================================
SELECT 
    'wallet_transactions type constraint fixed' as status,
    (SELECT COUNT(*) FROM wallet_transactions WHERE type NOT IN ('topup', 'payment', 'refund', 'bonus')) as invalid_types_remaining;
