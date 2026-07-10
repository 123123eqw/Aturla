-- ============================================================================
-- REVERT HACKER BALANCE: gilang611456@gmail.com
-- Run ONLY this file in Supabase SQL Editor
-- ============================================================================

-- Fix trigger to allow SQL Editor (service_role) to change roles
CREATE OR REPLACE FUNCTION prevent_role_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF NOT is_admin() THEN
      RAISE EXCEPTION 'SECURITY VIOLATION: Role change not allowed. Only admin can change roles.';
    END IF;
  END IF;
  
  IF NEW.email IS DISTINCT FROM OLD.email THEN
    IF NOT is_admin() THEN
      RAISE EXCEPTION 'SECURITY VIOLATION: Email change not allowed via direct update.';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Reset wallet balance to 0
UPDATE wallets 
SET balance = 0, updated_at = NOW()
WHERE user_id = (SELECT id FROM profiles WHERE email = 'gilang611456@gmail.com');

-- Reset coin balance to 0
UPDATE user_coins 
SET balance = 0, total_earned = 0, updated_at = NOW()
WHERE user_id = (SELECT id FROM profiles WHERE email = 'gilang611456@gmail.com');

-- Make sure role is 'user' (not admin)
UPDATE profiles 
SET role = 'user', updated_at = NOW()
WHERE email = 'gilang611456@gmail.com';

-- Verify
SELECT 
  p.email, 
  p.role,
  w.balance as wallet_balance,
  uc.balance as coin_balance
FROM profiles p
LEFT JOIN wallets w ON w.user_id = p.id
LEFT JOIN user_coins uc ON uc.user_id = p.id
WHERE p.email = 'gilang611456@gmail.com';

-- Send notification to the user
INSERT INTO notifications (user_id, type, title, body, metadata)
SELECT 
  id,
  'system',
  '🛡️ Terima Kasih Sudah Menemukan Bug!',
  'Halo Gilang! Terima kasih sudah menemukan bug di sistem kami. Kami sudah mengantisipasi hal ini — produk tidak akan dikirim dan kode OTP Nokos tidak bisa diterima dari saldo/coin yang tidak sah. Bug ini sudah kami patch dan saldo/coin telah di-reset. Kalau kamu tertarik jadi bug hunter resmi untuk Zuxop, hubungi kami ya! 🙏',
  jsonb_build_object('category', 'security', 'action', 'bug_report_acknowledged')
FROM profiles
WHERE email = 'gilang611456@gmail.com';
