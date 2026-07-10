-- ============================================================
-- NOKOS.CO.ID Provider — New Tables
-- ============================================================
-- Adds NOKOS.CO.ID as a SECOND provider alongside 5SIM.
-- Does NOT modify any existing tables (nokos_catalog,
-- nokos_orders, etc.) — all new tables use nokosapi_ prefix.
--
-- New tables:
--   nokosapi_catalog     — synced prices/stock from nokos.co.id
--   nokosapi_countries   — country list from nokos.co.id API
--   nokosapi_services    — service list from nokos.co.id API
--   nokosapi_orders      — orders placed via nokos.co.id
--   nokosapi_sync_log    — sync audit log
--
-- New cron jobs:
--   nokosapi-sync-catalog-hourly   every hour :07
--   nokosapi-cron-sync-active-5min every 5 min
-- ============================================================

-- ─── 1. nokosapi_countries ─────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS nokosapi_countries (
  id          BIGSERIAL PRIMARY KEY,
  country_id  INTEGER      NOT NULL UNIQUE, -- NOKOS numeric ID (e.g. 6 = Indonesia)
  name        TEXT         NOT NULL,
  prefix      TEXT,                          -- "+62"
  slug        TEXT,                          -- "indonesia"
  updated_at  TIMESTAMPTZ  DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nokosapi_countries_slug ON nokosapi_countries (slug);

ALTER TABLE nokosapi_countries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "nokosapi_countries_public_read" ON nokosapi_countries;
CREATE POLICY "nokosapi_countries_public_read" ON nokosapi_countries
  FOR SELECT USING (true);

COMMENT ON TABLE nokosapi_countries IS 'Countries from NOKOS.CO.ID API (synced hourly)';

-- ─── 2. nokosapi_services ──────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS nokosapi_services (
  id         BIGSERIAL PRIMARY KEY,
  code       TEXT NOT NULL UNIQUE,  -- NOKOS code e.g. "wa"
  name       TEXT NOT NULL,          -- "WhatsApp"
  slug       TEXT,                   -- "whatsapp"
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nokosapi_services_slug ON nokosapi_services (slug);

ALTER TABLE nokosapi_services ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "nokosapi_services_public_read" ON nokosapi_services;
CREATE POLICY "nokosapi_services_public_read" ON nokosapi_services
  FOR SELECT USING (true);

COMMENT ON TABLE nokosapi_services IS 'Services/apps from NOKOS.CO.ID API (synced hourly)';

-- ─── 3. nokosapi_catalog ───────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS nokosapi_catalog (
  id           BIGSERIAL    PRIMARY KEY,
  country      TEXT         NOT NULL,    -- slug e.g. "indonesia"
  country_id   INTEGER,                   -- NOKOS numeric ID
  product      TEXT         NOT NULL,    -- slug e.g. "whatsapp"
  service_code TEXT,                      -- NOKOS code e.g. "wa"
  server       TEXT         NOT NULL DEFAULT 's2',  -- "s2" | "s1"
  cost_idr     INTEGER      NOT NULL DEFAULT 0,      -- raw cost from NOKOS (IDR)
  price_idr    INTEGER      NOT NULL DEFAULT 0,      -- selling price after markup
  stock        INTEGER      NOT NULL DEFAULT 0,
  is_active    BOOLEAN      NOT NULL DEFAULT true,
  synced_at    TIMESTAMPTZ  DEFAULT now(),
  created_at   TIMESTAMPTZ  DEFAULT now(),

  CONSTRAINT uq_nokosapi_catalog UNIQUE (country, product, server)
);

CREATE INDEX IF NOT EXISTS idx_nokosapi_catalog_lookup
  ON nokosapi_catalog (country, product, server, is_active)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_nokosapi_catalog_country
  ON nokosapi_catalog (country, is_active, stock)
  WHERE is_active = true AND stock > 0;

CREATE INDEX IF NOT EXISTS idx_nokosapi_catalog_product
  ON nokosapi_catalog (product, is_active)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_nokosapi_catalog_synced
  ON nokosapi_catalog (synced_at);

ALTER TABLE nokosapi_catalog ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "nokosapi_catalog_public_read" ON nokosapi_catalog;
CREATE POLICY "nokosapi_catalog_public_read" ON nokosapi_catalog
  FOR SELECT USING (true);

COMMENT ON TABLE nokosapi_catalog IS 'Price & stock catalog from NOKOS.CO.ID (synced hourly)';

-- ─── 4. nokosapi_orders ────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS nokosapi_orders (
  id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID         NOT NULL REFERENCES auth.users (id),
  service       TEXT         NOT NULL,   -- slug e.g. "whatsapp"
  service_code  TEXT,                     -- NOKOS code e.g. "wa"
  country       TEXT         NOT NULL,   -- slug e.g. "indonesia"
  country_id    INTEGER,
  server        TEXT         NOT NULL DEFAULT 's2',
  phone         TEXT         NOT NULL,
  activation_id BIGINT       NOT NULL,   -- NOKOS activation_id (upstream ID)
  status        TEXT         NOT NULL DEFAULT 'PENDING',
  -- Status values: PENDING | RECEIVED | FINISHED | CANCELED | TIMEOUT | BANNED
  price_idr     INTEGER      NOT NULL,
  cost_idr      INTEGER      NOT NULL DEFAULT 0,
  otp           TEXT,
  sms_text      TEXT,
  expires_at    TIMESTAMPTZ,
  refunded_at   TIMESTAMPTZ,
  refund_reason TEXT,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_nokosapi_orders_user_id
  ON nokosapi_orders (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_nokosapi_orders_status
  ON nokosapi_orders (status, refunded_at)
  WHERE status IN ('PENDING', 'RECEIVED');

CREATE INDEX IF NOT EXISTS idx_nokosapi_orders_activation_id
  ON nokosapi_orders (activation_id);

CREATE INDEX IF NOT EXISTS idx_nokosapi_orders_created_at
  ON nokosapi_orders (created_at DESC);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION public.set_nokosapi_orders_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

DROP TRIGGER IF EXISTS trg_nokosapi_orders_updated_at ON nokosapi_orders;
CREATE TRIGGER trg_nokosapi_orders_updated_at
  BEFORE UPDATE ON nokosapi_orders
  FOR EACH ROW EXECUTE FUNCTION public.set_nokosapi_orders_updated_at();

-- RLS
ALTER TABLE nokosapi_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "nokosapi_orders_user_own" ON nokosapi_orders;
CREATE POLICY "nokosapi_orders_user_own" ON nokosapi_orders
  FOR ALL USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "nokosapi_orders_service_role" ON nokosapi_orders;
CREATE POLICY "nokosapi_orders_service_role" ON nokosapi_orders
  FOR ALL USING (auth.role() = 'service_role');

COMMENT ON TABLE nokosapi_orders IS 'Orders placed via NOKOS.CO.ID provider';

-- ─── 5. nokosapi_sync_log ──────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS nokosapi_sync_log (
  id               BIGSERIAL    PRIMARY KEY,
  synced_rows      INTEGER,
  skipped_rows     INTEGER,
  deactivated_rows INTEGER,
  duration_ms      INTEGER,
  error            TEXT,
  created_at       TIMESTAMPTZ  DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nokosapi_sync_log_created
  ON nokosapi_sync_log (created_at DESC);

-- Cleanup function (keep last 100 entries)
CREATE OR REPLACE FUNCTION public.cleanup_nokosapi_sync_log()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  DELETE FROM nokosapi_sync_log
  WHERE id NOT IN (
    SELECT id FROM nokosapi_sync_log ORDER BY created_at DESC LIMIT 100
  );
END; $$;

COMMENT ON TABLE nokosapi_sync_log IS 'Audit log for NOKOS.CO.ID catalog sync runs';

-- ─── 6. Useful RPCs ────────────────────────────────────────────────────────

-- Stats for admin panel
CREATE OR REPLACE FUNCTION public.get_nokosapi_catalog_stats()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER STABLE AS $$
DECLARE v jsonb;
BEGIN
  SELECT jsonb_build_object(
    'total_active',    COUNT(*) FILTER (WHERE is_active),
    'total_countries', COUNT(DISTINCT country) FILTER (WHERE is_active),
    'total_products',  COUNT(DISTINCT product) FILTER (WHERE is_active),
    's2_count',        COUNT(*) FILTER (WHERE is_active AND server = 's2'),
    's1_count',        COUNT(*) FILTER (WHERE is_active AND server = 's1'),
    'last_synced',     MAX(synced_at),
    'min_price_idr',   MIN(price_idr) FILTER (WHERE is_active AND stock > 0)
  ) INTO v FROM nokosapi_catalog;
  RETURN v;
END; $$;

GRANT EXECUTE ON FUNCTION public.get_nokosapi_catalog_stats() TO authenticated, anon;

-- Get cheapest NOKOS price for a service+country combo
CREATE OR REPLACE FUNCTION public.get_nokosapi_price(
  p_country TEXT,
  p_product TEXT,
  p_server  TEXT DEFAULT 's2'
)
RETURNS TABLE (price_idr INTEGER, cost_idr INTEGER, stock INTEGER, server TEXT)
LANGUAGE plpgsql SECURITY DEFINER STABLE AS $$
BEGIN
  RETURN QUERY
  SELECT nc.price_idr, nc.cost_idr, nc.stock, nc.server
  FROM nokosapi_catalog nc
  WHERE nc.country = p_country
    AND nc.product = p_product
    AND nc.server  = p_server
    AND nc.is_active = true
    AND nc.stock > 0
  ORDER BY nc.price_idr ASC
  LIMIT 1;
END; $$;

GRANT EXECUTE ON FUNCTION public.get_nokosapi_price(TEXT, TEXT, TEXT) TO authenticated, anon;

-- ─── 7. pg_cron jobs for NOKOS.CO.ID provider ──────────────────────────────

-- Hourly catalog sync (offset :07 to not clash with 5SIM at :05)
DO $outer$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    BEGIN PERFORM cron.unschedule('nokosapi-sync-catalog-hourly'); EXCEPTION WHEN OTHERS THEN NULL; END;
    PERFORM cron.schedule(
      'nokosapi-sync-catalog-hourly',
      '7 * * * *',
      $cron$
        SELECT net.http_post(
          url     := current_setting('app.settings.supabase_url', true) || '/functions/v1/nokosapi-sync-catalog',
          headers := jsonb_build_object(
            'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true),
            'Content-Type', 'application/json'
          ),
          body    := '{}'::jsonb
        );
      $cron$
    );
    RAISE NOTICE 'pg_cron: nokosapi-sync-catalog-hourly scheduled (every hour at :07)';
  ELSE
    RAISE NOTICE 'pg_cron not enabled — nokosapi sync schedule skipped';
  END IF;
END $outer$;

-- Every 5 minutes: sync active NOKOS orders
DO $outer2$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    BEGIN PERFORM cron.unschedule('nokosapi-cron-sync-active-5min'); EXCEPTION WHEN OTHERS THEN NULL; END;
    PERFORM cron.schedule(
      'nokosapi-cron-sync-active-5min',
      '*/5 * * * *',
      $cron2$
        SELECT net.http_post(
          url     := current_setting('app.settings.supabase_url', true) || '/functions/v1/nokosapi-cron-sync-active',
          headers := jsonb_build_object(
            'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true),
            'Content-Type', 'application/json'
          ),
          body    := '{}'::jsonb
        );
      $cron2$
    );
    RAISE NOTICE 'pg_cron: nokosapi-cron-sync-active-5min scheduled';
  END IF;
END $outer2$;

-- Daily cleanup of sync log
DO $outer3$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    BEGIN PERFORM cron.unschedule('nokosapi-cleanup-sync-log'); EXCEPTION WHEN OTHERS THEN NULL; END;
    PERFORM cron.schedule('nokosapi-cleanup-sync-log', '15 3 * * *', 'SELECT public.cleanup_nokosapi_sync_log();');
  END IF;
END $outer3$;

-- ─── Done ─────────────────────────────────────────────────────────────────

DO $$
BEGIN
  RAISE NOTICE '======================================================';
  RAISE NOTICE 'NOKOS.CO.ID Provider Migration Complete!';
  RAISE NOTICE '';
  RAISE NOTICE 'New tables:';
  RAISE NOTICE '  nokosapi_countries  — country list';
  RAISE NOTICE '  nokosapi_services   — service/app list';
  RAISE NOTICE '  nokosapi_catalog    — prices+stock (markup applied)';
  RAISE NOTICE '  nokosapi_orders     — user orders via NOKOS.id';
  RAISE NOTICE '  nokosapi_sync_log   — sync audit log';
  RAISE NOTICE '';
  RAISE NOTICE 'New cron jobs:';
  RAISE NOTICE '  nokosapi-sync-catalog-hourly   every hour at :07';
  RAISE NOTICE '  nokosapi-cron-sync-active-5min every 5 minutes';
  RAISE NOTICE '';
  RAISE NOTICE 'Original 5SIM tables UNTOUCHED:';
  RAISE NOTICE '  nokos_catalog, nokos_orders (unchanged)';
  RAISE NOTICE '';
  RAISE NOTICE 'Next steps:';
  RAISE NOTICE '  1. Set NOKOS_API_KEY in Supabase Edge Function secrets';
  RAISE NOTICE '  2. Deploy: supabase functions deploy nokosapi-sync-catalog';
  RAISE NOTICE '  3. Trigger first sync manually from admin panel';
  RAISE NOTICE '======================================================';
END $$;
