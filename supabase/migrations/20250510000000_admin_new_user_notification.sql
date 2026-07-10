-- =============================================
-- NOTIFICATION: Admin alert for new user registration
-- Created: May 10, 2026
-- 
-- Feature: Kirim notifikasi ke semua admin ketika ada user baru yang mendaftar
-- =============================================

-- =============================================
-- Trigger: profiles -> notifications (NEW USER)
-- =============================================
CREATE OR REPLACE FUNCTION notify_on_new_user_registration()
RETURNS TRIGGER AS $$
DECLARE
  v_admin_id UUID;
  v_user_email TEXT;
  v_user_name TEXT;
  v_user_phone TEXT;
BEGIN
  -- Hanya proses untuk INSERT operation (user baru)
  IF TG_OP = 'INSERT' THEN
    v_user_email := COALESCE(NEW.email, 'Unknown');
    v_user_name := COALESCE(NEW.name, NEW.email, 'User Baru');
    v_user_phone := COALESCE(NEW.phone, '-');

    -- Notify ALL admins about new user registration
    FOR v_admin_id IN SELECT id FROM public.profiles WHERE role = 'admin' LOOP
      PERFORM create_notification(
        v_admin_id,
        'ADMIN_NEW_USER',
        'User Baru Mendaftar',
        'User ' || v_user_name || ' (' || v_user_email || ') baru saja mendaftar. No. WhatsApp: ' || v_user_phone,
        '/admin/users',
        jsonb_build_object(
          'user_id', NEW.id,
          'email', NEW.email,
          'name', NEW.name,
          'phone', NEW.phone,
          'registered_at', NEW.created_at
        )
      );
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop existing trigger if exists
DROP TRIGGER IF EXISTS trigger_new_user_notification ON public.profiles;

-- Create trigger on profiles table
CREATE TRIGGER trigger_new_user_notification
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION notify_on_new_user_registration();

-- =============================================
-- Update NotificationBell TYPE_CONFIG (manual step for frontend)
-- =============================================
-- Add this to TYPE_CONFIG in NotificationBell.tsx:
-- ADMIN_NEW_USER: { emoji: '👤', bg: 'bg-indigo-100 dark:bg-indigo-900/30' }

COMMENT ON FUNCTION notify_on_new_user_registration() IS 
  'Trigger function to notify all admins when a new user registers';
