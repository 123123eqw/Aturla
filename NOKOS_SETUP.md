# Nokos (Virtual Number) Setup Guide

Complete virtual number reseller feature integrated into zuxop.com using 5SIM API.

## Architecture

- **Frontend**: Vite + React + TypeScript + Tailwind CSS
- **Backend**: Supabase Edge Functions (Deno/TypeScript)
- **Database**: Supabase PostgreSQL
- **Upstream API**: 5SIM (https://5sim.net)

## Database Schema

### Tables Created

1. **nokos_orders** - Stores user orders
   - id, user_id, service, country, operator, phone, upstream_id
   - status (PENDING | RECEIVED | CANCELED | TIMEOUT | FINISHED | BANNED)
   - otp, sms_text, price_idr, price_usd, expires_at

2. **nokos_catalog** - Cached 5SIM prices
   - country, product, operator, cost_usd, price_idr, stock, rate
   - synced_at, is_active

### RLS Policies
- Users can only access their own orders
- Catalog is publicly readable

## Setup Steps

### 1. Database Migration

```bash
supabase db push
```

Or run the migration file directly:
```bash
supabase migration up
```

### 2. Deploy Edge Functions

```bash
# Deploy all nokos functions
supabase functions deploy nokos-sync-catalog
supabase functions deploy nokos-get-options
supabase functions deploy nokos-create-order
supabase functions deploy nokos-check-order
supabase functions deploy nokos-cancel-order
```

### 3. Set API Key Secret

Get your API key from https://5sim.net → Settings → API

```bash
supabase secrets set FIVESIM_API_KEY=your_api_key_here
```

### 4. Initial Catalog Sync

Run the sync function once to populate the catalog:

```bash
# Using Supabase CLI
supabase functions invoke nokos-sync-catalog --no-verify-jwt
```

Or test from Supabase Dashboard:
1. Go to Functions → nokos-sync-catalog
2. Click "Test"
3. Send empty POST request

Verify sync worked by checking:
- Supabase Table Editor → nokos_catalog
- Should have thousands of rows with price_idr values

### 5. Setup Cron Job (Optional but Recommended)

Add to `supabase/config.toml`:

```toml
[functions.nokos-sync-catalog]
schedule = "0 * * * *"  # Every hour
```

Or create via SQL:
```sql
SELECT cron.schedule(
  'sync-nokos-catalog',
  '0 * * * *',  -- Every hour
  'SELECT net.http_post(url:=''https://your-project.supabase.co/functions/v1/nokos-sync-catalog'', headers:=''{"Authorization": "Bearer your-anon-key"}'':=jsonb)'
);
```

## Price Markup Formula

Prices from 5SIM (USD) are converted to IDR with tiered markup:

```typescript
const IDR_RATE = 16500 // 1 USD = 16500 IDR

if (baseIDR < 2000)       markup = 1.60  // 60% markup
else if (baseIDR < 5000)  markup = 1.40  // 40% markup
else if (baseIDR < 10000) markup = 1.30  // 30% markup
else if (baseIDR < 20000) markup = 1.25  // 25% markup
else                      markup = 1.20  // 20% markup

// Round up to nearest 100 IDR
return Math.ceil((baseIDR * markup) / 100) * 100
```

## API Endpoints

### 1. Sync Catalog (Admin/Cron)
```
POST /functions/v1/nokos-sync-catalog
Response: { success: true, synced: 5000, skipped: 200 }
```

### 2. Get Options (Public)
```
GET /functions/v1/nokos-get-options?mode=countries
GET /functions/v1/nokos-get-options?mode=operators&country=indonesia
GET /functions/v1/nokos-get-options?mode=products&country=indonesia&operator=any
GET /functions/v1/nokos-get-options?mode=search&q=whatsapp
```

### 3. Create Order (Auth Required)
```
POST /functions/v1/nokos-create-order
Body: { country, operator, product }
Response: { data: NokosOrder }
```

### 4. Check Order (Auth Required)
```
POST /functions/v1/nokos-check-order
Body: { order_id }
Response: { data: NokosOrder }
```

### 5. Cancel Order (Auth Required)
```
POST /functions/v1/nokos-cancel-order
Body: { order_id }
Response: { data: { success: true, refunded: 2500 } }
```

## Frontend Routes

- `/nokos` - Homepage with order widget
- `/nokos/riwayat` - Order history (protected)

## Components

### NokosOrderWidget
Inline order widget with 3-step selector:
1. Select Country
2. Select Operator
3. Select Application
4. Shows price and buy button

Features:
- Real-time price display
- Search in dropdowns
- Balance check
- Login redirect if not authenticated
- Top-up link if balance insufficient

## Order Flow

1. User selects country → operator → product
2. Widget shows price in IDR
3. User clicks "Beli Sekarang"
4. System checks wallet balance
5. Calls 5SIM API to buy number
6. Deducts balance from wallet
7. Creates order in database
8. Starts polling for OTP (every 5 seconds)
9. Shows countdown timer (15 minutes)
10. When OTP received → displays code prominently
11. User can copy OTP to clipboard
12. Order expires after 15 minutes if no OTP

## Error Handling

- **Insufficient balance**: Shows "Top Up Dulu" button
- **Out of stock**: Shows error message, suggests other operators
- **5SIM API error**: Returns user-friendly error message
- **Network error**: Automatic retry with exponential backoff

## Testing

### Test End-to-End Flow
1. Login to zuxop.com
2. Go to /nokos
3. Select: Indonesia → any → WhatsApp
4. Should show price in Rp (e.g., Rp 3.500)
5. Click "Beli Sekarang"
6. Verify: number appears, polling starts, wallet debited
7. Wait for OTP or cancel to test refund

### Test Refund
1. Create an order
2. Click "Batalkan" within 15 minutes
3. Verify: order status becomes CANCELED
4. Verify: balance refunded to wallet

### Test Insufficient Balance
1. Set wallet balance to Rp 1.000
2. Try to buy WhatsApp (Rp 3.500+)
3. Should show "Top Up Dulu" button
4. Clicking should redirect to top-up page

## Troubleshooting

### Catalog Not Syncing
```sql
-- Check if catalog has data
SELECT COUNT(*) FROM nokos_catalog WHERE is_active = true;

-- Check last sync time
SELECT MAX(synced_at) FROM nokos_catalog;
```

### Orders Not Creating
- Check FIVESIM_API_KEY secret is set
- Check user has wallet record
- Check wallet has sufficient balance

### OTP Not Received
- Normal: Some numbers take 1-5 minutes
- After 15 minutes: Order auto-expires
- User can cancel and get refund

## Files Structure

```
src/features/nokos/
├── types/
│   └── nokos.types.ts
├── lib/
│   └── nokos-api.ts
├── hooks/
│   ├── useNokosOptions.ts
│   ├── useNokosOrder.ts
│   └── useNokosHistory.ts
├── components/
│   ├── NokosOrderWidget.tsx
│   └── NokosErrorBoundary.tsx
├── pages/
│   ├── NokosHomePage.tsx
│   └── NokosHistory.tsx
└── index.ts

supabase/functions/
├── _shared/
│   ├── cors.ts
│   ├── fivesim.ts
│   └── supabase-admin.ts
├── nokos-sync-catalog/
│   └── index.ts
├── nokos-get-options/
│   └── index.ts
├── nokos-create-order/
│   └── index.ts
├── nokos-check-order/
│   └── index.ts
└── nokos-cancel-order/
    └── index.ts
```

## Security Considerations

1. **5SIM API Key**: Stored as Supabase secret, never exposed to frontend
2. **RLS Policies**: Users can only access their own orders
3. **Wallet Deduction**: Atomic operation with optimistic locking
4. **Refund**: Only allowed for PENDING orders (no SMS received)
5. **CORS**: Edge functions only accept requests from allowed origins

## Future Enhancements

- [ ] Add more countries to priority list
- [ ] Add product categories/groups
- [ ] Add favorite/quick-select products
- [ ] Add bulk order support
- [ ] Add reseller/sub-dealer features
- [ ] Add order analytics dashboard
- [ ] Add SMS webhook for real-time OTP push
- [ ] Add Telegram bot notifications
