# Push Notification Setup Guide

## Overview
Sistem Push Notification Zuxop memungkinkan notifikasi tembus ke HP user bahkan saat browser tertutup total.

## Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Supabase DB   │────▶│  Edge Function   │────▶│  Push Server    │
│  (notifications)│     │ (kirim push)     │     │ (FCM/Web Push)  │
└─────────────────┘     └──────────────────┘     └────────┬────────┘
                              Trigger by:                  │
                              - Order created                │
                              - Payment update               │
                              - Manual notification          │
                              ┌─────────────────────────────┘
                              ▼
                    ┌──────────────────┐
                    │  Service Worker  │◄── Dijalankan OS
                    │  (terima push)   │    saat web tertutup
                    └────────┬─────────┘
                             │
                             ▼
                    ┌──────────────────┐
                    │ Push Notification│
                    │   di HP User     │
                    └──────────────────┘
```

## Setup Steps

### 1. Jalankan Migration Database
```bash
supabase db push
```

Atau jalankan SQL di Supabase Dashboard:
- Buka `supabase/migrations/20250427170000_push_notifications.sql`
- Copy isinya ke SQL Editor Supabase

### 2. Deploy Edge Function
```bash
# Set environment variables untuk edge function
supabase secrets set VAPID_PUBLIC_KEY=BOxtXucYcEqcZsBrSQ-VJwM99OviejwMZPfPN11A6Zy6VCbbs7S29XGK3mdzKbP7T_UZlB4D80Vcx-rcBmDCpMU
supabase secrets set VAPID_PRIVATE_KEY=sbEIP7pMr8WdkTWBQRpjL9XSSTDKxfaQ-he-zYOKQ0Q
supabase secrets set VAPID_SUBJECT=mailto:admin@zuxop.com

# Deploy function
supabase functions deploy send-push-notification
```

### 3. Update Environment Variables
Copy nilai dari `.env.example` ke `.env`:
```env
VITE_VAPID_PUBLIC_KEY=BOxtXucYcEqcZsBrSQ-VJwM99OviejwMZPfPN11A6Zy6VCbbs7S29XGK3mdzKbP7T_UZlB4D80Vcx-rcBmDCpMU
VAPID_PRIVATE_KEY=sbEIP7pMr8WdkTWBQRpjL9XSSTDKxfaQ-he-zYOKQ0Q
VAPID_SUBJECT=mailto:admin@zuxop.com
```

**Catatan Keamanan:**
- `VITE_VAPID_PUBLIC_KEY` - Bisa di frontend (client-safe)
- `VAPID_PRIVATE_KEY` - Hanya di server/edge function (JANGAN di frontend!)

### 4. Regenerate VAPID Keys (Optional)
Kalau mau ganti keys:
```bash
npx web-push generate-vapid-keys --json
```
Lalu update di semua tempat.

## Files Created

| File | Purpose |
|------|---------|
| `public/service-worker.js` | Handle push events & show notifications |
| `src/hooks/usePushNotifications.ts` | Hook untuk subscribe/unsubscribe |
| `src/components/pwa/PushNotificationSettings.tsx` | UI settings notifikasi |
| `supabase/functions/send-push-notification/index.ts` | Edge function kirim push |
| `supabase/migrations/20250427170000_push_notifications.sql` | Database schema |

## Usage

### Di User Dashboard/Settings Page:

```tsx
import { PushNotificationSettings } from '@/components/pwa';

function SettingsPage() {
  const userId = 'user-uuid';
  
  return (
    <div>
      <PushNotificationSettings userId={userId} />
    </div>
  );
}
```

### Manual Trigger Push:

```typescript
await supabase.functions.invoke('send-push-notification', {
  body: {
    userId: 'user-uuid',
    notification: {
      title: 'Halo! 👋',
      body: 'Ini test notifikasi',
      url: '/dashboard',
      type: 'test'
    }
  }
});
```

### Broadcast ke Semua User:

```typescript
await supabase.functions.invoke('send-push-notification', {
  body: {
    broadcast: true,
    notification: {
      title: 'Promo Spesial! 🎉',
      body: 'Diskon 50% hari ini saja!',
      url: '/products',
      type: 'promotion'
    }
  }
});
```

## Platform Support

| Platform | Support | Notes |
|----------|---------|-------|
| Android Chrome | ✅ Full | PWA install opsional tapi recommended |
| Android Firefox | ✅ Full | Support push notification |
| iOS Safari | ✅ 16.4+ | Harus install PWA (Add to Home Screen) |
| Desktop Chrome | ✅ Full | Notifikasi muncul di OS |
| Desktop Firefox | ✅ Full | Notifikasi muncul di OS |
| Desktop Safari | ✅ 16+ | macOS Ventura ke atas |

## Troubleshooting

### Notifikasi Tidak Muncul
1. Cek permission di browser settings
2. Cek console untuk error
3. Pastikan service worker terdaftar
4. Cek subscription ada di database

### Edge Function Error
```bash
# Cek logs
supabase functions logs send-push-notification --tail
```

### Database Error
Pastikan migration sudah di-run:
```sql
-- Cek table ada
SELECT * FROM push_subscriptions LIMIT 1;
```

## Security Best Practices

1. **Jangan expose private key** - Hanya di server/edge function
2. **Validate userId** - Pastikan user hanya subscribe untuk dirinya sendiri
3. **Encrypt subscription data** - Database menyimpan endpoint & keys dengan aman
4. **Rate limiting** - Batasi frequency push notification per user
5. **Allow user opt-out** - Selalu berikan opsi matikan notifikasi

## Testing Checklist

- [ ] Service Worker terdaftar (cek di DevTools > Application > Service Workers)
- [ ] Subscribe berhasil (cek database ada entry)
- [ ] Test notification muncul di perangkat
- [ ] Klik notifikasi buka app di URL yang benar
- [ ] Notifikasi masuk saat browser tertutup (PWA mode)
- [ ] Unsubscribe berfungsi (entry dihapus dari DB)

---

**Dibuat:** April 27, 2026  
**Versi:** 1.0
