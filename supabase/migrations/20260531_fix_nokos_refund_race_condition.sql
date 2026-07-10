-- ============================================================
-- FIX: Nokos Refund Race Condition (double-credit / lost-credit)
-- Date: 2026-05-31
-- ============================================================
--
-- PROBLEM:
-- Three independent processes can refund the SAME nokos order concurrently:
--   1. Frontend polling      → edge fn nokos-check-order  → nokos-process-refund
--   2. User cancel           → edge fn nokos-cancel-order → nokos-process-refund
--   3. pg_cron (this file)   → nokos_auto_timeout_and_refund()
--
-- The previous cron loop did:
--     SELECT ... WHERE refunded_at IS NULL          (read)
--     ... credit wallet ...
--     UPDATE nokos_orders SET refunded_at = now()   (write, much later)
--
-- Between the read and the write there is a window where the edge function
-- (or another cron tick) also sees refunded_at IS NULL and credits the wallet
-- a SECOND time. Net effect: user double-refunded, or — because the wallet was
-- read non-atomically — a concurrent debit clobbers the balance and a refund
-- is LOST.
--
-- FIX:
-- 1. Claim each order ATOMICALLY: `UPDATE ... SET refunded_at = now()
--    WHERE id = _id AND refunded_at IS NULL RETURNING ...`. Only the row that
--    actually flips refunded_at from NULL proceeds to credit. Every other
--    racing process gets 0 rows and skips.
-- 2. Credit the wallet via secure_wallet_credit() (row-locked FOR UPDATE),
--    the same primitive the edge function and checkout use — no read-then-write.
-- ============================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.nokos_auto_timeout_and_refund()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _order RECORD;
  _credit jsonb;
  _new_balance numeric;
  _refund_count integer := 0;
  _timeout_count integer := 0;
  _error_count integer := 0;
  _claimed boolean;
BEGIN
  -- ─── STEP 1: Force-timeout orders that are expired ───
  -- Orders older than 20 minutes OR past their expires_at, without an OTP.
  UPDATE nokos_orders
  SET
    status = 'TIMEOUT',
    updated_at = now()
  WHERE
    status IN ('PENDING', 'RECEIVED')
    AND refunded_at IS NULL
    AND otp IS NULL
    AND (
      created_at < now() - INTERVAL '20 minutes'
      OR (expires_at IS NOT NULL AND expires_at < now())
    );

  GET DIAGNOSTICS _timeout_count = ROW_COUNT;

  -- ─── STEP 2: Refund ALL unrefunded failed orders, atomically ───
  FOR _order IN
    SELECT id, user_id, price_idr, status, service, country
    FROM nokos_orders
    WHERE status IN ('CANCELED', 'TIMEOUT', 'BANNED')
      AND refunded_at IS NULL
      AND price_idr > 0
    ORDER BY created_at ASC
    LIMIT 100  -- Safety limit per run
  LOOP
    BEGIN
      -- ── ATOMIC CLAIM ──────────────────────────────────────────────────
      -- Flip refunded_at NULL → now() in a single statement. If another
      -- process (edge fn or a previous loop iteration) already claimed it,
      -- this updates 0 rows and we skip crediting.
      UPDATE nokos_orders
      SET refunded_at = now(),
          refund_reason = 'auto_cron'
      WHERE id = _order.id
        AND refunded_at IS NULL;

      GET DIAGNOSTICS _claimed = ROW_COUNT;  -- ROW_COUNT > 0 ⇒ we won the claim

      IF NOT _claimed THEN
        -- Lost the race; another process is/already refunded this order.
        CONTINUE;
      END IF;

      -- ── CREDIT WALLET ATOMICALLY (row-locked RPC) ─────────────────────
      _credit := secure_wallet_credit(
        _order.user_id,
        _order.price_idr,
        format('Refund otomatis: Nokos %s (%s) — %s',
          _order.service, _order.country,
          CASE _order.status
            WHEN 'CANCELED' THEN 'dibatalkan oleh provider'
            WHEN 'TIMEOUT'  THEN 'timeout / kadaluarsa'
            WHEN 'BANNED'   THEN 'nomor dibanned oleh provider'
            ELSE lower(_order.status)
          END
        ),
        'nokos_order',
        _order.id
      );

      IF NOT COALESCE((_credit->>'success')::boolean, false) THEN
        -- Credit failed — release the claim so a later tick retries.
        UPDATE nokos_orders
        SET refunded_at = NULL, refund_reason = NULL
        WHERE id = _order.id;
        RAISE WARNING 'nokos_auto_refund: credit failed for order %: %', _order.id, _credit->>'error';
        _error_count := _error_count + 1;
        CONTINUE;
      END IF;

      _new_balance := (_credit->>'balance')::numeric;

      -- ── Notify user ───────────────────────────────────────────────────
      INSERT INTO notifications (user_id, type, title, body, link, is_read, metadata)
      VALUES (
        _order.user_id,
        'refund',
        '💰 Refund Berhasil Diproses',
        format('Saldo Rp %s telah dikembalikan ke wallet Anda. Order Nokos %s (%s) — %s.',
          to_char(_order.price_idr, 'FM999,999,999'),
          _order.service, _order.country,
          CASE _order.status
            WHEN 'CANCELED' THEN 'dibatalkan'
            WHEN 'TIMEOUT'  THEN 'kadaluarsa'
            WHEN 'BANNED'   THEN 'diblokir'
            ELSE lower(_order.status)
          END
        ),
        '/dashboard/wallet',
        false,
        jsonb_build_object(
          'order_id', _order.id,
          'order_type', 'nokos',
          'service', _order.service,
          'country', _order.country,
          'refund_amount', _order.price_idr,
          'new_balance', _new_balance,
          'status', _order.status
        )
      );

      _refund_count := _refund_count + 1;

    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'nokos_auto_refund: failed for order %: % %', _order.id, SQLERRM, SQLSTATE;
      _error_count := _error_count + 1;
    END;
  END LOOP;

  IF _refund_count > 0 OR _timeout_count > 0 THEN
    RAISE NOTICE 'nokos_auto_timeout_and_refund: timeout=%, refunded=%, errors=%',
      _timeout_count, _refund_count, _error_count;
  END IF;

  RETURN jsonb_build_object(
    'timestamp', now(),
    'timed_out', _timeout_count,
    'refunded', _refund_count,
    'errors', _error_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.nokos_auto_timeout_and_refund() FROM PUBLIC;

COMMENT ON FUNCTION public.nokos_auto_timeout_and_refund() IS
  'Reliable auto-refund (race-safe v2): atomic refunded_at claim + secure_wallet_credit row-lock. Runs every 2 min via pg_cron. Safe to run concurrently with edge-function refunds.';

-- Reconcile any orders left in a half-state from the OLD non-atomic version:
-- failed orders that were marked refunded_at but never produced a wallet
-- transaction would be invisible to this guard. We do NOT auto-credit those
-- here (could double-pay); surface them for manual review instead.
DO $$
DECLARE
  _suspect integer;
BEGIN
  SELECT count(*) INTO _suspect
  FROM nokos_orders o
  WHERE o.refunded_at IS NOT NULL
    AND o.price_idr > 0
    AND NOT EXISTS (
      SELECT 1 FROM wallet_transactions t
      WHERE t.reference_id = o.id::text
        AND t.reference_type = 'nokos_order'
        AND t.type IN ('refund', 'credit')
    );
  IF _suspect > 0 THEN
    RAISE WARNING 'nokos refund reconciliation: % order(s) marked refunded but have no wallet_transaction. Review manually (see FIX_NOKOS_REFUND_NOW.sql).', _suspect;
  END IF;
END $$;

COMMIT;

-- Run once immediately to clear any currently-stuck orders with the new logic.
SELECT public.nokos_auto_timeout_and_refund();
