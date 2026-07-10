# NOKOS `/nokos` Page — Root Cause Analysis Report

**Date:** 2026-06-25  
**Project:** Zuxop (zuxop.com)  
**Feature:** Nokos — Virtual Numbers for OTP Verification  
**Investigation Scope:** Full-stack analysis of data flow from external APIs → database → client UI

---

## Executive Summary

The `/nokos` page relies on data flowing through a multi-layered architecture:

```
5SIM API / NOKOS.CO.ID API
    ↓ (sync cron jobs via pg_cron → pg_net → Edge Functions)
Supabase PostgreSQL (nokos_catalog + nokosapi_catalog)
    ↓ (direct REST/RPC calls in dev, Edge Functions in production)
React Query hooks → UI Components (NokosOrderWidget, NokosCountryGrid)
```

**There are 4 independent failure points**, any of which alone can cause missing/distorted data. The project has accumulated **multiple SQL fix scripts** targeting the same recurring issues, indicating these problems have resurfaced repeatedly.

---

## Data Architecture Overview

### Two-Provider System

| Provider | API | Table | Key Column |
|---|---|---|---|
| 5SIM | 5sim.net/v1 | `nokos_catalog` | `operator` (e.g. "telegram", "any") |
| NOKOS.CO.ID | nokos.co.id | `nokosapi_catalog` | `server` (e.g. "s1", "s2") |

- **nokos_catalog** (5SIM): `UNIQUE(country, product, operator)` — created in migration [`20250426120500_nokos_fresh.sql`](supabase/migrations/20250426120500_nokos_fresh.sql:26)
- **nokosapi_catalog** (NOKOS.CO.ID): `UNIQUE(country, product, server)` — created in migration [`20260616_nokosapi_provider.sql`](supabase/migrations/20260616_nokosapi_provider.sql:61)
- Both have `is_active BOOLEAN DEFAULT true` and `stock INTEGER`
- Data is merged client-side in the API layer

### Sync Mechanism (Cron Jobs)

Two Edge Functions sync data into the database hourly:

| Edge Function | Source | Cron Schedule | SQL File |
|---|---|---|---|
| [`nokos-sync-catalog`](supabase/functions/nokos-sync-catalog/index.ts) | 5SIM | Every hour :05 | [`FIX_NOKOS_CRON_FINAL.sql`](supabase/FIX_NOKOS_CRON_FINAL.sql:161) |
| [`nokosapi-sync-catalog`](supabase/functions/nokosapi-sync-catalog/index.ts) | NOKOS.CO.ID | Every hour :07 | [`FIX_NOKOS_CRON_FINAL.sql`](supabase/FIX_NOKOS_CRON_FINAL.sql:178) |

Both sync functions **deactivate entries older than 6 hours** (`synced_at < NOW() - 6 hours`). If sync fails for 6+ consecutive hours, the entire catalog becomes `is_active = false`, resulting in **zero data visible on the page**.

---

## Root Cause #1: Broken Cron Jobs (Most Likely Culprit)

### Evidence

The project contains **three separate SQL fix files** all targeting cron job failures:

1. **[`FIX_CRON_5SIM_AND_NOKOSAPI.sql`](supabase/FIX_CRON_5SIM_AND_NOKOSAPI.sql)** — Hardcodes JWT directly into cron commands because `app.settings.service_role_key` was never set.

2. **[`FIX_NOKOS_CRON_FINAL.sql`](supabase/FIX_NOKOS_CRON_FINAL.sql)** (June 2026) — The definitive fix. States explicitly:
   > "Cron jobs nokos gagal sync karena: app.settings.service_role_key TIDAK PERNAH di-set → current_setting() return NULL → Authorization header kosong"

   This fix uses `ALTER DATABASE postgres SET app.settings.service_role_key = '...'` + `current_setting()` in cron commands.

3. **[`FIX_NOKOS_DATA_NOT_SHOWING.sql`](supabase/FIX_NOKOS_DATA_NOT_SHOWING.sql)** — Diagnostic queries to check if `nokosapi_catalog` is empty and instructions for manual sync trigger.

### Impact

If none of these SQL fixes have been applied to the Supabase database, the cron jobs are still sending requests with **empty Authorization headers**. The Edge Functions would reject them (no valid bearer token), and the sync simply never runs. After 6 hours, the deactivation logic in the previous (successful) sync run would deactivate everything.

### Verification

Run diagnostic queries from [`FIX_NOKOS_CRON_FINAL.sql`](supabase/FIX_NOKOS_CRON_FINAL.sql:19) (Section "BAGIAN 1: DIAGNOSA") in Supabase SQL Editor to check:
- Is `pg_cron` extension enabled?
- Are the cron jobs listed in `cron.job`?
- What does `cron.job_run_details` show for last execution status?
- Is `current_setting('app.settings.service_role_key', true)` NULL?

---

## Root Cause #2: Catalog Tables Empty or Deactivated

### Evidence

- [`fix-nokos-countries.sql`](fix-nokos-countries.sql) re-activates entries where `stock > 0 AND is_active = false` — proving entries were incorrectly deactivated.
- Both sync functions have a **6-hour staleness threshold** for deactivation:
  - [`nokos-sync-catalog/index.ts:262-269`](supabase/functions/nokos-sync-catalog/index.ts:262): `WHERE synced_at < sixHoursAgo AND is_active = true`
  - [`nokosapi-sync-catalog/index.ts:370-378`](supabase/functions/nokosapi-sync-catalog/index.ts:370): Same pattern
- Critical safeguard: deactivation only runs if `rows.length >= 1000` (for 5SIM), meaning if an API returns almost nothing, it won't nuke all data. But this doesn't protect against repeated empty syncs over time.

### Impact

If both tables have `is_active = false` for all rows, every query in the chain returns empty:
- `get_nokos_countries()` → 0 countries
- `get_nokos_apps()` → 0 apps
- `getServicesViaRest(country)` → empty `serviceMap`
- NokosCountryGrid shows "No countries available"
- NokosOrderWidget shows empty dropdowns

### Verification

Run queries from [`FIX_NOKOS_DATA_NOT_SHOWING.sql`](supabase/FIX_NOKOS_DATA_NOT_SHOWING.sql:9):
- Count active rows with stock > 0 in both tables
- Check `MAX(synced_at)` — if it's more than 6 hours ago, data is stale
- Check `nokosapi_sync_log` for last sync timestamp and any errors

---

## Root Cause #3: RPC Functions Not Deployed

### Evidence

The client-side API ([`nokos-api.ts`](src/features/nokos/lib/nokos-api.ts)) bypasses Edge Functions in development (CORS workaround). It relies on **4 RPC functions** that must exist in the Supabase database:

| RPC Function | Used By | Migration File |
|---|---|---|
| [`get_nokos_countries()`](supabase/migrations/20260616_nokos_get_options_rpcs.sql:8) | [`getCountriesViaRpc()`](src/features/nokos/lib/nokos-api.ts:349), NokosCountryGrid | `20260616_nokos_get_options_rpcs.sql` |
| [`get_nokos_apps()`](supabase/migrations/20260625_get_nokos_apps_rpc.sql:10) | [`getAppsViaRpc()`](src/features/nokos/lib/nokos-api.ts:379) | `20260625_get_nokos_apps_rpc.sql` |
| [`get_nokos_services_5sim(TEXT)`](supabase/migrations/20260616_nokos_get_options_rpcs.sql:25) | Edge Function (not directly called client-side) | `20260616_nokos_get_options_rpcs.sql` |
| [`get_nokos_services_nokosapi(TEXT)`](supabase/migrations/20260616_nokos_get_options_rpcs.sql:41) | Edge Function (not directly called client-side) | `20260616_nokos_get_options_rpcs.sql` |

The client's `getServicesViaRest()` in [`nokos-api.ts:449-538`](src/features/nokos/lib/nokos-api.ts:449) directly queries `nokos_catalog` and `nokosapi_catalog` tables (doesn't use RPC), so the services query would work even without those RPCs. But countries and apps rely on RPC.

### Impact

If `get_nokos_countries()` and `get_nokos_apps()` RPCs were never created (migrations not applied), the client would get an error for countries and apps dropdowns.

### Verification

Run in Supabase SQL Editor:
```sql
SELECT proname FROM pg_proc WHERE proname LIKE 'get_nokos%';
```

---

## Root Cause #4: API Key Issues

### Evidence

The `.env` file ([`.env`](.env:9)) has valid Supabase public credentials, but the Edge Function syncs require **secret API keys** set as Supabase Edge Function Secrets:

| Secret Name | Used By | Status |
|---|---|---|
| `FIVESIM_API_KEY` | [`nokos-sync-catalog`](supabase/functions/nokos-sync-catalog/index.ts:33) | Unknown |
| `NOKOS_API_KEY` | [`nokosapi-sync-catalog`](supabase/functions/nokosapi-sync-catalog/index.ts:48) and [`_shared/nokosapi.ts`](supabase/functions/_shared/nokosapi.ts:38) | Unknown |

If either secret is missing or expired, the sync Edge Function will fail silently or return error responses.

### Impact

Even if cron jobs are correctly configured and authorized, the sync will fail at the external API call level if the API keys are invalid.

---

## Current Dev Environment State

From [`dev-output.txt`](dev-output.txt) analysis:

- ✅ Vite dev server **is running** on `localhost:5174` (and network at 192.168.100.37:5174)
- ✅ Started in 302ms with no errors
- ✅ `@upstash/redis` dependency optimized
- ✅ HMR (Hot Module Replacement) is active — Nokos components are being edited
- ✅ Supabase credentials in `.env` are valid (`cwuyvdujjyflquoksqww.supabase.co`)
- ⚠️ The `fix-nokos-rest.mjs` patch has been applied (Edge Functions bypassed in dev)
- ⚠️ The `fix-nokos-debug-wire.mjs` patch is active (console logging enabled for services)

---

## Data Flow Diagram (Dev Mode)

```
┌─────────────────────────────────────────────────────────────────┐
│ BROWSER (localhost:5174)                                         │
│                                                                   │
│  NokosOrderWidget                                                │
│    ├─ useNokosApps()        ──RPC──▶ get_nokos_apps()           │
│    ├─ useNokosCountriesForApp() ──REST─▶ nokos_catalog +        │
│    │                                     nokosapi_catalog        │
│    └─ useNokosServices()    ──REST─▶ nokos_catalog +            │
│  (via getServicesViaRestDebug)         nokosapi_catalog          │
│                                                                   │
│  NokosCountryGrid                                                │
│    └─ nokosApi.getCountries() ──RPC──▶ get_nokos_countries()    │
└─────────────────────────────────────────────────────────────────┘
         │                              │
         │  CORS bypass in dev          │ Direct Supabase REST/RPC
         │  (no Edge Function)          │
         ▼                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ SUPABASE (cwuyvdujjyflquoksqww.supabase.co)                      │
│                                                                   │
│  PostgreSQL                                                       │
│    ├─ nokos_catalog (5SIM data)                                   │
│    ├─ nokosapi_catalog (NOKOS.CO.ID data)                        │
│    ├─ get_nokos_countries() RPC                                   │
│    ├─ get_nokos_apps() RPC                                        │
│    └─ get_nokosapi_catalog_stats() RPC                            │
│                                                                   │
│  pg_cron (optional — requires extension)                         │
│    ├─ nokos-5sim-sync-hourly      → /nokos-sync-catalog          │
│    ├─ nokos-nokosapi-sync-hourly  → /nokosapi-sync-catalog       │
│    ├─ nokos-nokosapi-active-orders → /nokosapi-cron-sync-active  │
│    └─ nokos-5sim-auto-refund      → /nokos-cron-sync-active      │
│                                                                   │
│  Edge Functions (Deno)                                            │
│    ├─ nokos-sync-catalog   → 5sim.net/v1                          │
│    ├─ nokosapi-sync-catalog → nokos.co.id API                     │
│    ├─ nokos-get-options    → merged options (production path)    │
│    ├─ nokos-create-order   → 5sim.net/v1 or nokos.co.id          │
│    └─ nokosapi-cron-sync-active → active order polling           │
└─────────────────────────────────────────────────────────────────┘
```

---

## Priority Remediation Steps

### Step 1: Verify Database State (Non-Destructive)
Run the diagnostic queries from [`FIX_NOKOS_DATA_NOT_SHOWING.sql`](supabase/FIX_NOKOS_DATA_NOT_SHOWING.sql) in Supabase SQL Editor to determine:
- Are catalog tables empty, partially populated, or fully populated but deactivated?
- When was the last sync?

### Step 2: Fix Cron Jobs (If Broken)
Apply [`FIX_NOKOS_CRON_FINAL.sql`](supabase/FIX_NOKOS_CRON_FINAL.sql) — this is the most recent and comprehensive fix:
1. Set `app.settings.supabase_url` and `app.settings.service_role_key` at database level
2. Clean up old broken cron jobs
3. Re-schedule all 4 cron jobs using `current_setting()` (single source of truth)
4. Verify with the test Edge Function call

### Step 3: Re-activate Deactivated Data (If Needed)
If data exists but is deactivated, run [`fix-nokos-countries.sql`](fix-nokos-countries.sql) or manually trigger a sync via the admin API endpoint [`api/admin/trigger-nokos-sync.ts`](api/admin/trigger-nokos-sync.ts).

### Step 4: Deploy RPC Functions (If Missing)
Ensure migrations [`20260616_nokos_get_options_rpcs.sql`](supabase/migrations/20260616_nokos_get_options_rpcs.sql) and [`20260625_get_nokos_apps_rpc.sql`](supabase/migrations/20260625_get_nokos_apps_rpc.sql) have been applied to the database.

### Step 5: Verify API Keys
Check Supabase Dashboard → Edge Functions → Secrets for `FIVESIM_API_KEY` and `NOKOS_API_KEY`.

---

## Files Examined (Complete Inventory)

| Layer | Files |
|---|---|
| **Pages** | [`NokosHomePage.tsx`](src/features/nokos/pages/NokosHomePage.tsx), [`NokosAppsPage.tsx`](src/features/nokos/pages/NokosAppsPage.tsx), [`NokosAppPage.tsx`](src/features/nokos/pages/NokosAppPage.tsx), [`NokosCountryPage.tsx`](src/features/nokos/pages/NokosCountryPage.tsx), [`NokosServicePage.tsx`](src/features/nokos/pages/NokosServicePage.tsx), [`NokosNegaraPage.tsx`](src/features/nokos/pages/NokosNegaraPage.tsx), [`NokosHistory.tsx`](src/features/nokos/pages/NokosHistory.tsx) |
| **Components** | [`NokosOrderWidget.tsx`](src/features/nokos/components/NokosOrderWidget.tsx), [`NokosCountryGrid.tsx`](src/features/nokos/components/NokosCountryGrid.tsx), [`NokosSlugResolver.tsx`](src/features/nokos/components/NokosSlugResolver.tsx), [`NokosErrorBoundary.tsx`](src/features/nokos/components/NokosErrorBoundary.tsx) |
| **API Client** | [`nokos-api.ts`](src/features/nokos/lib/nokos-api.ts) (649 lines, patched by `fix-nokos-rest.mjs`) |
| **React Hooks** | [`useNokosOptions.ts`](src/features/nokos/hooks/useNokosOptions.ts), [`useNokosOrder.ts`](src/features/nokos/hooks/useNokosOrder.ts), [`useNokosHistory.ts`](src/features/nokos/hooks/useNokosHistory.ts) |
| **Edge Functions** | [`nokos-get-options/index.ts`](supabase/functions/nokos-get-options/index.ts), [`nokos-sync-catalog/index.ts`](supabase/functions/nokos-sync-catalog/index.ts), [`nokosapi-sync-catalog/index.ts`](supabase/functions/nokosapi-sync-catalog/index.ts), [`_shared/nokosapi.ts`](supabase/functions/_shared/nokosapi.ts) |
| **Database Migrations** | [`20250426120500_nokos_fresh.sql`](supabase/migrations/20250426120500_nokos_fresh.sql), [`20260616_nokosapi_provider.sql`](supabase/migrations/20260616_nokosapi_provider.sql), [`20260616_nokos_get_options_rpcs.sql`](supabase/migrations/20260616_nokos_get_options_rpcs.sql), [`20260625_get_nokos_apps_rpc.sql`](supabase/migrations/20260625_get_nokos_apps_rpc.sql) |
| **SQL Fixes** | [`FIX_NOKOS_CRON_FINAL.sql`](supabase/FIX_NOKOS_CRON_FINAL.sql), [`FIX_CRON_5SIM_AND_NOKOSAPI.sql`](supabase/FIX_CRON_5SIM_AND_NOKOSAPI.sql), [`FIX_NOKOS_DATA_NOT_SHOWING.sql`](supabase/FIX_NOKOS_DATA_NOT_SHOWING.sql), [`CHECK_NOKOSAPI_DATA.sql`](supabase/CHECK_NOKOSAPI_DATA.sql), [`fix-nokos-countries.sql`](fix-nokos-countries.sql), [`fix-nokos-performance.sql`](fix-nokos-performance.sql) |
| **Debug Scripts** | [`fix-nokos-rest.mjs`](fix-nokos-rest.mjs), [`fix-nokos-debug-wire.mjs`](fix-nokos-debug-wire.mjs), [`verify-nokos-e2e.mjs`](verify-nokos-e2e.mjs) |
| **Config** | [`.env`](.env), [`.env.example`](.env.example), [`supabase.ts`](src/lib/supabase.ts) |
| **Admin API** | [`api/admin/trigger-nokos-sync.ts`](api/admin/trigger-nokos-sync.ts) |
| **Utils** | [`nokosCountryMap.ts`](src/utils/nokosCountryMap.ts), [`nokosCountrySEO.ts`](src/utils/nokosCountrySEO.ts) |
| **Documentation** | [`NOKOS_SETUP.md`](NOKOS_SETUP.md), [`NOKOS_CHECKLIST.md`](NOKOS_CHECKLIST.md), [`NOKOS_FASE2_README.md`](NOKOS_FASE2_README.md) |

---

## Conclusion

The `/nokos` page missing data is **most likely caused by failed cron sync jobs** due to misconfigured `app.settings.service_role_key`, leading to data deactivation after 6 hours. The definitive fix is in [`FIX_NOKOS_CRON_FINAL.sql`](supabase/FIX_NOKOS_CRON_FINAL.sql). Secondary possibilities include RPC functions not deployed, API keys missing from Edge Function secrets, or both catalog tables being empty. The diagnostic SQL in [`FIX_NOKOS_DATA_NOT_SHOWING.sql`](supabase/FIX_NOKOS_DATA_NOT_SHOWING.sql) should be run first to determine the exact state before applying fixes.
