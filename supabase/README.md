# Supabase Setup Guide

## Quick Start

### 1. Create Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Wait for the project to be provisioned

### 2. Get API Keys

1. Go to **Settings > API**
2. Copy:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon/public key** → `VITE_SUPABASE_ANON_KEY`

### 3. Configure Environment

```bash
cp .env.example .env.local
```

Edit `.env.local` with your Supabase credentials.

### 4. Run Database Schema

1. Go to **SQL Editor** in Supabase Dashboard
2. Copy the contents of `supabase/schema.sql`
3. Run the SQL

### 5. Setup Google OAuth (Optional)

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project or select existing
3. Go to **APIs & Services > Credentials**
4. Create **OAuth 2.0 Client ID**
5. Add authorized redirect URI:
   ```
   https://YOUR_PROJECT_ID.supabase.co/auth/v1/callback
   ```
6. Copy Client ID and Secret
7. In Supabase Dashboard, go to **Authentication > Providers > Google**
8. Enable Google and paste credentials

### 6. Set Admin User

After signing up, run in SQL Editor:

```sql
UPDATE profiles SET role = 'admin' WHERE email = 'your@email.com';
```

---

## Database Tables

| Table | Description |
|-------|-------------|
| `profiles` | User profiles (linked to auth.users) |
| `products` | Product catalog |
| `categories` | Product categories |
| `orders` | Customer orders |
| `transactions` | Payment transactions |
| `vouchers` | Discount vouchers |
| `settings` | App settings (key-value) |
| `accounts` | Digital accounts for auto-delivery |
| `wallets` | User wallet balances |
| `wallet_transactions` | Wallet transaction history |
| `webhook_logs` | Payment webhook logs |

---

## Features

### Authentication
- Email/Password signup & login
- Google OAuth
- Auto profile creation on signup
- Role-based access (admin/user)

### Products
- CRUD operations
- Category management
- Stock tracking
- Active/inactive toggle

### Orders
- Auto-generated invoice codes
- Multiple payment methods (QRIS, manual, wallet)
- Order status tracking
- Expiration handling

### Vouchers
- Percentage or fixed discounts
- Minimum purchase requirements
- Usage limits
- Validity periods

### Wallet System
- Balance management
- Top-up & payments
- Transaction history

### Auto Delivery
- Account inventory management
- Auto-assign on payment
- Stock sync with products

---

## Row Level Security (RLS)

All tables have RLS enabled:

- **Users** can only access their own data
- **Admins** have full access to all data
- **Public** can view active products and categories

---

## Realtime

Enabled for:
- `orders`
- `products`
- `transactions`
- `vouchers`
- `accounts`

---

## API Usage

### Frontend Hooks

```tsx
import { useProducts, useOrders, useVouchers } from '@/hooks'

// In component
const { products, loading, error } = useProducts()
const { orders } = useOrders(userId)
```

### Admin Services

```tsx
import { ProductService, OrderService } from '@/services'

// CRUD operations
await ProductService.create({ name: 'New Product', ... })
await OrderService.markAsPaid(orderId)
```

### Validate Voucher

```tsx
import { validateVoucher } from '@/hooks'

const result = await validateVoucher('HEMAT10', 100000)
if (result.valid) {
  console.log('Discount:', result.discount)
}
```

---

## Scheduled Jobs

To auto-expire pending orders, set up pg_cron:

1. Enable pg_cron extension in Supabase Dashboard
2. Run:

```sql
SELECT cron.schedule(
  'cleanup-expired-orders',
  '0 */6 * * *',
  'SELECT cleanup_expired_orders();'
);
```

---

## Troubleshooting

### Profile not created on signup

The `handle_new_user` trigger should auto-create profiles. If not working:

1. Check if trigger exists:
```sql
SELECT * FROM pg_trigger WHERE tgname = 'on_auth_user_created';
```

2. Manually create profile:
```sql
INSERT INTO profiles (id, email, name, role)
SELECT id, email, raw_user_meta_data->>'name', 'user'
FROM auth.users
WHERE id NOT IN (SELECT id FROM profiles);
```

### RLS blocking queries

Check if user is authenticated:
```tsx
const { data: { user } } = await supabase.auth.getUser()
console.log('Current user:', user)
```

### Google OAuth not redirecting

1. Check redirect URL in Google Console matches Supabase callback URL
2. Verify site URL in Supabase **Authentication > URL Configuration**
