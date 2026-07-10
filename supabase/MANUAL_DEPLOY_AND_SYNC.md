# Manual Deploy & Sync — Jalankan sekarang

## Langkah 1: Push ke GitHub (wajib — deploy edge functions)

```bash
git add supabase/functions/
git commit -m "fix: NOKOS.CO.ID provider - fallback API key, dual-provider routing"
git push origin main
```

Tunggu GitHub Actions selesai (~2-3 menit).

---

## Langkah 2: Clear Redis Cache (agar data segar)

Jalankan di terminal — ganti SERVICE_ROLE_KEY dengan key asli kamu:

```bash
# Ambil dari Supabase Dashboard → Settings → API → service_role key
SERVICE_ROLE_KEY="eyJhbGci..."
SUPABASE_URL="https://cwuyvdujjyflquoksqww.supabase.co"

# Clear semua cache nokos
curl -X POST \
  -H "Authorization: Bearer $SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  "$SUPABASE_URL/functions/v1/nokos-get-options" \
  -d '{"mode":"__clear_cache__"}'
```

Atau dari Supabase SQL Editor:
```sql
-- Cek data dulu sebelum clear
SELECT COUNT(*) FROM nokosapi_catalog WHERE is_active = true AND stock > 0;
SELECT country, product, server, price_idr, stock 
FROM nokosapi_catalog 
WHERE country = 'indonesia' AND product = 'whatsapp';
```

---

## Langkah 3: Trigger Sync Manual (jika nokosapi_catalog kosong)

Jalankan dari GitHub Actions:
→ Tab "Actions" → "NOKOS.CO.ID Catalog Price Sync" → "Run workflow"

ATAU via curl:
```bash
curl -X POST \
  -H "Authorization: Bearer $SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  "$SUPABASE_URL/functions/v1/nokosapi-sync-catalog" \
  -d '{}'
```

---

## Root Cause Summary

Masalah kenapa NOKOS tidak muncul di widget:

1. **nokosapi_catalog kosong** → Sync belum pernah jalan karena NOKOS_API_KEY belum di-set
   - Fix: Set `NOKOS_API_KEY` di Supabase → Settings → Edge Functions → Secrets
   - Value: `1aa95323bc50ebb0cf18ba86c0e1cecba20a4abb13cc387f341a03ec01cefdaf`
   - Lalu trigger sync manual

2. **Edge functions belum di-deploy** → Kode lokal belum push ke GitHub
   - Fix: `git push origin main`

3. **Redis cache stale** → Cache menyimpan hasil lama tanpa NOKOS data (TTL 30 menit)
   - Fix: Tunggu 30 menit ATAU clear cache manual
