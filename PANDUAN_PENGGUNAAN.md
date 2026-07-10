# 📖 Panduan Penggunaan Fitur Baru

## 🎯 **Fitur yang Telah Ditambahkan:**

### 1. **Payment Confirmation dengan `awaiting_confirmation` Status**
### 2. **Nokos (Virtual Number) dengan 5sim Integration**
### 3. **Monitoring & Error Tracking**
### 4. **CI/CD untuk Edge Functions**

---

## 🚀 **Cara Penggunaan**

### **A. Payment Confirmation Flow**

#### **1. Customer Membayar Order**
```
1. Customer buka halaman invoice (/invoice/{order_id})
2. Klik tombol "Sudah Bayar" → Status berubah ke "Menunggu Konfirmasi"
3. Upload bukti pembayaran (opsional)
4. Admin akan menerima notifikasi
```

#### **2. Admin Konfirmasi Pembayaran**
```
1. Admin buka dashboard → Orders
2. Cari order dengan status "Menunggu Konfirmasi"
3. Review bukti pembayaran
4. Klik "Konfirmasi Pembayaran" → Status berubah ke "Paid"
5. Customer menerima notifikasi otomatis
```

#### **3. Error Handling**
```
- Jika database error: Akan muncul alert dengan pesan jelas
- Jika permission error: Akan muncul pesan untuk hubungi admin
- Error otomatis tercatat di monitoring system
```

---

### **B. Nokos (Virtual Number) dengan 5sim**

#### **1. Akses Nokos**
```
✅ Via Header: Klik "Nokos" (ada badge DISKON)
✅ Via Dashboard: Menu "Nokos (Virtual Number)"
✅ Via Products: Kategori "Nokos (Virtual Number)"
✅ Via Hero Section: Card Nokos di homepage
✅ Direct URL: /nokos
```

#### **2. Cara Beli Virtual Number**
```
1. Pilih negara (Indonesia, USA, dll)
2. Pilih layanan (WhatsApp, Telegram, dll)
3. Klik "Beli Sekarang"
4. Pilih metode pembayaran
5. Selesaikan pembayaran
6. Nomor virtual aktif otomatis
```

#### **3. Dashboard Nokos**
```
📊 Overview: Statistik penggunaan
📱 Active Numbers: Daftar nomor aktif
📜 History: Riwayat pembelian
⚙️ Settings: Konfigurasi API 5sim
```

#### **4. Admin Monitoring**
```
👥 Admin Dashboard → "Nokos (Virtual Number)"
📈 Monitor semua transaksi nokos
🔧 Konfigurasi API dan pricing
📊 Analytics dan reporting
```

---

### **C. Monitoring & Error Tracking**

#### **1. View Error Logs**
```
1. Buka Supabase Dashboard
2. Go to Table Editor → error_logs
3. Filter berdasarkan level, tanggal, atau user
4. Review stack trace dan context
```

#### **2. Error Categories**
```
🔴 Critical: Database errors, payment failures
🟡 Warning: Permission issues, validation errors
🔵 Info: User actions, status changes
```

#### **3. Real-time Monitoring**
```
- Error otomatis log ke Supabase
- React Error Boundary catch component errors
- Global error handlers untuk uncaught exceptions
```

---

### **D. CI/CD Edge Functions**

#### **1. Automatic Deployment**
```
✅ Push ke main branch → Auto-deploy
✅ Pull request → Function validation
✅ Secrets otomatis disetup
```

#### **2. Manual Deployment**
```
npm run deploy:functions
# Atau
./scripts/deploy-functions.sh
```

#### **3. Available Edge Functions**
```
🔧 nokos-sync-catalog: Sync catalog 5sim
🔧 nokos-search-service: Search nomor virtual
🔧 nokos-create-order: Create order nokos
🔧 nokos-cancel-order: Cancel order nokos
🔧 nokos-check-order: Check status order
🔧 nokos-get-countries: Get available countries
💳 create-payment: Create payment gateway
🔄 ipaymu-webhook: Payment callback handler
```

---

## 🛠️ **Setup & Configuration**

### **1. Database Migration**
```sql
-- Run di Supabase SQL Editor
-- File: simple-fix.sql

ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check 
CHECK (status IN ('pending', 'awaiting_confirmation', 'paid', 'processing', 'completed', 'cancelled', 'expired', 'failed', 'refunded'));
```

### **2. Environment Variables**
```bash
# Supabase
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Payment Gateway
VITE_PAYMENT_GATEWAY=ipaymu  # atau mock

# 5sim API
VITE_5SIM_API_KEY=your_5sim_api_key

# Resend Email
RESEND_API_KEY=re_JtakNmzk_2DXH7wHvUQknLCNYTaLB2znk
```

### **3. GitHub Secrets**
```
SUPABASE_ACCESS_TOKEN=your_supabase_access_token
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
RESEND_API_KEY=re_JtakNmzk_2DXH7wHvUQknLCNYTaLB2znk
```

---

## 🧪 **Testing**

### **1. Integration Tests**
```bash
npm run test:integration
# Test payment flow, status transitions, error handling
```

### **2. Manual Testing Checklist**
```
✅ Payment confirmation flow
✅ Nokos purchase flow
✅ Error handling scenarios
✅ Dashboard navigation
✅ Mobile responsiveness
✅ Email notifications
```

---

## 📱 **User Flow Examples**

### **Customer Flow:**
```
1. Login/Register
2. Browse products → Pilih Virtual Number
3. Add to cart → Checkout
4. Payment → Upload bukti
5. Receive confirmation → Use service
```

### **Admin Flow:**
```
1. Login as admin
2. Dashboard → Monitor orders
3. Review payment confirmations
4. Approve/reject orders
5. Monitor nokos transactions
6. Review error logs
```

---

## 🔍 **Troubleshooting**

### **Common Issues:**
```
❌ "Status awaiting_confirmation not supported"
   ✅ Run database migration (simple-fix.sql)

❌ "Permission denied" 
   ✅ Check RLS policies di Supabase

❌ "5sim API error"
   ✅ Verify API key dan quota

❌ "Payment failed"
   ✅ Check payment gateway configuration
```

### **Debug Tools:**
```
🔍 Browser DevTools → Console logs
🔍 Supabase Dashboard → Error logs
🔍 Network tab → API calls
🔍 Edge Functions logs → Function errors
```

---

## 📞 **Support**

### **Contact Information:**
```
📧 Email: support@zuxop.com
💬 WhatsApp: 6285830277488
🌐 Website: https://zuxop.com
```

### **Documentation:**
```
📚 API Documentation: /docs
📚 Admin Guide: /admin-guide
📚 User Manual: /user-guide
```

---

## ✅ **Deployment Checklist**

### **Pre-Deployment:**
```
✅ Run database migrations
✅ Set environment variables
✅ Configure GitHub secrets
✅ Test all features locally
✅ Run integration tests
```

### **Post-Deployment:**
```
✅ Monitor error logs
✅ Test payment flow
✅ Verify nokos functionality
✅ Check email notifications
✅ Monitor CI/CD pipeline
```

---

## 🎉 **Ready to Use!**

Setelah mengikuti panduan ini, aplikasi sudah siap digunakan dengan:

✅ **Payment confirmation yang robust**
✅ **Nokos/5sim integration yang lengkap**
✅ **Error monitoring yang comprehensive**
✅ **CI/CD yang automated**
✅ **Security yang terjamin**

**Happy Coding & Selling! 🚀**
