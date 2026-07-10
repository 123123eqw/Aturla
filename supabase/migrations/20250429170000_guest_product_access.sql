-- =============================================
-- Guest Product Access System
-- Tabel untuk menyimpan token akses guest user
-- =============================================

-- Create guest_access_tokens table
CREATE TABLE IF NOT EXISTS public.guest_access_tokens (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id        uuid REFERENCES public.orders(id) ON DELETE CASCADE NOT NULL,
    token           text UNIQUE NOT NULL,
    customer_email  text NOT NULL,
    access_count    integer DEFAULT 0,
    max_access      integer DEFAULT 10,
    expires_at      timestamptz,
    is_active       boolean DEFAULT true,
    created_at      timestamptz DEFAULT now(),
    last_accessed_at timestamptz
);

-- Create index for faster token lookups
CREATE INDEX IF NOT EXISTS idx_guest_access_tokens_token 
    ON public.guest_access_tokens(token);

CREATE INDEX IF NOT EXISTS idx_guest_access_tokens_order_id 
    ON public.guest_access_tokens(order_id);

-- Enable RLS
ALTER TABLE public.guest_access_tokens ENABLE ROW LEVEL SECURITY;

-- Policy: Allow anyone to read active tokens (for guest access)
DROP POLICY IF EXISTS "Guest tokens readable by anyone with token" ON public.guest_access_tokens;
CREATE POLICY "Guest tokens readable by anyone with token"
    ON public.guest_access_tokens FOR SELECT
    USING (is_active = true);

-- Policy: Only admins can create/update/delete tokens
DROP POLICY IF EXISTS "Only admins can manage guest tokens" ON public.guest_access_tokens;
CREATE POLICY "Only admins can manage guest tokens"
    ON public.guest_access_tokens FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

-- =============================================
-- Function to generate guest access token
-- =============================================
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
    
    -- Generate new unique token (16 chars)
    v_token := encode(gen_random_bytes(12), 'hex');
    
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
-- Function to validate and record token access
-- Returns order data directly to avoid RLS issues
-- =============================================
DROP FUNCTION IF EXISTS validate_guest_access(text);
CREATE OR REPLACE FUNCTION validate_guest_access(
    p_token text
)
RETURNS TABLE (
    valid boolean,
    order_id uuid,
    customer_email text,
    message text,
    order_data jsonb,
    access_count integer,
    max_access integer,
    expires_at timestamptz
) AS $$
DECLARE
    v_token_record record;
    v_order record;
BEGIN
    -- Get token record
    SELECT * INTO v_token_record
    FROM public.guest_access_tokens
    WHERE token = p_token;
    
    -- Check if token exists
    IF v_token_record IS NULL THEN
        RETURN QUERY SELECT false, null::uuid, null::text, 'Token tidak valid'::text, null::jsonb, null::integer, null::integer, null::timestamptz;
        RETURN;
    END IF;
    
    -- Check if token is active
    IF NOT v_token_record.is_active THEN
        RETURN QUERY SELECT false, null::uuid, null::text, 'Token tidak aktif'::text, null::jsonb, null::integer, null::integer, null::timestamptz;
        RETURN;
    END IF;
    
    -- Check if token is expired
    IF v_token_record.expires_at IS NOT NULL AND v_token_record.expires_at < now() THEN
        RETURN QUERY SELECT false, null::uuid, null::text, 'Token sudah expired'::text, null::jsonb, null::integer, null::integer, null::timestamptz;
        RETURN;
    END IF;
    
    -- Check max access limit
    IF v_token_record.access_count >= v_token_record.max_access THEN
        RETURN QUERY SELECT false, null::uuid, null::text, 'Batas akses tercapai (maks 10x)'::text, null::jsonb, null::integer, null::integer, null::timestamptz;
        RETURN;
    END IF;
    
    -- Get order data directly (bypass RLS with SECURITY DEFINER)
    SELECT * INTO v_order
    FROM public.orders
    WHERE id = v_token_record.order_id;
    
    IF v_order IS NULL THEN
        RETURN QUERY SELECT false, null::uuid, null::text, 'Pesanan tidak ditemukan'::text, null::jsonb, null::integer, null::integer, null::timestamptz;
        RETURN;
    END IF;
    
    -- Update access count and last accessed
    UPDATE public.guest_access_tokens
    SET access_count = access_count + 1,
        last_accessed_at = now()
    WHERE id = v_token_record.id;
    
    RETURN QUERY SELECT 
        true, 
        v_token_record.order_id, 
        v_token_record.customer_email,
        'Akses valid'::text,
        to_jsonb(v_order) as order_data,
        v_token_record.access_count,
        v_token_record.max_access,
        v_token_record.expires_at;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- Function to revoke guest access token
-- =============================================
CREATE OR REPLACE FUNCTION revoke_guest_access(
    p_order_id uuid
)
RETURNS boolean AS $$
BEGIN
    UPDATE public.guest_access_tokens
    SET is_active = false
    WHERE order_id = p_order_id;
    
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- Function to reset guest access count (for admin when issues occur)
-- =============================================
CREATE OR REPLACE FUNCTION reset_guest_access_count(
    p_order_id uuid,
    p_additional_access integer DEFAULT 10
)
RETURNS boolean AS $$
BEGIN
    UPDATE public.guest_access_tokens
    SET access_count = 0,
        max_access = max_access + p_additional_access,
        is_active = true,
        expires_at = CASE 
            WHEN expires_at < now() THEN now() + interval '7 days'
            ELSE expires_at
        END
    WHERE order_id = p_order_id;
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- Function to get guest token info by order_id (for admin)
-- =============================================
CREATE OR REPLACE FUNCTION get_guest_token_by_order(
    p_order_id uuid
)
RETURNS TABLE (
    token text,
    access_count integer,
    max_access integer,
    is_active boolean,
    expires_at timestamptz,
    customer_email text
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        gat.token,
        gat.access_count,
        gat.max_access,
        gat.is_active,
        gat.expires_at,
        gat.customer_email
    FROM public.guest_access_tokens gat
    WHERE gat.order_id = p_order_id
    ORDER BY gat.created_at DESC
    LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- Enable realtime for guest_access_tokens
-- =============================================
do $$
begin
    if not exists (
        select 1 from pg_publication_tables 
        where pubname = 'supabase_realtime' 
        and schemaname = 'public' 
        and tablename = 'guest_access_tokens'
    ) then
        alter publication supabase_realtime add table public.guest_access_tokens;
    end if;
end $$;

-- =============================================
-- Trigger: Auto-generate token when order is paid (for guest orders)
-- =============================================
CREATE OR REPLACE FUNCTION auto_generate_guest_token()
RETURNS trigger AS $$
BEGIN
    -- Only generate token for guest orders (user_id is null) when status becomes paid
    IF NEW.user_id IS NULL 
       AND NEW.status IN ('paid', 'completed')
       AND (OLD.status IS NULL OR OLD.status NOT IN ('paid', 'completed')) THEN
        
        PERFORM generate_guest_access_token(
            NEW.id,
            NEW.customer_email,
            30  -- expires in 30 days
        );
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop existing trigger if exists
DROP TRIGGER IF EXISTS trigger_auto_guest_token ON public.orders;

-- Create trigger
CREATE TRIGGER trigger_auto_guest_token
    AFTER INSERT OR UPDATE OF status ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION auto_generate_guest_token();

-- =============================================
-- View for easy access to order with guest token
-- =============================================
CREATE OR REPLACE VIEW public.orders_with_guest_token AS
SELECT 
    o.*,
    gat.token as guest_token,
    gat.is_active as token_active,
    gat.expires_at as token_expires_at,
    gat.access_count as token_access_count
FROM public.orders o
LEFT JOIN public.guest_access_tokens gat ON o.id = gat.order_id AND gat.is_active = true;
