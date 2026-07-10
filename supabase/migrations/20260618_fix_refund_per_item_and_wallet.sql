-- ============================================================
-- FIX: Partial/Per-Item Refund + Wallet Credit Bug
-- Date: 2026-06-18
--
-- BUG 1: Admin cannot refund individual items from an order.
--         Only full-order refund is supported.
-- FIX 1: Add p_refund_items parameter to admin_refund_order.
--         Admin can now specify which items (and how many units)
--         to refund. Partial refunds keep order status unchanged;
--         full refunds set status = 'refunded'.
--
-- BUG 2: After refund, wallet balance is NOT credited to user.
--         Root cause: admin_refund_order delegated to
--         secure_wallet_credit() which can fail silently due to
--         RLS/auth context issues when called from another
--         SECURITY DEFINER function.
-- FIX 2: Handle wallet credit INLINE within admin_refund_order
--         (SECURITY DEFINER bypasses RLS). Use type='refund'
--         which is in the original wallet_transactions constraint.
-- ============================================================

BEGIN;

-- ─── 1. Add partial-refund tracking column ──────────────────
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS refunded_items JSONB DEFAULT '[]';

COMMENT ON COLUMN orders.refunded_items IS
  'Array of refunded line items: [{item_index, product_name, quantity_refunded, refund_amount}]';

-- ─── 2. Drop old function (signature changes) ──────────────
DROP FUNCTION IF EXISTS admin_refund_order(UUID, TEXT);

-- ─── 3. New admin_refund_order with per-item + inline wallet ─
CREATE OR REPLACE FUNCTION admin_refund_order(
  p_order_id     UUID,
  p_reason       TEXT DEFAULT 'Dibatalkan oleh admin',
  p_refund_items JSONB DEFAULT NULL
  -- p_refund_items format (optional):
  --   [{ "item_index": 0, "quantity": 2 }, { "item_index": 1, "quantity": 1 }]
  --   If NULL → full order refund (backward-compatible)
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role   TEXT;
  v_order         RECORD;
  v_is_guest      BOOLEAN;
  v_items         JSONB;
  v_refund_amount NUMERIC := 0;
  v_is_partial    BOOLEAN := false;
  v_already_ref   JSONB;
  v_new_refunded  JSONB := '[]'::JSONB;
  -- wallet
  v_wallet_id     UUID;
  v_balance_before NUMERIC;
  v_balance_after  NUMERIC;
  -- item loop vars
  v_entry         JSONB;
  v_idx           INTEGER;
  v_req_qty       INTEGER;
  v_item          JSONB;
  v_item_qty      INTEGER;
  v_item_price    NUMERIC;
  v_refund_qty    INTEGER;
  v_item_total    NUMERIC;
BEGIN
  -- ── Auth: only admin ─────────────────────────────────────
  SELECT role INTO v_caller_role
  FROM profiles WHERE id = auth.uid();

  IF v_caller_role IS DISTINCT FROM 'admin' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized: admin only');
  END IF;

  -- ── Fetch & lock order ───────────────────────────────────
  SELECT * INTO v_order
  FROM orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;

  -- ── Already fully refunded? ──────────────────────────────
  IF v_order.status = 'refunded' OR v_order.refunded_at IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order sudah direfund sebelumnya');
  END IF;

  -- ── Only refund paid/completed/processing ────────────────
  IF v_order.status NOT IN ('paid', 'completed', 'processing') THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', format('Tidak bisa refund order dengan status "%s"', v_order.status)
    );
  END IF;

  v_is_guest := (v_order.user_id IS NULL);
  v_items     := COALESCE(v_order.items, '[]'::JSONB);
  v_already_ref := COALESCE(v_order.refunded_items, '[]'::JSONB);

  -- ── Calculate refund amount ──────────────────────────────
  IF p_refund_items IS NULL OR jsonb_array_length(p_refund_items) = 0 THEN
    -- ═══ FULL REFUND (backward-compatible) ═══
    v_refund_amount := v_order.final_amount;
    v_is_partial := false;

    -- Mark order as fully refunded
    UPDATE orders SET
      status         = 'refunded',
      refunded_at    = NOW(),
      refund_reason  = p_reason,
      refunded_by    = auth.uid(),
      refunded_items = '[]'::JSONB,
      updated_at     = NOW()
    WHERE id = p_order_id
      AND status != 'refunded';

  ELSE
    -- ═══ PARTIAL / PER-ITEM REFUND ═══
    FOR i IN 0..(jsonb_array_length(p_refund_items) - 1) LOOP
      v_entry   := p_refund_items -> i;
      v_idx     := COALESCE((v_entry ->> 'item_index')::INTEGER, -1);
      v_req_qty := COALESCE((v_entry ->> 'quantity')::INTEGER, 0);

      -- Validate index
      IF v_idx < 0 OR v_idx >= jsonb_array_length(v_items) THEN
        CONTINUE;
      END IF;

      v_item       := v_items -> v_idx;
      v_item_qty   := GREATEST(COALESCE((v_item ->> 'quantity')::INTEGER, 1), 1);
      v_item_price := COALESCE((v_item ->> 'price')::NUMERIC, 0);

      -- Clamp requested qty to actual qty
      v_refund_qty := LEAST(GREATEST(v_req_qty, 0), v_item_qty);

      IF v_refund_qty <= 0 OR v_item_price <= 0 THEN
        CONTINUE;
      END IF;

      v_item_total    := v_item_price * v_refund_qty;
      v_refund_amount := v_refund_amount + v_item_total;

      -- Build refunded_items entry
      v_new_refunded := v_new_refunded || jsonb_build_object(
        'item_index',       v_idx,
        'product_name',     COALESCE(v_item ->> 'product_name', 'Unknown'),
        'quantity_refunded', v_refund_qty,
        'refund_amount',    v_item_total
      );
    END LOOP;

    IF v_refund_amount <= 0 THEN
      RETURN jsonb_build_object('success', false, 'error', 'Tidak ada item yang valid untuk direfund');
    END IF;

    -- Merge with previously refunded items (if any)
    v_new_refunded := v_already_ref || v_new_refunded;

    -- Determine if this is a full or partial refund
    -- Full = refunded amount >= final_amount (with small tolerance for rounding)
    IF v_refund_amount >= (v_order.final_amount - 1) THEN
      v_is_partial := false;
      v_refund_amount := v_order.final_amount; -- cap to final_amount

      UPDATE orders SET
        status         = 'refunded',
        refunded_at    = NOW(),
        refund_reason  = p_reason,
        refunded_by    = auth.uid(),
        refunded_items = v_new_refunded,
        updated_at     = NOW()
      WHERE id = p_order_id
        AND status != 'refunded';
    ELSE
      v_is_partial := true;

      UPDATE orders SET
        refund_reason  = p_reason,
        refunded_by    = auth.uid(),
        refunded_items = v_new_refunded,
        updated_at     = NOW()
      WHERE id = p_order_id;
    END IF;
  END IF;

  -- ── Credit wallet for logged-in users (INLINE) ───────────
  --    We do NOT delegate to secure_wallet_credit() to avoid
  --    auth-context issues between SECURITY DEFINER functions.
  --    This function is already SECURITY DEFINER → bypasses RLS.
  IF NOT v_is_guest AND v_refund_amount > 0 THEN

    -- Get or create wallet (row-locked)
    SELECT id, balance INTO v_wallet_id, v_balance_before
    FROM wallets
    WHERE user_id = v_order.user_id
    FOR UPDATE;

    IF v_wallet_id IS NULL THEN
      INSERT INTO wallets (user_id, balance)
      VALUES (v_order.user_id, 0)
      RETURNING id, balance INTO v_wallet_id, v_balance_before;
    END IF;

    v_balance_after := v_balance_before + v_refund_amount;

    -- Update wallet balance
    UPDATE wallets
    SET balance = v_balance_after, updated_at = NOW()
    WHERE id = v_wallet_id;

    -- Insert wallet transaction (type='refund' is allowed by constraint)
    INSERT INTO wallet_transactions (
      user_id, wallet_id, type, amount,
      balance_before, balance_after,
      description, reference_type, reference_id, status
    ) VALUES (
      v_order.user_id, v_wallet_id, 'refund', v_refund_amount,
      v_balance_before, v_balance_after,
      format('Refund order #%s — %s', v_order.invoice_code, p_reason),
      'order_refund', p_order_id, 'success'
    );

    -- Notify user
    INSERT INTO notifications (
      user_id, type, title, body, link, is_read, metadata
    ) VALUES (
      v_order.user_id,
      'refund',
      '💰 Refund Berhasil',
      format(
        'Saldo Rp %s telah dikembalikan ke wallet Anda untuk order #%s. %sAlasan: %s',
        to_char(v_refund_amount, 'FM999,999,999'),
        v_order.invoice_code,
        CASE WHEN v_is_partial THEN '(Refund parsial) ' ELSE '' END,
        p_reason
      ),
      '/dashboard/wallet',
      false,
      jsonb_build_object(
        'order_id',      p_order_id,
        'invoice_code',  v_order.invoice_code,
        'refund_amount', v_refund_amount,
        'reason',        p_reason,
        'is_partial',    v_is_partial,
        'new_balance',   v_balance_after
      )
    );

  ELSIF v_is_guest THEN
    -- Guest: still update wallet if they have one (edge case)
    -- But typically guests don't have wallets, so just skip
    NULL;
  END IF;

  -- ── Audit log ────────────────────────────────────────────
  INSERT INTO audit_logs (action, user_id, table_name, record_id, new_data)
  VALUES (
    'order_refund',
    auth.uid(),
    'orders',
    p_order_id,
    jsonb_build_object(
      'invoice_code',   v_order.invoice_code,
      'refund_amount',  v_refund_amount,
      'is_guest',       v_is_guest,
      'is_partial',     v_is_partial,
      'wallet_credited', NOT v_is_guest,
      'reason',         p_reason,
      'items',          CASE WHEN p_refund_items IS NOT NULL THEN p_refund_items ELSE 'full'::jsonb END,
      'new_balance',    CASE WHEN NOT v_is_guest THEN v_balance_after ELSE NULL END
    )
  );

  -- ── Return result ────────────────────────────────────────
  RETURN jsonb_build_object(
    'success',         true,
    'order_id',        p_order_id,
    'invoice_code',    v_order.invoice_code,
    'refund_amount',   v_refund_amount,
    'is_guest',        v_is_guest,
    'wallet_credited', NOT v_is_guest AND v_refund_amount > 0,
    'is_partial',      v_is_partial,
    'refunded_items',  v_new_refunded,
    'new_balance',     CASE WHEN NOT v_is_guest THEN v_balance_after ELSE NULL END
  );

EXCEPTION WHEN OTHERS THEN
  -- Catch-all: return error instead of propagating exception
  -- This prevents silent failures
  RETURN jsonb_build_object(
    'success', false,
    'error',   format('Refund error: %s [%s]', SQLERRM, SQLSTATE)
  );
END;
$$;

-- Grant execute to authenticated (function enforces admin-only internally)
GRANT EXECUTE ON FUNCTION admin_refund_order(UUID, TEXT, JSONB) TO authenticated;

COMMENT ON FUNCTION admin_refund_order(UUID, TEXT, JSONB) IS
  'Admin-only product order refund with per-item support. '
  'Params: p_order_id, p_reason, p_refund_items (optional JSONB array of {item_index, quantity}). '
  'If p_refund_items is NULL → full refund. '
  'Wallet credit is handled INLINE (not via secure_wallet_credit) to avoid auth-context issues. '
  'Partial refunds keep order status; full refunds set status=refunded.';

-- ─── 4. Update admin_refunded_orders view ───────────────────
DROP VIEW IF EXISTS admin_refunded_orders;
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
  o.refunded_items,
  o.created_at,
  o.user_id,
  p.name  AS refunded_by_name,
  -- Was wallet credited?
  EXISTS (
    SELECT 1 FROM wallet_transactions wt
    WHERE wt.reference_id = o.id::text
      AND wt.reference_type = 'order_refund'
      AND wt.type = 'refund'
  ) AS wallet_credited
FROM orders o
LEFT JOIN profiles p ON p.id = o.refunded_by
WHERE o.status = 'refunded' OR o.refunded_items IS NOT NULL AND jsonb_array_length(o.refunded_items) > 0
ORDER BY o.refunded_at DESC;

GRANT SELECT ON admin_refunded_orders TO authenticated;

COMMIT;

SELECT 'admin_refund_order v2 — per-item refund + inline wallet credit' AS result;
