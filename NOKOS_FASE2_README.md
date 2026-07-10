# Nokos FASE 2 - Hybrid Cache Implementation

## Overview
FASE 2 implements a hybrid caching strategy:
- **TOP 50 services**: Synced to database (nokos_catalog) every hour
- **400+ other services**: Fetched on-demand from 5SIM API via search

## New/Updated Edge Functions

### 1. `nokos-sync-catalog` (REVISED)
**Purpose**: Sync TOP 50 popular services to database

**Changes**:
- Now fetches ALL prices from 5SIM in one request
- Processes TOP_50_SERVICES array (hardcoded)
- Syncs all countries and operators for these services
- Writes to nokos_catalog table with priority sorting
- Logs sync stats to nokos_sync_log table

**Deploy**:
```bash
supabase functions deploy nokos-sync-catalog
```

**Set Cron Schedule** (via Supabase Dashboard):
1. Go to Database → Cron Jobs
2. Add new job:
   - Name: `sync-nokos-catalog`
   - Schedule: `0 * * * *` (every hour)
   - Function: `nokos-sync-catalog`

### 2. `nokos-search-service` (NEW)
**Purpose**: Real-time search for ALL 5SIM services

**Features**:
- Search by service name (case-insensitive)
- Optional country filter
- In-memory caching (5 min TTL)
- Returns up to 20 results sorted by stock
- Calculates IDR prices with tiered markup

**Request**:
```json
POST /functions/v1/nokos-search-service
{
  "query": "whatsapp",
  "country": "indonesia"  // optional
}
```

**Response**:
```json
{
  "results": [
    {
      "service_name": "whatsapp",
      "display_name": "WhatsApp",
      "countries": [
        {
          "country": "indonesia",
          "country_display": "Indonesia",
          "country_flag": "🇮🇩",
          "operator": "any",
          "price_idr": 3500,
          "stock": 150
        }
      ],
      "min_price_idr": 2500,
      "total_stock": 1250
    }
  ],
  "total": 1,
  "cached": false
}
```

**Deploy**:
```bash
supabase functions deploy nokos-search-service
```

### 3. `nokos-get-countries` (NEW)
**Purpose**: Get all countries and operators for a specific service

**Features**:
- Check database first (for TOP 50 services)
- Fallback to 5SIM API if not in cache
- Sorted by priority (Indonesia first)
- Returns all operators per country

**Request**:
```json
POST /functions/v1/nokos-get-countries
{
  "service": "whatsapp"
}
```

**Response**:
```json
{
  "service": "whatsapp",
  "countries": [
    {
      "country": "indonesia",
      "country_display": "Indonesia",
      "country_flag": "🇮🇩",
      "operators": [
        { "operator": "any", "price_idr": 3500, "stock": 150 }
      ],
      "best_price_idr": 3500,
      "total_stock": 150
    }
  ],
  "total": 1,
  "source": "database"  // or "5sim_api"
}
```

**Deploy**:
```bash
supabase functions deploy nokos-get-countries
```

## Shared Module

### `_shared/country-map.ts`
Comprehensive country mapping with:
- 140+ country codes
- Indonesian display names
- Flag emojis
- Priority ordering (Indonesia = 1, SEA countries = 2-10)

**Functions**:
- `getCountryInfo(code)` - Get full country info
- `getCountryFlag(code)` - Get flag emoji
- `getCountryDisplay(code)` - Get Indonesian name
- `sortCountriesByPriority(countries)` - Sort by priority

## Database Schema Updates

### nokos_catalog (existing, updated)
Added columns:
- `country_flag` (text) - Emoji flag
- `priority` (integer) - Sort priority
- `updated_at` (timestamp) - Last sync time

### nokos_sync_log (new table)
```sql
CREATE TABLE nokos_sync_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  synced_at timestamp with time zone NOT NULL,
  total_services integer NOT NULL,
  total_rows integer NOT NULL,
  duration_ms integer NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);
```

## TOP 50 Services List

The following services are cached in database:

**Social Media**:
- whatsapp, telegram, instagram, facebook, twitter
- tiktok, snapchat, linkedin, pinterest, discord

**Google & Email**:
- google, gmail, yahoo, outlook, hotmail

**E-commerce Indonesia**:
- shopee, tokopedia, lazada, bukalapak, blibli

**Ride & Delivery**:
- gojek, grab, ojol, maxim, indriver

**Finance & Crypto**:
- ovo, dana, linkaja, jenius
- binance, bybit, okx, kucoin, bitget, coinbase

**Gaming**:
- steam, pubg, freefire, mobilelegends, roblox

**Streaming & Others**:
- netflix, spotify, youtube, amazon, apple
- microsoft, line, viber, wechat, zalo

## Deployment Steps

1. **Deploy shared module**:
   ```bash
   supabase functions deploy _shared/country-map
   ```

2. **Deploy revised sync function**:
   ```bash
   supabase functions deploy nokos-sync-catalog
   ```

3. **Deploy new functions**:
   ```bash
   supabase functions deploy nokos-search-service
   supabase functions deploy nokos-get-countries
   ```

4. **Set environment variables**:
   ```bash
   supabase secrets set FIVESIM_API_KEY=your_api_key_here
   ```

5. **Set up cron job** (via Dashboard or CLI):
   ```bash
   supabase cron jobs create \
     --name "sync-nokos-catalog" \
     --schedule "0 * * * *" \
     --function "nokos-sync-catalog"
   ```

6. **Manual sync** (first time):
   ```bash
   curl -X POST https://your-project.supabase.co/functions/v1/nokos-sync-catalog \
     -H "Authorization: Bearer your-anon-key"
   ```

## Frontend Integration

### For landing page (TOP 50 services):
```typescript
// Use existing hook - fetches from nokos_catalog
const { catalog, loading } = useNokosCatalog();
```

### For search (ALL services):
```typescript
// New search function
const searchServices = async (query: string) => {
  const { data } = await supabase.functions.invoke('nokos-search-service', {
    body: { query, country: 'indonesia' }
  });
  return data.results;
};
```

### For country selection:
```typescript
// Get countries for selected service
const getCountries = async (service: string) => {
  const { data } = await supabase.functions.invoke('nokos-get-countries', {
    body: { service }
  });
  return data.countries;
};
```

## Performance Benefits

- **Landing page**: Fast DB query (< 100ms) for TOP 50 services
- **Search**: Direct 5SIM API with 5-min cache
- **Country selection**: DB for TOP 50, API for others
- **Reduced DB size**: Only ~5,000 rows instead of 50,000+
- **Cost savings**: Less frequent 5SIM API calls

## Monitoring

Check sync logs:
```sql
SELECT * FROM nokos_sync_log 
ORDER BY synced_at DESC 
LIMIT 10;
```

Check catalog stats:
```sql
SELECT 
  service_name, 
  count(*) as countries,
  sum(stock) as total_stock
FROM nokos_catalog 
GROUP BY service_name 
ORDER BY total_stock DESC;
```
