# Setup Checklist Fitur Nokos

## 1. Supabase
- [ ] Jalankan migration: `supabase db push` 
- [ ] Deploy edge functions: `supabase functions deploy nokos-create-order` 
- [ ] Deploy edge functions: `supabase functions deploy nokos-check-order` 
- [ ] Deploy edge functions: `supabase functions deploy nokos-cancel-order` 
- [ ] Deploy edge functions: `supabase functions deploy nokos-sync-catalog` 
- [ ] Set secret: `supabase secrets set FIVESIM_API_KEY=xxx` 

## 2. 5SIM Account
- [ ] Daftar di https://5sim.net
- [ ] Top-up saldo 5SIM (minimal $5 untuk testing)
- [ ] Buka Settings → API → Generate API Key
- [ ] Copy API Key ke Supabase secrets

## 3. Sync Catalog
- [ ] Panggil nokos-sync-catalog sekali manual via Supabase Dashboard
- [ ] Setup cron job di Supabase atau Vercel Cron tiap 1 jam

## 4. Testing End-to-End
- [ ] Login ke zuxop.com
- [ ] Pastikan saldo wallet ada (top up manual dulu)
- [ ] Buka /nokos/beli → pilih WhatsApp → Indonesia
- [ ] Konfirmasi beli → cek nomor muncul
- [ ] Tunggu OTP atau batalkan
- [ ] Cek saldo terpotong/kembali dengan benar
- [ ] Cek nokos_orders dan wallet_transactions di Supabase

## 5. Production
- [ ] Ganti FIVESIM_API_KEY ke akun production
- [ ] Monitor saldo 5SIM jangan sampai habis
- [ ] Set alert jika saldo 5SIM < $5
