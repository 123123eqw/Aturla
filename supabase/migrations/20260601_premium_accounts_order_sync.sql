-- ============================================================
-- Premium Accounts — Order Sync & Active Period
-- Date: 2026-06-01
-- ============================================================

BEGIN;

-- ─── 1. Buat tabel dasar dulu (jika belum ada) ──────────────────────────────

CREATE TABLE IF NOT EXISTS premium_apps (
  id         UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name       TEXT NOT NULL,
  icon_url   TEXT,
  category   TEXT NOT NULL DEFAULT 'other',
  color      TEXT NOT NULL DEFAULT '#685AFF',
  is_active  BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS premium_accounts (
  id                  UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  email               TEXT NOT NULL,
  password_encrypted  TEXT NOT NULL,
  app_id              UUID REFERENCES premium_apps(id) ON DELETE SET NULL,  -- nullable: akun bisa tanpa app
  email_status        TEXT NOT NULL DEFAULT 'active'
                        CHECK (email_status IN ('active', 'inactive', 'login_with_number')),
  created_date        DATE NOT NULL DEFAULT CURRENT_DATE,
  warranty_until      DATE,
  warranty_notes      TEXT,
  notes               TEXT,
  is_archived         BOOLEAN NOT NULL DEFAULT false,
  created_by          UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS premium_account_slots (
  id            UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  account_id    UUID NOT NULL REFERENCES premium_accounts(id) ON DELETE CASCADE,
  app_id        UUID REFERENCES premium_apps(id) ON DELETE SET NULL,
  slot_name     TEXT,
  user_name     TEXT,
  user_phone    TEXT,
  user_email    TEXT,
  premium_start DATE,
  premium_end   DATE,
  status        TEXT NOT NULL DEFAULT 'available'
                  CHECK (status IN ('active', 'expired', 'available', 'suspended')),
  price         NUMERIC(12,2) NOT NULL DEFAULT 0,
  notes         TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ─── 2. Tambah kolom baru ke premium_account_slots ──────────────────────────

-- Fix: tabel lama mungkin punya app_id NOT NULL — jadikan nullable
ALTER TABLE premium_accounts
  ALTER COLUMN app_id DROP NOT NULL;

ALTER TABLE premium_account_slots
  ADD COLUMN IF NOT EXISTS order_id      UUID REFERENCES orders(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS order_invoice TEXT;

-- ─── 3. Unique indexes ──────────────────────────────────────────────────────

-- Nama app unik (untuk ON CONFLICT saat auto-create dari order)
CREATE UNIQUE INDEX IF NOT EXISTS uq_premium_apps_name
  ON premium_apps (name);

-- Email akun premium: case-insensitive unique
-- Pakai CREATE UNIQUE INDEX (bukan UNIQUE constraint) karena ada ekspresi lower()
DROP INDEX IF EXISTS uq_premium_accounts_email;
CREATE UNIQUE INDEX uq_premium_accounts_email
  ON premium_accounts (lower(email));

-- Satu order hanya bisa punya satu slot per akun (untuk idempotency)
-- TIDAK pakai DEFERRABLE karena ON CONFLICT tidak support deferrable constraint
ALTER TABLE premium_account_slots
  DROP CONSTRAINT IF EXISTS uq_premium_slot_account_order;
ALTER TABLE premium_account_slots
  ADD CONSTRAINT uq_premium_slot_account_order
  UNIQUE (account_id, order_id);

-- ─── 4. Indexes untuk performa ──────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_premium_slots_order_id
  ON premium_account_slots(order_id)
  WHERE order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_premium_slots_user_email
  ON premium_account_slots(user_email)
  WHERE user_email IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_premium_slots_expire_check
  ON premium_account_slots(premium_end, status)
  WHERE status = 'active';

-- ─── 5. RLS ─────────────────────────────────────────────────────────────────

ALTER TABLE premium_apps          ENABLE ROW LEVEL SECURITY;
ALTER TABLE premium_accounts      ENABLE ROW LEVEL SECURITY;
ALTER TABLE premium_account_slots ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Admin full access premium_apps" ON premium_apps;
  CREATE POLICY "Admin full access premium_apps" ON premium_apps
    FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

  DROP POLICY IF EXISTS "Public read premium_apps" ON premium_apps;
  CREATE POLICY "Public read premium_apps" ON premium_apps
    FOR SELECT USING (is_active = true);

  DROP POLICY IF EXISTS "Admin full access premium_accounts" ON premium_accounts;
  CREATE POLICY "Admin full access premium_accounts" ON premium_accounts
    FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

  DROP POLICY IF EXISTS "Admin full access premium_account_slots" ON premium_account_slots;
  CREATE POLICY "Admin full access premium_account_slots" ON premium_account_slots
    FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- ─── 6. RPC: upsert_premium_slot_from_order ─────────────────────────────────
-- Dipanggil dari AdminOrders saat admin klik "Kirim Akun ke User"
-- Return: JSONB { success, account_id, slot_id, action: 'created'|'updated' }

CREATE OR REPLACE FUNCTION upsert_premium_slot_from_order(
  p_account_email    TEXT,
  p_account_password TEXT,
  p_order_id         UUID,
  p_order_invoice    TEXT,
  p_customer_name    TEXT,
  p_customer_email   TEXT,
  p_customer_phone   TEXT,
  p_premium_start    DATE,
  p_premium_end      DATE,
  p_price            NUMERIC DEFAULT 0,
  p_slot_name        TEXT    DEFAULT NULL,
  p_notes            TEXT    DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role TEXT;
  v_account_id  UUID;
  v_slot_id     UUID;
  v_action      TEXT;
  v_slot_status TEXT;
BEGIN
  -- Auth: hanya admin
  SELECT role INTO v_caller_role FROM profiles WHERE id = auth.uid();
  IF v_caller_role IS DISTINCT FROM 'admin' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized: admin only');
  END IF;

  IF p_account_email IS NULL OR trim(p_account_email) = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Email akun tidak boleh kosong');
  END IF;

  -- Cari atau buat premium_accounts
  SELECT id INTO v_account_id
  FROM premium_accounts
  WHERE lower(trim(email)) = lower(trim(p_account_email))
  LIMIT 1;

  IF v_account_id IS NULL THEN
    INSERT INTO premium_accounts (
      email, password_encrypted, email_status, created_date, is_archived, created_by
    ) VALUES (
      lower(trim(p_account_email)), p_account_password, 'active', CURRENT_DATE, false, auth.uid()
    ) RETURNING id INTO v_account_id;
  ELSE
    UPDATE premium_accounts
    SET
      password_encrypted = COALESCE(NULLIF(trim(p_account_password), ''), password_encrypted),
      updated_at = NOW()
    WHERE id = v_account_id;
  END IF;

  -- Status slot
  v_slot_status := CASE
    WHEN p_premium_end IS NOT NULL AND p_premium_end < CURRENT_DATE THEN 'expired'
    ELSE 'active'
  END;

  -- Cari slot yang sudah ada untuk order ini
  SELECT id INTO v_slot_id
  FROM premium_account_slots
  WHERE account_id = v_account_id AND order_id = p_order_id
  LIMIT 1;

  IF v_slot_id IS NOT NULL THEN
    UPDATE premium_account_slots SET
      user_name     = COALESCE(NULLIF(trim(p_customer_name), ''), user_name),
      user_phone    = COALESCE(NULLIF(trim(p_customer_phone), ''), user_phone),
      user_email    = COALESCE(NULLIF(lower(trim(p_customer_email)), ''), user_email),
      premium_start = COALESCE(p_premium_start, premium_start),
      premium_end   = COALESCE(p_premium_end, premium_end),
      status        = v_slot_status,
      price         = COALESCE(p_price, price),
      slot_name     = COALESCE(NULLIF(trim(p_slot_name), ''), slot_name),
      notes         = COALESCE(NULLIF(trim(p_notes), ''), notes),
      order_invoice = p_order_invoice,
      updated_at    = NOW()
    WHERE id = v_slot_id;
    v_action := 'updated';
  ELSE
    INSERT INTO premium_account_slots (
      account_id, order_id, order_invoice, slot_name,
      user_name, user_phone, user_email,
      premium_start, premium_end, status, price, notes
    ) VALUES (
      v_account_id, p_order_id, p_order_invoice,
      COALESCE(NULLIF(trim(p_slot_name), ''), 'Slot dari Order #' || p_order_invoice),
      NULLIF(trim(p_customer_name), ''),
      NULLIF(trim(p_customer_phone), ''),
      NULLIF(lower(trim(p_customer_email)), ''),
      p_premium_start, p_premium_end, v_slot_status,
      COALESCE(p_price, 0), NULLIF(trim(p_notes), '')
    ) RETURNING id INTO v_slot_id;
    v_action := 'created';
  END IF;

  RETURN jsonb_build_object(
    'success', true, 'account_id', v_account_id,
    'slot_id', v_slot_id, 'action', v_action
  );
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- ─── 7. Function: auto_expire_premium_slots ─────────────────────────────────

CREATE OR REPLACE FUNCTION auto_expire_premium_slots()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE premium_account_slots
  SET status = 'expired', updated_at = NOW()
  WHERE status = 'active'
    AND premium_end IS NOT NULL
    AND premium_end < CURRENT_DATE;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- ─── 8. Cron job: auto-expire setiap hari jam 00:05 ─────────────────────────

DO $$
BEGIN
  PERFORM cron.unschedule('auto-expire-premium-slots');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'auto-expire-premium-slots',
  '5 0 * * *',
  $$SELECT auto_expire_premium_slots()$$
);

-- ─── 9. Audit log function ───────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION log_password_view(p_account_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE premium_accounts SET updated_at = NOW() WHERE id = p_account_id;
EXCEPTION WHEN OTHERS THEN NULL;
END;
$$;

COMMIT;
