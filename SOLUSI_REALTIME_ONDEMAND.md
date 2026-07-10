# 🚀 Solusi: On-Demand Realtime + TanStack Query Optimization

## ❌ Problem Sekarang

1. **AdminOrders**: Realtime channel aktif **selama admin login** (bahkan saat admin buka tab lain)
2. **AdminTickets**: Realtime channel aktif **selama admin login**  
3. **useNotifications**: Realtime aktif **selama user login**

**Impact**: 
- 1 admin login = 2 persistent channels (orders + tickets)
- 10 users login = 10 persistent channels (notifications)
- **Total 20+ channels aktif** meskipun hanya 1-2 yang perlu instant update

---

## ✅ Solusi yang Akan Diimplementasikan

### 1. **On-Demand Realtime (Conditional Subscribe)**

Realtime channel **hanya aktif saat component mounted/visible**:

```typescript
// ❌ SEBELUM: Channel aktif selama admin login
useEffect(() => {
  setupRealtimeSubscription(); // Langsung subscribe saat mount
  return () => cleanup();
}, []);

// ✅ SESUDAH: Channel aktif saat tab Orders dibuka
useEffect(() => {
  // Hanya subscribe saat activeTab === 'orders'
  if (activeTab !== 'orders') return;
  
  setupRealtimeSubscription();
  return () => cleanup();
}, [activeTab]); // Re-subscribe saat ganti tab
```

**Contoh konkret**:
- Admin buka `/admin` (dashboard) → 0 realtime channels
- Admin klik "Orders" tab → 1 channel `admin-orders` subscribe
- Admin klik "Tickets" tab → channel `admin-orders` unsubscribe, `admin-tickets-realtime` subscribe
- Admin klik "Analytics" tab → semua channel unsubscribe, full polling

**Net effect**: -50% persistent channels (hanya yang perlu instant update yang aktif)

---

### 2. **TanStack Query Smart Polling**

Ganti realtime dengan polling **hanya saat tab visible**:

```typescript
// AdminTickets: polling 30s saat tab aktif
const { data } = useQuery({
  queryKey: ['admin-tickets'],
  queryFn: fetchTickets,
  refetchInterval: 30_000,                  // 30s
  refetchIntervalInBackground: false,       // STOP saat tab hidden
  refetchOnWindowFocus: true,               // Refresh saat kembali ke tab
  staleTime: 30_000,                        // Data fresh selama 30s
});
```

**Keuntungan**:
- 0 persistent WebSocket connections untuk tickets
- Polling otomatis stop saat tab hidden (hemat CPU & bandwidth)
- Refresh otomatis saat user kembali ke tab

---

### 3. **Hybrid Pattern: Realtime untuk Critical, Polling untuk Sisanya**

| Component | Before | After | Alasan |
|---|---|---|---|
| **AdminOrders** | Realtime always-on | **Realtime on-demand** (saat tab Orders aktif) | Admin perlu instant notif order baru **hanya saat monitoring** |
| **AdminTickets** | Realtime always-on | **Polling 30s** | Ticket tidak perlu instant, 30s latency acceptable |
| **useNotifications** | Realtime always-on | **Keep realtime** | Notification harus instant di semua halaman |
| **DashboardOrders** | Polling 30s | **Keep polling** | Already optimized ✅ |
| **useWallet** | Polling 30s | **Keep polling** | Already optimized ✅ |

---

### 4. **Visibility API Integration**

Semua polling akan pause saat tab hidden:

```typescript
// Auto-pause polling saat user switch tab
const { data } = useQuery({
  queryKey: ['orders'],
  queryFn: fetchOrders,
  refetchInterval: (data, query) => {
    // Polling hanya saat tab visible
    if (document.visibilityState !== 'visible') return false;
    return 30_000; // 30s
  },
});
```

---

## 📊 Expected Results

| Metric | Before | After | Improvement |
|---|---|---|---|
| **Concurrent channels** (10 users, 1 admin) | 12 | 2-4 | -67% |
| **AdminOrders channel** | Always-on | On-demand (saat tab aktif) | -75% uptime |
| **AdminTickets channel** | Always-on | 0 (polling only) | -100% |
| **Supabase Realtime usage** | 12 × 24h = 288h/day | ~72h/day | -75% |
| **Disk IO (polling)** | 40 req/min | 40 req/min | 0 (same, tapi predictable) |

---

## 🔧 Implementation Plan

### Phase 1: AdminTickets (Easy Win)
1. Remove realtime channel completely
2. Replace with TanStack Query polling 30s
3. Add manual refresh button

### Phase 2: AdminOrders (On-Demand)
1. Move `setupRealtimeSubscription` inside `activeTab === 'orders'` condition
2. Cleanup channel saat pindah tab
3. Test: tab switching doesn't leak channels

### Phase 3: Optimization
1. Add visibility API integration untuk semua polling
2. Increase `staleTime` untuk data analytics (5 min)
3. Add `refetchOnMount: false` untuk data yang jarang berubah

---

## 🎯 Alternative: Socket.IO?

**TL;DR: TIDAK perlu Socket.IO.**

| Aspect | Supabase Realtime (current) | Socket.IO | Rekomendasi |
|---|---|---|---|
| **Infrastructure** | Built-in, 0 setup | Perlu server terpisah | ✅ Keep Supabase |
| **Cost** | Sudah bayar Supabase | +$10-50/bulan server | ✅ Keep Supabase |
| **Latency** | <500ms | <200ms | ⚠️ Tidak signifikan untuk use case ini |
| **Connection limit** | 200 concurrent (Pro) | Unlimited (tapi perlu server) | ✅ On-demand realtime sudah cukup |
| **Complexity** | Low (managed) | High (self-hosted) | ✅ Keep Supabase |

**Kesimpulan**: Socket.IO **overkill** untuk use case ini. On-demand Supabase Realtime + TanStack Query sudah optimal.

---

## 💡 Best Practices Going Forward

1. **Default to polling** (30-60s) untuk data yang tidak critical
2. **Realtime hanya untuk**:
   - Notifications (perlu instant di semua halaman)
   - Admin new order alerts (saat tab Orders aktif)
   - Chat/messaging (jika ada di future)
3. **Always use visibility API** untuk pause polling saat tab hidden
4. **Always cleanup** subscriptions di useEffect return
5. **Monitor** Supabase Realtime connections di dashboard

---

## 🚀 Ready to Implement?

Saya akan implementasikan Phase 1-3 sekarang. Estimasi waktu: 15-20 menit.

**Action plan**:
1. ✅ Slice 8: AdminTickets → remove realtime, add polling
2. ✅ Slice 9: AdminOrders → conditional realtime (on-demand)
3. ✅ Slice 10: Add visibility API integration ke semua polling
4. ✅ Slice 11: Verify & test

Lanjutkan?
