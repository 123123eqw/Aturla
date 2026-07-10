-- ============================================================================
-- FIX: Adnan Faishal - Order berhasil tapi saldonya ter-refund karena bug
-- Order: whatsapp, virtual58, indonesia, +6283160265487, Rp 16.500
-- Action: Potong saldo kembali + update status order jadi FINISHED
-- ============================================================================

-- 1. Potong saldo Rp 16.500 (karena order berhasil, refund seharusnya tidak terjadi)
SELECT secure_wallet_debit(
  (SELECT id FROM profiles WHERE email = 'adnanfhaisal523@gmail.com'),
  16500,
  'Koreksi: Order Nokos WhatsApp berhasil, refund dibatalkan (+6283160265487)',
  'nokos_correction',
  NULL
);

-- 2. Update order status jadi FINISHED (order berhasil)
-- Ganti 'OTP_DARI_5SIM' dengan OTP yang sebenarnya dari 5SIM dashboard
UPDATE nokos_orders
SET status = 'FINISHED',
    otp = 'OTP_DARI_5SIM',
    sms_text = 'OTP synced manually - order berhasil'
WHERE phone = '+6283160265487'
  AND service = 'whatsapp'
  AND created_at::date = '2026-05-30'
  AND created_at::time > '12:00';

-- 3. Hapus refunded_at (karena bukan refund)
UPDATE nokos_orders
SET refunded_at = NULL
WHERE phone = '+6283160265487'
  AND service = 'whatsapp'
  AND created_at::date = '2026-05-30'
  AND created_at::time > '12:00';

-- 4. Kirim notifikasi ke user dengan OTP-nya
INSERT INTO notifications (user_id, type, title, body, link, is_read, metadata)
SELECT 
  id,
  'order',
  '🔑 Kode OTP WhatsApp Anda',
  'Kode OTP untuk nomor +6283160265487: [GANTI_DENGAN_OTP]. Maaf atas keterlambatan, ada gangguan teknis yang sudah diperbaiki.',
  '/nokos',
  false,
  jsonb_build_object('category', 'nokos_otp', 'phone', '+6283160265487', 'service', 'whatsapp')
FROM profiles
WHERE email = 'adnanfhaisal523@gmail.com';

-- 5. Verifikasi
SELECT 
  p.email,
  w.balance as wallet_balance,
  n.phone,
  n.status,
  n.otp,
  n.refunded_at
FROM profiles p
LEFT JOIN wallets w ON w.user_id = p.id
LEFT JOIN nokos_orders n ON n.user_id = p.id AND n.phone = '+6283160265487' AND n.created_at::date = '2026-05-30'
WHERE p.email = 'adnanfhaisal523@gmail.com';
