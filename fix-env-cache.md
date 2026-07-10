# Fix Supabase Env Cache - 4 Langkah

## Langkah 1: Stop Dev Server
- Ctrl + C di terminal
- Tunggu sampai benar-benar stop

## Langkah 2: Clear Browser Cache
1. Buka DevTools (F12)
2. Klik kanan di refresh button
3. Pilih "Empty Cache and Hard Reload"
4. Atau: Ctrl + Shift + R

## Langkah 3: Unregister Service Worker
1. DevTools → Application tab
2. Service Workers (kiri sidebar)
3. Klik "Unregister" di sw.js
4. Atau buka: chrome://serviceworker-internals/

## Langkah 4: Restart Dev Server
```bash
npm run dev
```

## Verify Fix
- Cek Network tab di DevTools
- Request harus ke: `cwuyvdujjyflquoksqww.supabase.co`
- Bukan: `your-project.supabase.co`

## Jika Masih Gagal - Nuclear Option
```bash
# Hapus folder .vite (cache)
rd /s /q node_modules\.vite 2>nul

# Hapus dist
rd /s /q dist 2>nul

# Reinstall dependencies
npm install

# Start fresh
npm run dev
```
