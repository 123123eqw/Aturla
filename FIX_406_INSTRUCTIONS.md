# FIX ERROR 406 - Panduan Lengkap

## Masalah
Error 406 terjadi karena:
1. RLS (Row Level Security) policies tidak benar di tabel `wishlists`
2. Query ke Supabase ditolak karena user tidak punya akses

## Solusi (Pilih salah satu)

### OPSI 1: SQL Editor di Supabase Dashboard (RECOMMENDED)

1. Buka [Supabase Dashboard](https://app.supabase.com)
2. Pilih project kamu
3. Klik menu **SQL Editor** (di sidebar kiri)
4. Klik **New Query**
5. Copy semua isi file `supabase/migrations/FIX_ALL_406_ERRORS.sql`
6. Paste ke SQL Editor
7. Klik **Run**
8. Selesai! Error 406 akan hilang

### OPSI 2: Install Supabase CLI

```bash
# Install Supabase CLI
npm install -g supabase

# Login
supabase login

# Link project (ganti dengan project-ref kamu)
supabase link --project-ref cwuyvdujjyflquoksqww

# Push migration
supabase db push
```

### OPSI 3: Periksa Manual di Dashboard

1. Buka Supabase Dashboard → Database → Tables
2. Cari tabel `wishlists`
3. Klik tab **Policies**
4. Pastikan ada policy dengan kondisi: `user_id = auth.uid()`
5. Jika belum ada, tambahkan policy baru:
   - **Name**: `wishlists_user_all`
   - **Operation**: ALL
   - **Target**: `authenticated`
   - **Using expression**: `(user_id = auth.uid())`

## Perubahan di Kode

File `src/services/wishlistService.ts` sudah diupdate:
- Menggunakan `.maybeSingle()` instead of `.single()`
- Handle error 406 gracefully (return false)
- Tidak throw error lagi (UI tidak akan break)

## Error Lain yang Terlihat di Console

### 1. `/dashboard/warranties` 404
Route belum dibuat. Tambahkan route di `App.tsx` atau hapus link ke halaman tersebut.

### 2. `icon-144x144.png` size error
Cek file `public/manifest.json` - pastikan ukuran icon sesuai dengan file aktual.

### 3. `user_roles` 500
Server error internal. Coba refresh atau cek logs di Supabase Dashboard.

### 4. `accounts` 503
Service unavailable. Cek Supabase status atau coba lagi nanti.

## Verifikasi Fix

Setelah apply SQL, coba refresh halaman. Error 406 di console seharusnya hilang.

Jika masih ada:
1. Clear browser cache (Ctrl+Shift+R)
2. Logout dan login ulang
3. Cek Network tab di DevTools - pastikan request wishlists return 200
