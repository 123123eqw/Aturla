# Design: Bugfix Performance, Premium Accounts & Nokos Data

## Overview

Empat perbaikan performa dan UX di halaman dashboard dan admin panel.

---

## 1. DashboardAccounts.tsx — React Query Migration

### Masalah
`setLoading(true)` dipanggil di dalam `fetchAccounts()` yang juga dipakai polling 30 detik. Akibatnya UI menampilkan spinner dan semua account card hilang setiap 30 detik.

### Solusi
- Hapus manual `useEffect` + `useState loading` + `setInterval` polling
- Ganti dengan `useQuery` dari `@tanstack/react-query`
- `queryKey: ['dashboard-accounts', user?.id]`
- `staleTime: 5 * 60_000` (5 menit) — data akun jarang berubah
- `refetchOnWindowFocus: false` — tidak refetch saat tab switch
- Tambahkan tombol manual refresh di header
- Gunakan `isFetching` (bukan `isLoading`) untuk spinner agar data lama tetap tampil saat refetch

---

## 2. AdminNokosOrders.tsx — Debounce + Pagination

### Masalah
- `useEffect([statusFilter, searchTerm])` refetch setiap keystroke
- Limit hardcoded 100, tidak ada pagination

### Solusi
- Tambahkan debounce 400ms untuk `searchTerm` menggunakan `useEffect` + `setTimeout`
- State `debouncedSearchTerm` terpisah
- `ITEMS_PER_PAGE = 50`
- State `currentPage` (0-indexed) untuk offset
- Fetch dengan `.range(offset, offset + ITEMS_PER_PAGE - 1)` per provider
- Tombol "Load More" muncul kalau ada lebih data
- Reset `currentPage = 0` saat filter/search berubah

---

## 3. AdminPremiumAccounts.tsx — Remove Eager Slot Loading

### Masalah
`fetchAll()` melakukan query `premium_accounts` dengan join `slots:premium_account_slots(*)`. Jika ada ratusan akun dengan ribuan slot, initial load sangat lambat dan memori membengkak.

### Solusi
- Hapus `slots:premium_account_slots(*)` dari query `fetchAll()`
- Inisialisasi accounts dengan `slots: []` (sudah ditangani oleh lazy loading di `AccountRow`)
- Slots tetap lazy-loaded per-row saat expand (logic di `AccountRow` sudah benar)
- Initial page load hanya fetch `premium_accounts + premium_apps` saja

---

## 4. DashboardOverview.tsx — Graceful Nokos Error Handling

### Masalah
`Promise.all([fivesimRes, nokosapiRes])` — jika salah satu tabel tidak ada (misal `nokosapi_orders` belum di-migrate), error akan propagate dan seluruh `queryFn` gagal.

### Solusi
- Ganti `Promise.all` dengan `Promise.allSettled` untuk nokos query
- Kalau salah satu provider error, tampilkan data provider lain yang berhasil
- Tambahkan fallback `|| []` yang sudah ada tetap dipertahankan
