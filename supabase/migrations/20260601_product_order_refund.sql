-- ============================================================
-- Product Order Refund System
-- Date: 2026-06-01
-- 
-- Rules:
--   1. Only admin can trigger refund (SECURITY DEFINER, checks caller role)
--   2. Order must be in status: paid | completed | processing
--   3. Cannot refund twice (idempotency via status = 'refunded')
--   4. Logged-in user  → credit wallet via secure_wallet_credit()
--   5. Guest user      → status = 'refunded', no wallet credit
--   6. Refunded orders are EXCLUDED from profit calculations
--   7. Atomic: order status flip + wallet credit in one transaction
-- ============================================================

BEGIN;

-- ─── 1. Add refund metadata columns to orders ───────────────
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS refunded_at   TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS refund_reason TEXT,
  ADD COLUMN IF NOT EXISTS refunded_by   UUID REFERENCES profiles(id) ON DELETE SET NULL;

-- Index for quick lookup of refunded orders
CREATE INDEX IF NOT EXISTS idx_orders_refunded_at
  ON orders(refunded_at)
  WHERE refunded_at IS NOT NULL;

-- ─── 2. Add 'refunded' to status constraint if not present ──
-- The base schema already includes 'refunded' in the CHECK, so this is a no-op guard.
DO $$
BEGIN
  -- Attempt to add the value; ignore if constraint already allows it
  ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
  ALTER TABLE orders ADD CONSTRAINT orders_status_check
    CHECK (status IN ('pending','paid','processing','completed','cancelled','expired','refunded'));
EXCEPTION WHEN OTHERS THEN
  NULL; -- constraint already correct
END $$;

-- ─── 3. Core refund RPC ─────────────────────────────────────
CREATE OR REPLACE FUNCTION admin_refund_order(
  p_order_id   UUID,
  p_reason     TEXT DEFAULT 'Stok habis / dibatalkan oleh admin'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role  TEXT;
  v_order        RECORD;
  v_credit       JSONB;
  v_is_guest     BOOLEAN;
BEGIN
  -- ── Auth: only admin may call this ──────────────────────────
  SELECT role INTO v_caller_role
  FROM profiles
  WHERE id = auth.uid();

  IF v_caller_role IS DISTINCT FROM 'admin' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized: admin only');
  END IF;

  -- ── Fetch & lock the order row ───────────────────────────────
  SELECT id, user_id, customer_name, customer_email,
         final_amount, status, payment_method, payment_gateway,
         invoice_code, refunded_at
  INTO v_order
  FROM orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;

  -- ── Idempotency: already refunded? ──────────────────────────
  IF v_order.status = 'refunded' OR v_order.refunded_at IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order sudah direfund sebelumnya');
  END IF;

  -- ── Only refund paid/completed/processing orders ─────────────
  IF v_order.status NOT IN ('paid', 'completed', 'processing') THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', format('Tidak bisa refund order dengan status "%s"', v_order.status)
    );
  END IF;

  -- ── Determine guest vs logged-in ─────────────────────────────
  v_is_guest := (v_order.user_id IS NULL);

  -- ── Mark order as refunded (atomic claim) ────────────────────
  UPDATE orders
  SET
    status       = 'refunded',
    refunded_at  = NOW(),
    refund_reason = p_reason,
    refunded_by  = auth.uid(),
    updated_at   = NOW()
  WHERE id = p_order_id
    AND status != 'refunded';   -- extra guard against race

  -- ── Credit wallet for logged-in users ────────────────────────
  IF NOT v_is_guest AND v_order.final_amount > 0 THEN
    v_credit := secure_wallet_credit(
      v_order.user_id,
      v_order.final_amount,
      format('Refund order #%s — %s', v_order.invoice_code, p_reason),
      'order_refund',
      p_order_id
    );

    IF NOT COALESCE((v_credit->>'success')::boolean, false) THEN
      -- Roll back the status change so admin can retry
      UPDATE orders
      SET status = v_order.status, refunded_at = NULL,
          refund_reason = NULL, refunded_by = NULL, updated_at = NOW()
      WHERE id = p_order_id;

      RETURN jsonb_build_object(
        'success', false,
        'error', format('Gagal kredit wallet: %s', v_credit->>'error')
      );
    END IF;

    -- ── Notify user ──────────────────────────────────────────────
    INSERT INTO notifications (user_id, type, title, body, link, is_read, metadata)
    VALUES (
      v_order.user_id,
      'refund',
      '💰 Refund Berhasil',
      format('Saldo Rp %s telah dikembalikan ke wallet Anda untuk order #%s. Alasan: %s',
        to_char(v_order.final_amount, 'FM999,999,999'),
        v_order.invoice_code,
        p_reason
      ),
      '/dashboard/wallet',
      false,
      jsonb_build_object(
        'order_id',      p_order_id,
        'invoice_code',  v_order.invoice_code,
        'refund_amount', v_order.final_amount,
        'reason',        p_reason,
        'new_balance',   (v_credit->>'balance')::numeric
      )
    );
  END IF;

  -- ── Return result ─────────────────────────────────────────────
  RETURN jsonb_build_object(
    'success',        true,
    'order_id',       p_order_id,
    'invoice_code',   v_order.invoice_code,
    'refund_amount',  v_order.final_amount,
    'is_guest',       v_is_guest,
    'wallet_credited', NOT v_is_guest,
    'new_balance',    CASE WHEN NOT v_is_guest THEN (v_credit->>'balance')::numeric ELSE NULL END
  );
END;
$$;

-- Only authenticated users can call; the function itself enforces admin-only
GRANT EXECUTE ON FUNCTION admin_refund_order(UUID, TEXT) TO authenticated;

COMMENT ON FUNCTION admin_refund_order IS
  'Admin-only product order refund. Atomic: flips order status + credits wallet (logged-in users only). '
  'Guest orders get status=refunded but no wallet credit. Excluded from profit via status filter.';

-- ─── 4. Exclude refunded orders from profit RPC ──────────────
-- The existing get_daily_profit_chart already filters status IN ('paid','completed')
-- so refunded orders are automatically excluded. No change needed there.

-- ─── 5. Helper view: refunded orders summary (for admin) ─────
CREATE OR REPLACE VIEW admin_refunded_orders AS
SELECT
  o.id,
  o.invoice_code,
  o.customer_name,
  o.customer_email,
  o.final_amount,
  o.payment_method,
  o.payment_gateway,
  o.refund_reason,
  o.refunded_at,
  o.created_at,
  o.user_id,
  p.name  AS refunded_by_name,
  -- Was wallet credited?
  EXISTS (
    SELECT 1 FROM wallet_transactions wt
    WHERE wt.reference_id = o.id::text
      AND wt.reference_type = 'order_refund'
  ) AS wallet_credited
FROM orders o
LEFT JOIN profiles p ON p.id = o.refunded_by
WHERE o.status = 'refunded'
ORDER BY o.refunded_at DESC;

GRANT SELECT ON admin_refunded_orders TO authenticated;

COMMIT;

SELECT 'admin_refund_order RPC + refund columns created' AS result;
