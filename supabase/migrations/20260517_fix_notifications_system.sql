-- ============================================================================
-- MIGRATION: Fix Missing Notifications System
-- Date: 2026-05-17
-- 
-- Issues Fixed:
-- 1. Regular users cannot query admin IDs (profiles RLS blocks it)
--    → Create a SECURITY DEFINER function to get admin IDs safely
-- 2. Edge functions insert admin notifications with user_id: null (violates NOT NULL)
--    → Fix by using proper admin IDs in edge functions
-- 3. No notification triggers for: topup submitted, ticket created/replied
--    → Add database triggers
-- 4. Admin notifications page only shows own user_id notifications
--    → Already works if admin IDs are used correctly
-- ============================================================================

-- ============================================================================
-- 1. CREATE SECURE FUNCTION TO GET ADMIN IDS (callable by any authenticated user)
--    This bypasses RLS so regular users can send notifications to admins
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_admin_ids()
RETURNS SETOF UUID AS $$
  SELECT id FROM public.profiles WHERE role = 'admin';
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Grant execute to authenticated users (they need this to send admin notifications)
GRANT EXECUTE ON FUNCTION public.get_admin_ids() TO authenticated;

-- ============================================================================
-- 2. CREATE RPC FUNCTION: notify_admins
--    Allows any authenticated user to send a notification to all admins
--    without needing to query profiles directly
-- ============================================================================
CREATE OR REPLACE FUNCTION public.notify_admins(
  p_type TEXT,
  p_title TEXT,
  p_body TEXT,
  p_link TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT NULL
) RETURNS VOID AS $$
DECLARE
  v_admin_id UUID;
BEGIN
  FOR v_admin_id IN SELECT public.get_admin_ids() LOOP
    INSERT INTO public.notifications (user_id, type, title, body, link, metadata, is_read)
    VALUES (v_admin_id, p_type, p_title, p_body, p_link, p_metadata, false);
  END LOOP;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'notify_admins error: %', SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.notify_admins(TEXT, TEXT, TEXT, TEXT, JSONB) TO authenticated;

-- ============================================================================
-- 3. TRIGGER: Notify admins when a new topup request is created
--    (backup trigger in case frontend notification fails due to RLS)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.notify_on_topup_request()
RETURNS TRIGGER AS $$
DECLARE
  v_admin_id UUID;
  v_user_name TEXT;
  v_formatted_amount TEXT;
BEGIN
  -- Only trigger on new pending topups
  IF NEW.status != 'pending' THEN
    RETURN NEW;
  END IF;

  -- Get user name
  SELECT COALESCE(name, email, 'User') INTO v_user_name
  FROM public.profiles WHERE id = NEW.user_id;

  v_formatted_amount := 'Rp ' || to_char(NEW.amount, 'FM999,999,999');

  -- Notify user: request submitted
  PERFORM create_notification(
    NEW.user_id,
    'topup',
    '💳 Request Top Up Dikirim',
    'Request top up sebesar ' || v_formatted_amount || ' berhasil dikirim. Menunggu konfirmasi admin.',
    '/dashboard/wallet',
    jsonb_build_object('topup_id', NEW.id, 'amount', NEW.amount, 'method', NEW.method, 'status', 'pending')
  );

  -- Notify all admins
  FOR v_admin_id IN SELECT public.get_admin_ids() LOOP
    PERFORM create_notification(
      v_admin_id,
      'admin_alert',
      '💳 Request Top Up Baru',
      v_user_name || ' mengajukan top up sebesar ' || v_formatted_amount || '. Harap segera verifikasi.',
      '/admin/topups',
      jsonb_build_object('topup_id', NEW.id, 'user_id', NEW.user_id, 'amount', NEW.amount, 'method', NEW.method)
    );
  END LOOP;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_notify_topup_request ON public.wallet_topups;
CREATE TRIGGER trg_notify_topup_request
  AFTER INSERT ON public.wallet_topups
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_topup_request();

-- ============================================================================
-- 4. TRIGGER: Notify user when topup is approved/rejected
-- ============================================================================
CREATE OR REPLACE FUNCTION public.notify_on_topup_status_change()
RETURNS TRIGGER AS $$
DECLARE
  v_formatted_amount TEXT;
BEGIN
  -- Only trigger when status changes from pending
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  IF OLD.status != 'pending' THEN
    RETURN NEW;
  END IF;

  v_formatted_amount := 'Rp ' || to_char(NEW.amount, 'FM999,999,999');

  IF NEW.status = 'approved' THEN
    PERFORM create_notification(
      NEW.user_id,
      'topup',
      '✅ Top Up Disetujui',
      'Top up sebesar ' || v_formatted_amount || ' telah disetujui. Saldo wallet Anda telah bertambah.',
      '/dashboard/wallet',
      jsonb_build_object('topup_id', NEW.id, 'amount', NEW.amount, 'status', 'approved')
    );
  ELSIF NEW.status = 'rejected' THEN
    PERFORM create_notification(
      NEW.user_id,
      'topup',
      '❌ Top Up Ditolak',
      'Top up sebesar ' || v_formatted_amount || ' ditolak.' || 
        CASE WHEN NEW.admin_notes IS NOT NULL AND NEW.admin_notes != '' 
          THEN ' Alasan: ' || NEW.admin_notes 
          ELSE ' Silakan hubungi admin untuk info lebih lanjut.' 
        END,
      '/dashboard/wallet',
      jsonb_build_object('topup_id', NEW.id, 'amount', NEW.amount, 'status', 'rejected', 'admin_notes', NEW.admin_notes)
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_notify_topup_status ON public.wallet_topups;
CREATE TRIGGER trg_notify_topup_status
  AFTER UPDATE ON public.wallet_topups
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_topup_status_change();

-- ============================================================================
-- 5. TRIGGER: Notify admin when a new support ticket is created
-- ============================================================================
CREATE OR REPLACE FUNCTION public.notify_on_ticket_created()
RETURNS TRIGGER AS $$
DECLARE
  v_admin_id UUID;
  v_user_name TEXT;
BEGIN
  -- Get user name
  SELECT COALESCE(name, email, 'User') INTO v_user_name
  FROM public.profiles WHERE id = NEW.user_id;

  -- Notify user: ticket created
  PERFORM create_notification(
    NEW.user_id,
    'ticket',
    '🎫 Tiket Dibuat',
    'Tiket #' || NEW.ticket_number || ' (' || NEW.subject || ') berhasil dibuat. Tim kami akan segera merespons.',
    '/dashboard/tickets',
    jsonb_build_object('ticket_id', NEW.id, 'ticket_number', NEW.ticket_number, 'category', NEW.category)
  );

  -- Notify all admins
  FOR v_admin_id IN SELECT public.get_admin_ids() LOOP
    PERFORM create_notification(
      v_admin_id,
      'admin_alert',
      '🎫 Tiket Baru: ' || NEW.subject,
      v_user_name || ' membuat tiket baru #' || NEW.ticket_number || ' (Kategori: ' || NEW.category || ', Prioritas: ' || NEW.priority || ')',
      '/admin/tickets',
      jsonb_build_object('ticket_id', NEW.id, 'ticket_number', NEW.ticket_number, 'user_id', NEW.user_id, 'category', NEW.category, 'priority', NEW.priority)
    );
  END LOOP;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_notify_ticket_created ON public.support_tickets;
CREATE TRIGGER trg_notify_ticket_created
  AFTER INSERT ON public.support_tickets
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_ticket_created();

-- ============================================================================
-- 6. TRIGGER: Notify on ticket message (reply)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.notify_on_ticket_reply()
RETURNS TRIGGER AS $$
DECLARE
  v_ticket RECORD;
  v_admin_id UUID;
  v_sender_name TEXT;
BEGIN
  -- Skip internal notes
  IF NEW.is_internal_note = true THEN
    RETURN NEW;
  END IF;

  -- Get ticket info
  SELECT id, ticket_number, subject, user_id INTO v_ticket
  FROM public.support_tickets WHERE id = NEW.ticket_id;

  IF v_ticket IS NULL THEN
    RETURN NEW;
  END IF;

  -- Get sender name
  SELECT COALESCE(name, email, 'User') INTO v_sender_name
  FROM public.profiles WHERE id = NEW.sender_id;

  IF NEW.is_admin = true THEN
    -- Admin replied → notify user
    PERFORM create_notification(
      v_ticket.user_id,
      'ticket',
      '💬 Balasan Tiket #' || v_ticket.ticket_number,
      'Admin membalas tiket Anda: ' || LEFT(NEW.message, 100) || CASE WHEN LENGTH(NEW.message) > 100 THEN '...' ELSE '' END,
      '/dashboard/tickets',
      jsonb_build_object('ticket_id', v_ticket.id, 'ticket_number', v_ticket.ticket_number, 'message_id', NEW.id)
    );
  ELSE
    -- User replied → notify all admins
    FOR v_admin_id IN SELECT public.get_admin_ids() LOOP
      PERFORM create_notification(
        v_admin_id,
        'admin_alert',
        '💬 Balasan Tiket #' || v_ticket.ticket_number,
        v_sender_name || ' membalas tiket: ' || LEFT(NEW.message, 100) || CASE WHEN LENGTH(NEW.message) > 100 THEN '...' ELSE '' END,
        '/admin/tickets',
        jsonb_build_object('ticket_id', v_ticket.id, 'ticket_number', v_ticket.ticket_number, 'user_id', v_ticket.user_id, 'message_id', NEW.id)
      );
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_notify_ticket_reply ON public.ticket_messages;
CREATE TRIGGER trg_notify_ticket_reply
  AFTER INSERT ON public.ticket_messages
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_ticket_reply();

-- ============================================================================
-- 7. TRIGGER: Notify on ticket status change
-- ============================================================================
CREATE OR REPLACE FUNCTION public.notify_on_ticket_status_change()
RETURNS TRIGGER AS $$
DECLARE
  v_status_label TEXT;
BEGIN
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  -- Map status to Indonesian label
  v_status_label := CASE NEW.status
    WHEN 'open' THEN 'Dibuka'
    WHEN 'in_progress' THEN 'Sedang Diproses'
    WHEN 'waiting_customer' THEN 'Menunggu Balasan Anda'
    WHEN 'waiting_admin' THEN 'Menunggu Admin'
    WHEN 'resolved' THEN 'Selesai'
    WHEN 'closed' THEN 'Ditutup'
    ELSE NEW.status
  END;

  -- Notify user about status change
  PERFORM create_notification(
    NEW.user_id,
    'ticket',
    '🎫 Status Tiket Diperbarui',
    'Tiket #' || NEW.ticket_number || ' status berubah menjadi: ' || v_status_label,
    '/dashboard/tickets',
    jsonb_build_object('ticket_id', NEW.id, 'ticket_number', NEW.ticket_number, 'old_status', OLD.status, 'new_status', NEW.status)
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_notify_ticket_status ON public.support_tickets;
CREATE TRIGGER trg_notify_ticket_status
  AFTER UPDATE ON public.support_tickets
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_ticket_status_change();

-- ============================================================================
-- 8. FIX: Nokos edge functions use user_id: null for admin notifications
--    We can't fix edge function code here, but we create a helper RPC
--    that edge functions should call instead of direct insert
-- ============================================================================
CREATE OR REPLACE FUNCTION public.create_admin_notification(
  p_type TEXT,
  p_title TEXT,
  p_body TEXT,
  p_link TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT NULL
) RETURNS VOID AS $$
DECLARE
  v_admin_id UUID;
BEGIN
  FOR v_admin_id IN SELECT public.get_admin_ids() LOOP
    INSERT INTO public.notifications (user_id, type, title, body, link, metadata, is_read)
    VALUES (v_admin_id, p_type, p_title, p_body, p_link, p_metadata, false);
  END LOOP;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'create_admin_notification error: %', SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.create_admin_notification(TEXT, TEXT, TEXT, TEXT, JSONB) TO authenticated;
-- Also allow service_role (for edge functions)
GRANT EXECUTE ON FUNCTION public.create_admin_notification(TEXT, TEXT, TEXT, TEXT, JSONB) TO service_role;

-- ============================================================================
-- DONE
-- ============================================================================
SELECT 'Notification system fixes applied successfully' AS result;
