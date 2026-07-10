-- ============================================================================
-- REFUND: Adnan Faishal (adnanfhaisal523@gmail.com)
-- Order: whatsapp, virtual58, indonesia, +6283160265487
-- Harga: Rp 16.500
-- Alasan: OTP berhasil diterima di 5SIM tapi tidak terkirim ke web karena bug polling
-- ============================================================================

-- 1. Refund saldo ke wallet Adnan Faishal
SELECT secure_wallet_credit(
  (SELECT id FROM profiles WHERE email = 'adnanfhaisal523@gmail.com'),
  16500,
  'Refund Nokos: OTP tidak terkirim ke web karena bug sistem (whatsapp +6283160265487)',
  'nokos_refund',
  NULL
);

-- 2. Update order status dan tandai sudah refund
UPDATE nokos_orders
SET status = 'TIMEOUT',
    refunded_at = NOW()
WHERE phone = '+6283160265487'
  AND service = 'whatsapp'
  AND created_at::date = '2026-05-30'
  AND refunded_at IS NULL;

-- 3. Kirim notifikasi ke user
INSERT INTO notifications (user_id, type, title, body, link, is_read, metadata)
SELECT 
  id,
  'system',
  '💰 Refund Berhasil - Rp 16.500',
  'Saldo Rp 16.500 telah dikembalikan ke wallet Anda untuk order Nokos WhatsApp (+6283160265487). Maaf atas ketidaknyamanannya, kami sudah memperbaiki sistem agar OTP terkirim dengan benar.',
  '/dashboard/wallet',
  false,
  jsonb_build_object('category', 'refund', 'amount', 16500, 'service', 'whatsapp')
FROM profiles
WHERE email = 'adnanfhaisal523@gmail.com';

-- 4. Verifikasi
SELECT 
  p.email,
  w.balance as wallet_balance,
  n.phone,
  n.status,
  n.refunded_at
FROM profiles p
LEFT JOIN wallets w ON w.user_id = p.id
LEFT JOIN nokos_orders n ON n.user_id = p.id AND n.phone = '+6283160265487'
WHERE p.email = 'adnanfhaisal523@gmail.com';
