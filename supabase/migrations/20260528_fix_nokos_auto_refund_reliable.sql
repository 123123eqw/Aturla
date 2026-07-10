-- ============================================================
-- FIX: Nokos Auto-Refund — Reliable Database-Level Implementation
-- Date: 2026-05-28
-- ============================================================
-- 
-- MASALAH SERIUS:
-- Cron job `nokos_cron_sync_active_orders()` TIDAK PERNAH BEKERJA karena:
--   1. `app.settings.service_role_key` TIDAK di-set di database
--   2. Function langsung RETURN tanpa melakukan apa-apa
--   3. Akibatnya: order PENDING/RECEIVED tidak pernah di-timeout/refund otomatis
--   4. Refund hanya terjadi saat user buka dashboard (frontend trigger)
--
-- SOLUSI:
-- Ganti pendekatan dari "HTTP call ke edge function" menjadi 
-- "langsung proses di database level" menggunakan SQL function.
-- Ini TIDAK butuh service_role_key dan 100% reliable.
--
-- FLOW BARU:
-- 1. pg_cron setiap 2 menit → call nokos_auto_timeout_and_refund()
-- 2. Function langsung UPDATE status order yang expired → TIMEOUT
-- 3. Function langsung proses refund (update wallet + insert transaction)
-- 4. Tidak perlu HTTP call, tidak perlu service_role_key
-- ============================================================

BEGIN;

-- ═══════════════════════════════════════════════════════════════
-- 1. DROP old broken cron job
-- ═══════════════════════════════════════════════════════════════

-- Remove the old cron job that never worked
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'nokos-sync-active-orders') THEN
      PERFORM cron.unschedule('nokos-sync-active-orders');
      RAISE NOTICE 'Removed old broken cron job: nokos-sync-active-orders';
    END IF;
  END IF;
END $$;

-- ═══════════════════════════════════════════════════════════════
-- 2. CREATE reliable auto-timeout + refund function
-- ═══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.nokos_auto_timeout_and_refund()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _order RECORD;
  _wallet_balance numeric;
  _new_balance numeric;
  _refund_count integer := 0;
  _timeout_count integer := 0;
  _error_count integer := 0;
  _results jsonb := '[]'::jsonb;
BEGIN
  -- ─── STEP 1: Force-timeout orders that are expired ───
  -- Orders older than 20 minutes OR past their expires_at
  UPDATE nokos_orders
  SET 
    status = 'TIMEOUT',
    updated_at = now()
  WHERE 
    status IN ('PENDING', 'RECEIVED')
    AND refunded_at IS NULL
    AND otp IS NULL
    AND (
      -- Hard timeout: 20 minutes max
      created_at < now() - INTERVAL '20 minutes'
      OR
      -- Soft timeout: past expires_at
      (expires_at IS NOT NULL AND expires_at < now())
    );

  GET DIAGNOSTICS _timeout_count = ROW_COUNT;

  IF _timeout_count > 0 THEN
    RAISE NOTICE 'nokos_auto_timeout_and_refund: timed out % orders', _timeout_count;
  END IF;

  -- ─── STEP 2: Process refunds for ALL unrefunded failed orders ───
  -- This catches: TIMEOUT (just set above), CANCELED, BANNED
  -- Also catches orders that were already TIMEOUT/CANCELED/BANNED but missed refund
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
      -- Get current wallet balance
      SELECT balance INTO _wallet_balance
      FROM wallets
      WHERE user_id = _order.user_id
      FOR UPDATE;  -- Lock row to prevent race condition

      IF _wallet_balance IS NULL THEN
        RAISE WARNING 'nokos_auto_refund: wallet not found for user %', _order.user_id;
        _error_count := _error_count + 1;
        CONTINUE;
      END IF;

      -- Calculate new balance
      _new_balance := _wallet_balance + _order.price_idr;

      -- Update wallet balance
      UPDATE wallets
      SET balance = _new_balance, updated_at = now()
      WHERE user_id = _order.user_id;

      -- Create wallet transaction record
      INSERT INTO wallet_transactions (user_id, type, amount, description, reference_id, reference_type)
      VALUES (
        _order.user_id,
        'refund',
        _order.price_idr,
        format('Refund otomatis: Nokos %s (%s) — %s', 
          _order.service, _order.country,
          CASE _order.status
            WHEN 'CANCELED' THEN 'dibatalkan oleh provider'
            WHEN 'TIMEOUT' THEN 'timeout / kadaluarsa'
            WHEN 'BANNED' THEN 'nomor dibanned oleh provider'
            ELSE lower(_order.status)
          END
        ),
        _order.id,
        'nokos_order'
      );

      -- Mark order as refunded
      UPDATE nokos_orders
      SET 
        refunded_at = now(),
        refund_reason = 'auto_cron'
      WHERE id = _order.id;

      -- Create notification for user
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
            WHEN 'TIMEOUT' THEN 'kadaluarsa'
            WHEN 'BANNED' THEN 'diblokir'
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

  -- Build result summary
  _results := jsonb_build_object(
    'timestamp', now(),
    'timed_out', _timeout_count,
    'refunded', _refund_count,
    'errors', _error_count
  );

  IF _refund_count > 0 OR _timeout_count > 0 THEN
    RAISE NOTICE 'nokos_auto_timeout_and_refund: timeout=%, refunded=%, errors=%', 
      _timeout_count, _refund_count, _error_count;
  END IF;

  RETURN _results;
END;
$$;

-- Revoke public access — only callable by postgres/cron
REVOKE ALL ON FUNCTION public.nokos_auto_timeout_and_refund() FROM PUBLIC;

COMMENT ON FUNCTION public.nokos_auto_timeout_and_refund() IS 
  'Reliable auto-refund: runs every 2 min via pg_cron. Timeouts expired orders and refunds wallet directly in DB. No HTTP calls needed.';

-- ═══════════════════════════════════════════════════════════════
-- 3. SCHEDULE new reliable cron job
-- ═══════════════════════════════════════════════════════════════

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    -- Schedule: run every 2 minutes
    PERFORM cron.schedule(
      'nokos-auto-refund',
      '*/2 * * * *',
      'SELECT public.nokos_auto_timeout_and_refund();'
    );
    RAISE NOTICE 'pg_cron: nokos-auto-refund scheduled (every 2 minutes, database-level, no HTTP needed)';
  ELSE
    RAISE WARNING 'pg_cron not enabled! Enable it in Supabase Dashboard → Database → Extensions';
  END IF;
END $$;

-- ═══════════════════════════════════════════════════════════════
-- 4. IMMEDIATE FIX: Process all currently stuck orders NOW
-- ═══════════════════════════════════════════════════════════════

-- Run the function immediately to fix any currently stuck orders
SELECT public.nokos_auto_timeout_and_refund();

COMMIT;

-- ═══════════════════════════════════════════════════════════════
-- POST-MIGRATION NOTES
-- ═══════════════════════════════════════════════════════════════
--
-- WHAT THIS FIXES:
-- ✅ Orders stuck in PENDING/RECEIVED for hours → now auto-TIMEOUT after 20 min
-- ✅ Failed orders (TIMEOUT/CANCELED/BANNED) not refunded → now auto-refund
-- ✅ No dependency on service_role_key or HTTP calls
-- ✅ Runs every 2 minutes via pg_cron
-- ✅ Idempotent — safe to run multiple times
--
-- WHAT STILL WORKS (unchanged):
-- - Frontend sync (nokos-sync-all-orders) still works as safety net
-- - Frontend check-order still polls 5SIM for real-time status
-- - Edge function nokos-cron-sync-active still works IF service_role_key is set
--
-- LIMITATION:
-- This function does NOT poll 5SIM API (can't do HTTP from plpgsql easily).
-- It relies on the 20-minute hard timeout. If 5SIM marks an order as 
-- CANCELED/BANNED before 20 min, the status update still depends on:
--   a) Frontend polling (nokos-check-order)
--   b) Edge function cron (if service_role_key is configured)
--
-- For faster detection of CANCELED/BANNED (before 20 min timeout):
-- Option 1: Configure app.settings.service_role_key in Supabase Dashboard:
--   ALTER DATABASE postgres SET app.settings.service_role_key = 'your-key-here';
-- Option 2: Keep relying on frontend polling (user sees status within seconds)
--
-- ============================================================
