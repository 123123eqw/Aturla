-- =============================================
-- ALTERNATIVE FIX: Replace gen_random_bytes with pgcrypto-free implementation
-- Use this if you cannot enable pgcrypto extension
-- =============================================

-- Replace generate_guest_access_token function to not use gen_random_bytes
CREATE OR REPLACE FUNCTION generate_guest_access_token(
    p_order_id uuid,
    p_customer_email text,
    p_expires_days integer DEFAULT 30
)
RETURNS text AS $$
DECLARE
    v_token text;
    v_existing uuid;
BEGIN
    -- Check if token already exists for this order
    SELECT id INTO v_existing
    FROM public.guest_access_tokens
    WHERE order_id = p_order_id AND is_active = true;
    
    IF v_existing IS NOT NULL THEN
        -- Return existing token
        SELECT token INTO v_token
        FROM public.guest_access_tokens
        WHERE id = v_existing;
        RETURN v_token;
    END IF;
    
    -- Generate new unique token (32 chars hex) using MD5 + Random + Timestamp
    -- This doesn't require pgcrypto extension
    v_token := md5(random()::text || clock_timestamp()::text || p_order_id::text);
    
    -- Insert new token
    INSERT INTO public.guest_access_tokens (
        order_id,
        token,
        customer_email,
        expires_at
    ) VALUES (
        p_order_id,
        v_token,
        p_customer_email,
        CASE WHEN p_expires_days > 0 
            THEN now() + (p_expires_days || ' days')::interval 
            ELSE NULL 
        END
    );
    
    RETURN v_token;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- Option 2: Simpler version using just MD5 (no digest function needed)
-- Uncomment this if digest() function also not available
-- =============================================
/*
CREATE OR REPLACE FUNCTION generate_guest_access_token(
    p_order_id uuid,
    p_customer_email text,
    p_expires_days integer DEFAULT 30
)
RETURNS text AS $$
DECLARE
    v_token text;
    v_existing uuid;
BEGIN
    -- Check if token already exists for this order
    SELECT id INTO v_existing
    FROM public.guest_access_tokens
    WHERE order_id = p_order_id AND is_active = true;
    
    IF v_existing IS NOT NULL THEN
        SELECT token INTO v_token
        FROM public.guest_access_tokens
        WHERE id = v_existing;
        RETURN v_token;
    END IF;
    
    -- Generate token using MD5 hash (no extension needed)
    v_token := md5(random()::text || clock_timestamp()::text || p_order_id::text);
    
    INSERT INTO public.guest_access_tokens (
        order_id,
        token,
        customer_email,
        expires_at
    ) VALUES (
        p_order_id,
        v_token,
        p_customer_email,
        CASE WHEN p_expires_days > 0 
            THEN now() + (p_expires_days || ' days')::interval 
            ELSE NULL 
        END
    );
    
    RETURN v_token;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
*/
