-- ============================================================================
-- MIGRATION: Lock down guest_access_tokens (audit H-4)
-- Date: 2026-05-18
--
-- Problem
--   The previous SELECT policy on `guest_access_tokens` was `USING (true)` for
--   `anon` and `authenticated`, allowing any unauthenticated client to dump
--   every active token + linked customer email and order_id. Combined with
--   the public-facing /access/:token page, this leaked every guest order's
--   PII and any delivered account credentials embedded in `orders.items`.
--
-- Solution
--   Replace the open SELECT with a SECURITY DEFINER RPC that only returns
--   the order *if the caller already knows the token*. The token is never
--   listed; it can only be confirmed.
--
--   - `get_guest_order_by_token(p_token text)` returns the order details.
--   - The RPC also bumps the access_count atomically.
--   - The base table SELECT is denied for `anon`. The RPC is granted
--     EXECUTE to `anon, authenticated`.
--
-- This migration is idempotent (DROP POLICY IF EXISTS, CREATE OR REPLACE).
-- ============================================================================

-- 1. Drop any policy that grants open SELECT to anon on the token table.
DO $$
DECLARE
  pol_name text;
BEGIN
  FOR pol_name IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'guest_access_tokens'
      AND cmd = 'SELECT'
      AND ('anon' = ANY (roles) OR 'public' = ANY (roles))
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.guest_access_tokens', pol_name);
  END LOOP;
END $$;

-- 2. Make sure RLS is enabled, and explicitly deny anon SELECT.
ALTER TABLE public.guest_access_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "guest_tokens_no_anon_read" ON public.guest_access_tokens;
CREATE POLICY "guest_tokens_no_anon_read"
  ON public.guest_access_tokens FOR SELECT
  TO anon
  USING (false);

-- Service role and authenticated admins can still read (handled by other
-- pre-existing policies). If you have an admin SELECT policy, leave it alone.

-- 3. SECURITY DEFINER RPC: lookup an order by token.
--    Only returns rows when the token is active and not expired.
--    Increments access_count atomically.
CREATE OR REPLACE FUNCTION public.get_guest_order_by_token(p_token text)
RETURNS TABLE (
  id              uuid,
  invoice_code    text,
  customer_name   text,
  customer_email  text,
  customer_whatsapp text,
  status          text,
  total_amount    numeric,
  final_amount    numeric,
  items           jsonb,
  paid_at         timestamptz,
  created_at      timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token_row record;
BEGIN
  -- Bail out fast on bad input.
  IF p_token IS NULL OR length(p_token) < 8 OR length(p_token) > 256 THEN
    RETURN;
  END IF;

  SELECT t.order_id, t.is_active, t.expires_at
  INTO   v_token_row
  FROM   public.guest_access_tokens t
  WHERE  t.token = p_token
  LIMIT  1;

  IF NOT FOUND THEN RETURN; END IF;
  IF v_token_row.is_active IS NOT TRUE THEN RETURN; END IF;
  IF v_token_row.expires_at IS NOT NULL AND v_token_row.expires_at <= now() THEN RETURN; END IF;

  -- Bump access count without blocking the read.
  UPDATE public.guest_access_tokens
  SET    access_count = COALESCE(access_count, 0) + 1,
         last_accessed_at = now()
  WHERE  token = p_token;

  RETURN QUERY
  SELECT o.id, o.invoice_code, o.customer_name, o.customer_email,
         o.customer_whatsapp, o.status::text, o.total_amount, o.final_amount,
         o.items, o.paid_at, o.created_at
  FROM   public.orders o
  WHERE  o.id = v_token_row.order_id;
END
$$;

REVOKE ALL ON FUNCTION public.get_guest_order_by_token(text) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.get_guest_order_by_token(text) TO anon, authenticated, service_role;

-- 4. Companion RPC: check whether the order has any delivered account credentials.
--    Used by the InvoicePage to show the "Akses Produk" CTA without re-pulling
--    the full order via the open SELECT.
CREATE OR REPLACE FUNCTION public.get_guest_token_for_order(p_order_id uuid, p_email text)
RETURNS TABLE (
  token         text,
  has_accounts  boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_items jsonb;
  v_email text;
  v_token text;
  v_has_accounts boolean := false;
BEGIN
  IF p_order_id IS NULL THEN RETURN; END IF;

  SELECT o.customer_email, o.items
  INTO   v_email, v_items
  FROM   public.orders o
  WHERE  o.id = p_order_id
  LIMIT  1;

  IF NOT FOUND THEN RETURN; END IF;
  IF v_email IS NULL OR p_email IS NULL OR lower(v_email) <> lower(p_email) THEN
    RETURN;
  END IF;

  -- Detect delivered credentials in the items JSONB.
  IF v_items IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM jsonb_array_elements(v_items) AS itm
      WHERE  itm ? 'account_email' OR itm ? 'account_password'
    ) INTO v_has_accounts;
  END IF;

  SELECT t.token
  INTO   v_token
  FROM   public.guest_access_tokens t
  WHERE  t.order_id = p_order_id
    AND  t.is_active = true
    AND  (t.expires_at IS NULL OR t.expires_at > now())
  ORDER  BY t.created_at DESC
  LIMIT  1;

  RETURN QUERY SELECT v_token, v_has_accounts;
END
$$;

REVOKE ALL ON FUNCTION public.get_guest_token_for_order(uuid, text) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.get_guest_token_for_order(uuid, text) TO anon, authenticated, service_role;

-- ============================================================================
-- END
-- ============================================================================
SELECT 'guest_access_tokens locked + RPCs created' AS result;
