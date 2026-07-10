# Deployment Manual - Zuxop Store Updates
**Date:** May 2, 2026  
**Branch:** main  
**Commit:** fix: cashback coin not granted after purchase

---

## Summary of Changes

| Feature | Status | Files Changed |
|---------|--------|---------------|
| Flash Sale RLS Fix | ✅ Complete | SQL Migrations |
| Flash Sale Homepage | ✅ Complete | `FlashSaleSection.tsx` |
| Flash Sale Page (/sale) | ✅ Complete | `FlashSalePage.tsx`, `App.tsx` |
| Cashback Fix | ✅ Complete | SQL Migrations |
| Mobile UI Fix | ✅ Complete | `FlashSaleSection.tsx` |

---

## 1. Flash Sale Feature

### A. RLS Policy Fix
**File:** `supabase/migrations/2026-05-02_fix_flash_sale_rls_complete.sql`

**Run di Supabase SQL Editor:**
```sql
-- Fix admin insert permission untuk flash_sale_products table
-- Copy paste isi file di atas ke SQL Editor
```

**Apa yang diperbaiki:**
- Admin bisa insert/update/delete flash sale products
- Public tetap bisa read active flash sales

### B. Frontend Components
**Files:**
- `src/components/FlashSaleSection.tsx` - Flash sale di homepage
- `src/pages/FlashSalePage.tsx` - Halaman /sale lengkap
- `src/App.tsx` - Tambah route /sale

**Fitur:**
- Data dari database (bukan hardcoded)
- Countdown timer otomatis
- Progress bar stok
- Discount badge
- Responsive mobile

---

## 2. Cashback Fix

### A. Migration Files
**Files:**
- `supabase/migrations/2026-05-02_diagnose_fix_cashback.sql`
- `supabase/migrations/2026-05-02_set_default_cashback.sql`

### B. Step-by-Step Deployment

**Step 1: Fix Functions**
```sql
-- Run di Supabase SQL Editor:
-- 2026-05-02_diagnose_fix_cashback.sql
```

**Step 2: Set Default Cashback**
```sql
-- Run di Supabase SQL Editor:
-- 2026-05-02_set_default_cashback.sql
```

**Apa yang diperbaiki:**
- Cashback tidak masuk setelah transaksi selesai
- Set default cashback 1% untuk semua produk
- Exception handling untuk prevent silent failures

---

## 3. Verification Commands

### Check Flash Sale Data
```sql
-- Cek active flash sales
SELECT * FROM flash_sale_products 
WHERE is_active = true 
AND start_time <= NOW() 
AND end_time >= NOW();
```

### Check Cashback Configuration
```sql
-- Cek produk dengan cashback
SELECT 
    pv.name,
    pv.price,
    pv.cashback_type,
    pv.cashback_value,
    CASE 
        WHEN cashback_type = 'percentage' THEN FLOOR(price * cashback_value / 100)
        ELSE cashback_value
    END as coin_reward
FROM product_variants pv
WHERE cashback_value > 0
LIMIT 10;
```

### Diagnose Specific Order
```sql
-- Ganti dengan order ID yang bermasalah
SELECT diagnose_order_cashback('ORDER_ID_HERE');
```

---

## 4. Manual Grant Cashback (for old orders)

```sql
-- Grant cashback untuk order yang belum dapat
SELECT manual_grant_cashback('ORDER_ID_HERE');
```

---

## 5. Testing Checklist

### Flash Sale
- [ ] Flash sale tampil di homepage
- [ ] Klik "Lihat Semua" ke /sale
- [ ] Gambar produk tidak terpotong (object-contain)
- [ ] Countdown timer berjalan
- [ ] Mobile view responsif

### Cashback
- [ ] Buat order baru
- [ ] Bayar order
- [ ] Cek coin bertambah di dashboard
- [ ] Cek transaction history

---

## 6. Rollback (jika diperlukan)

### Flash Sale
```sql
-- Disable RLS jika ada masalah
ALTER TABLE flash_sale_products DISABLE ROW LEVEL SECURITY;
```

### Cashback
```sql
-- Reset cashback ke 0
UPDATE product_variants SET cashback_value = 0;
```

---

## 7. Support

**Database Functions yang tersedia:**
- `diagnose_order_cashback(order_id)` - Diagnose kenapa cashback tidak masuk
- `manual_grant_cashback(order_id)` - Manual grant cashback
- `calculate_and_earn_cashback(order_id)` - Calculate & grant cashback
- `process_payment_success_complete(...)` - Process payment dengan cashback

**Views:**
- `orders_missing_cashback` - List order yang belum dapat cashback

---

## GitHub Push Status
✅ **Pushed to:** https://github.com/Zuxop/zuxopstore.git  
✅ **Branch:** main  
✅ **Commits:** 2 new commits

---

**Deployed by:** Cascade AI Assistant  
**Timestamp:** 2026-05-02 17:00 WIB
