# Zuxop Store API Documentation

## Overview
Base URL: `https://zuxop.com/api`

All API endpoints return JSON responses. Authentication is handled via Supabase JWT tokens in the `Authorization` header.

---

## Authentication

### Headers
```
Authorization: Bearer <supabase-jwt-token>
Content-Type: application/json
```

### Getting a Token
Login via Supabase Auth to receive a JWT token:
```typescript
const { data: { session } } = await supabase.auth.signInWithPassword({
  email: 'user@example.com',
  password: 'password'
});
const token = session?.access_token;
```

---

## Products API

### Get All Products
```http
GET /api/products?limit=50&category=apps-premium&featured=true
```

**Query Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| limit | number | No | Max items to return (default: 30, max: 50) |
| category | string | No | Filter by category: `apps-premium`, `nokos`, `topup-game`, `ppob`, `jasa` |
| featured | boolean | No | Return only featured products |

**Response:**
```json
[
  {
    "id": "uuid",
    "name": "Netflix Premium",
    "slug": "netflix-premium",
    "category": "apps-premium",
    "description": "...",
    "image": "/images/products/netflix.png",
    "logo": "/images/logos/netflix.png",
    "original_price": 150000,
    "is_featured": true,
    "is_active": true,
    "product_variants": [
      {
        "id": "uuid",
        "name": "1 Bulan",
        "price": 45000,
        "original_price": 50000,
        "stock": 100,
        "is_active": true
      }
    ]
  }
]
```

### Get Single Product
```http
GET /api/product/:slug
```

**Response:**
```json
{
  "id": "uuid",
  "name": "Netflix Premium",
  "slug": "netflix-premium",
  "category": "apps-premium",
  "description": "...",
  "image": "/images/products/netflix.png",
  "product_variants": [...],
  "cashback_type": "fixed",
  "cashback_value": 5000
}
```

---

## Orders API

### Create Order (Checkout)
```http
POST /api/checkout
```

**Request Body:**
```json
{
  "items": [
    {
      "product_id": "uuid",
      "variant_id": "uuid",
      "quantity": 1
    }
  ],
  "customer_email": "customer@example.com",
  "customer_name": "John Doe",
  "customer_whatsapp": "081234567890",
  "voucher_code": "DISCOUNT10",
  "payment_method": "qris",
  "use_coins": 500
}
```

**Response:**
```json
{
  "success": true,
  "order_id": "uuid",
  "invoice_code": "ZXP-2026-12345",
  "total_amount": 45000,
  "final_amount": 40500,
  "payment_url": "https://payment.gateway.com/...",
  "expires_at": "2026-01-15T10:00:00Z"
}
```

### Get Order Status
```http
GET /api/orders/:id
Authorization: Bearer <token>
```

**Response:**
```json
{
  "id": "uuid",
  "invoice_code": "ZXP-2026-12345",
  "status": "paid", // pending, paid, completed, expired, cancelled
  "customer_name": "John Doe",
  "total_amount": 45000,
  "final_amount": 40500,
  "items": [...],
  "paid_at": "2026-01-15T10:30:00Z",
  "created_at": "2026-01-15T10:00:00Z"
}
```

---

## Payment API

### Process Payment
```http
POST /api/payment/process
```

**Request Body:**
```json
{
  "order_id": "uuid",
  "payment_method": "qris", // qris, virtual_account, ewallet
  "provider": "ipaymu" // ipaymu, midtrans
}
```

**Response:**
```json
{
  "success": true,
  "payment_url": "https://payment.gateway.com/...",
  "reference_id": "PAY-12345",
  "expiry_time": 3600 // seconds
}
```

### Payment Webhook (Server-side)
```http
POST /api/webhook/ipaymu
Content-Type: application/json
X-Ipaymu-Signature: <signature>
```

**Request Body:**
```json
{
  "trx_id": "...",
  "status": "berhasil",
  "via": "qris",
  "channel": "shopeepay"
}
```

---

## Cart & Wishlist API

### Get Cart
```http
GET /api/cart
Authorization: Bearer <token>
```

### Add to Cart
```http
POST /api/cart/add
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "product_id": "uuid",
  "variant_id": "uuid",
  "quantity": 1
}
```

### Get Wishlist
```http
GET /api/wishlist
Authorization: Bearer <token>
```

### Toggle Wishlist
```http
POST /api/wishlist/toggle
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "product_id": "uuid"
}
```

---

## User API

### Get Profile
```http
GET /api/user/profile
Authorization: Bearer <token>
```

**Response:**
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "name": "John Doe",
  "whatsapp": "081234567890",
  "avatar_url": "https://...",
  "coins": {
    "balance": 1000,
    "total_earned": 5000,
    "total_spent": 4000
  },
  "referral_code": "JOHN123"
}
```

### Update Profile
```http
PUT /api/user/profile
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "name": "John Doe",
  "whatsapp": "081234567890"
}
```

### Get Coin Transactions
```http
GET /api/user/coins/transactions
Authorization: Bearer <token>
```

---

## PPOB API (Pulsa, Data, PLN, etc.)

### Get Providers
```http
GET /api/ppob/providers?type=listrik
```

**Types:** `listrik`, `pulsa`, `data`, `bpjs`, `pdam`

**Response:**
```json
{
  "providers": [
    {
      "code": "PLN_PREPAID",
      "name": "Token Listrik PLN",
      "icon": "/icons/pln.png"
    }
  ]
}
```

### Check Customer ID
```http
POST /api/ppob/check-customer
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "type": "listrik",
  "customer_id": "1234567890"
}
```

**Response:**
```json
{
  "valid": true,
  "customer_name": "John Doe",
  "segment": "R1/900VA"
}
```

### Create PPOB Order
```http
POST /api/ppob/order
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "type": "listrik",
  "customer_id": "1234567890",
  "product_code": "PLN20",
  "payment_method": "qris"
}
```

---

## Admin API

### Get Dashboard Stats
```http
GET /api/admin/dashboard
Authorization: Bearer <token>
X-Admin-Secret: <admin-secret>
```

**Response:**
```json
{
  "total_orders": 1234,
  "total_revenue": 50000000,
  "pending_orders": 15,
  "today_sales": 2500000,
  "top_products": [...]
}
```

### Update Order Status
```http
PUT /api/admin/orders/:id/status
Authorization: Bearer <token>
X-Admin-Secret: <admin-secret>
```

**Request Body:**
```json
{
  "status": "completed",
  "account_email": "account@email.com",
  "account_password": "password123"
}
```

---

## Flash Sale API

### Get Active Flash Sales
```http
GET /api/flash-sales
```

**Response:**
```json
{
  "flash_sales": [
    {
      "id": "uuid",
      "product_variant_id": "uuid",
      "sale_price": 25000,
      "original_price": 50000,
      "stock_limit": 100,
      "sold_count": 45,
      "end_time": "2026-01-15T23:59:59Z",
      "max_buy_per_user": 5
    }
  ]
}
```

---

## Error Handling

### Error Response Format
```json
{
  "error": "Error message",
  "code": "ERROR_CODE",
  "details": "Additional details"
}
```

### HTTP Status Codes
| Code | Meaning |
|------|---------|
| 200 | Success |
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 429 | Too Many Requests |
| 500 | Internal Server Error |

---

## Rate Limiting

API endpoints are rate-limited per IP address:
- **General endpoints:** 100 requests per minute
- **Checkout endpoints:** 10 requests per minute
- **Authentication:** 5 attempts per minute

Rate limit headers included in responses:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1640995200
```

---

## SDK & Libraries

### JavaScript/TypeScript
```bash
npm install @supabase/supabase-js
```

```typescript
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_ANON_KEY
);

// Example: Get products
const { data, error } = await supabase
  .from('products')
  .select('*')
  .eq('is_active', true);
```

---

## Changelog

### v1.0.0 (2026-01-15)
- Initial API release
- Added products, orders, payments endpoints
- Added PPOB API support

---

## Support

For API support or questions:
- Email: admin@zuxop.com
- WhatsApp: +62 812-3456-7890
- Documentation: https://docs.zuxop.com
