# Abandoned Cart Recovery Setup Guide

## Overview
Sistem abandoned cart recovery akan mengirim reminder email dan WhatsApp ke user yang meninggalkan item di keranjang tanpa checkout.

## Features
- ⏰ **Reminder Otomatis**: Kirim setelah 30 menit cart tidak aktif
- 📧 **Email**: HTML email dengan template profesional
- 💬 **WhatsApp**: Fallback via WhatsApp Business API
- 🎉 **Diskon Otomatis**: 10% first reminder, 5% subsequent
- 📊 **Analytics**: Track recovery rate dan cart value

---

## Setup Steps

### 1. Database Migration

```bash
# Jalankan migration untuk membuat tabel carts
supabase migration up

# Atau manual via SQL Editor di Supabase Dashboard
# Copy isi dari: supabase/migrations/20260115_add_cart_recovery.sql
```

### 2. Environment Variables

Tambahkan ke `.env` dan Vercel Dashboard:

```bash
# Supabase (sudah ada)
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIs...

# Email (Resend - gratis 3000 email/bulan)
RESEND_API_KEY=re_xxxxxxxx

# WhatsApp (Fonnte atau provider lain)
WHATSAPP_API_KEY=your_fonnte_token
WHATSAPP_SENDER=Zuxop Store

# Site URL
SITE_URL=https://zuxop.com
```

**Daftar Resend**: https://resend.com (gratis 3000 email/bulan)
**Daftar Fonnte**: https://fonnte.com (WhatsApp gateway)

### 3. Deploy Edge Function

```bash
# Install Supabase CLI jika belum
npm install -g supabase

# Login
supabase login

# Link project
supabase link --project-ref your-project-ref

# Deploy function
supabase functions deploy abandoned-cart-reminder

# Set environment variables untuk function
supabase secrets set RESEND_API_KEY=re_xxxxxxxx
supabase secrets set WHATSAPP_API_KEY=your_fonnte_token
supabase secrets set WHATSAPP_SENDER="Zuxop Store"
supabase secrets set SITE_URL=https://zuxop.com
```

### 4. Setup Cron Job (Scheduled Function)

Di Supabase Dashboard:
1. Go to **Integrations** → **Cron Jobs**
2. Click **Create Job**
3. Configure:
   - **Name**: Abandoned Cart Reminder
   - **Schedule**: `*/30 * * * *` (every 30 minutes)
   - **HTTP Request**: 
     - Method: `POST`
     - URL: `https://your-project-ref.supabase.co/functions/v1/abandoned-cart-reminder`
     - Headers: `Authorization: Bearer your-anon-key`

Atau via SQL:
```sql
SELECT cron.schedule(
  'abandoned-cart-reminder',
  '*/30 * * * *',
  $$
  SELECT
    net.http_post(
      url:='https://your-project-ref.supabase.co/functions/v1/abandoned-cart-reminder',
      headers:='{"Authorization": "Bearer your-anon-key", "Content-Type": "application/json"}'::jsonb
    ) as request_id;
  $$
);
```

### 5. Update Profile Fields

Pastikan tabel `profiles` memiliki kolom:
- `whatsapp` - Nomor WhatsApp user
- `email_notifications` - Boolean, default true
- `whatsapp_notifications` - Boolean, default true

Migration sudah include ini, tapi verify:
```sql
SELECT column_name 
FROM information_schema.columns 
WHERE table_name = 'profiles' 
AND column_name IN ('whatsapp', 'email_notifications', 'whatsapp_notifications');
```

### 6. Frontend Integration

Cart service sudah dibuat di `src/services/cartService.ts`. Integrate dengan CartContext:

```typescript
import { cartService } from '@/services/cartService';

// Di CartContext atau komponen Cart:
const addToCart = async (product: Product, variant: Variant) => {
  const result = await cartService.addItem({
    product_id: product.id,
    variant_id: variant.id,
    quantity: 1,
    product_name: product.name,
    product_image: product.image,
    price: variant.price,
    original_price: variant.original_price,
  });
  
  if (result.success) {
    toast.success('Added to cart');
    refreshCart();
  }
};

// Sync cart saat login
const handleLogin = async () => {
  await cartService.syncGuestCartToUser(user.id);
};
```

### 7. Cart Recovery URL

Buat handler untuk URL recovery dengan discount code:

```typescript
// Di CartPage.tsx atau hook
useEffect(() => {
  const params = new URLSearchParams(window.location.search);
  const cartId = params.get('restore');
  const discountCode = params.get('discount');
  
  if (cartId) {
    // Restore cart dari database
    restoreCart(cartId);
  }
  
  if (discountCode) {
    // Apply discount otomatis
    applyDiscountCode(discountCode);
  }
}, []);
```

---

## Testing

### Test Email Reminder
```bash
# Insert test cart
INSERT INTO carts (user_id, items, total_amount, status, updated_at)
VALUES (
  'test-user-id',
  '[{"product_id": "1", "product_name": "Test Product", "price": 50000, "quantity": 1}]'::jsonb,
  50000,
  'active',
  now() - interval '35 minutes'
);

# Trigger function manually
curl -X POST \
  https://your-project-ref.supabase.co/functions/v1/abandoned-cart-reminder \
  -H "Authorization: Bearer your-anon-key"
```

### Test WhatsApp Reminder
Pastikan:
1. Profile.whatsapp terisi dengan format 628xxx
2. WHATSAPP_API_KEY valid
3. Fonnte device connected

---

## Monitoring

### View Stats
```sql
SELECT * FROM abandoned_cart_stats;
```

### Function Logs
Di Supabase Dashboard:
1. Go to **Edge Functions**
2. Click **abandoned-cart-reminder**
3. View **Logs** tab

### Metrics to Track
- **Abandoned Rate**: % carts yang tidak checkout
- **Recovery Rate**: % abandoned carts yang convert setelah reminder
- **Email Open Rate**: % email yang dibuka
- **Discount Usage**: % diskon code yang digunakan

---

## Customization

### Email Template
Edit di: `supabase/functions/abandoned-cart-reminder/index.ts`
- Logo dan warna
- Copywriting
- Discount amount
- CTA button

### WhatsApp Message
Edit fungsi `sendWhatsAppReminder()`:
- Format pesan
- Emoji
- Link format

### Timing
Ubah cron schedule:
- `*/30 * * * *` = Every 30 minutes
- `0 */6 * * *` = Every 6 hours
- `0 10 * * *` = Daily at 10 AM

---

## Troubleshooting

### Email Not Sending
1. Check Resend API key: `supabase secrets list`
2. Verify sender domain di Resend dashboard
3. Check function logs di Supabase

### WhatsApp Not Sending
1. Verify Fonnte token masih valid
2. Check device WhatsApp connected
3. Verify nomor format: 628xxx (tanpa +)

### Carts Not Found
1. Check `updated_at` < 30 minutes ago
2. Verify `status = 'active'`
3. Check `reminder_count < 3`

---

## Cost Estimation

| Service | Cost |
|---------|------|
| Resend (Email) | Free 3000/month, then $0.0001/email |
| Fonnte (WhatsApp) | ~Rp 300-500/message |
| Supabase Function | Free tier: 500K invocations/month |

**Example**: 100 abandoned carts/day
- Email: 100 × 30 days = 3000 (free)
- WhatsApp: 50% × 3000 × Rp 400 = Rp 600,000/month

---

## Next Steps

1. [ ] Setup Resend account
2. [ ] Deploy edge function
3. [ ] Configure cron job
4. [ ] Test email/WhatsApp delivery
5. [ ] Monitor recovery rates
6. [ ] A/B test discount amounts
