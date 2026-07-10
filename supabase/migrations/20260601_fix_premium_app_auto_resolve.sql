-- ─── Fix: Auto-resolve premium_apps dari product_name saat order sync ────────
-- Masalah: upsert_premium_slot_from_order tidak set app_id → "Unknown App"
-- Solusi: Tambah parameter p_product_name, auto lookup/create premium_apps

-- Drop dan recreate function dengan parameter baru
DROP FUNCTION IF EXISTS upsert_premium_slot_from_order(TEXT, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, DATE, DATE, NUMERIC, TEXT, TEXT);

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
  p_notes            TEXT    DEFAULT NULL,
  p_product_name     TEXT    DEFAULT NULL  -- NEW: nama produk untuk auto-resolve app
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
  v_app_id      UUID;
  v_icon_url    TEXT;
BEGIN
  -- Auth: hanya admin
  SELECT role INTO v_caller_role FROM profiles WHERE id = auth.uid();
  IF v_caller_role IS DISTINCT FROM 'admin' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized: admin only');
  END IF;

  IF p_account_email IS NULL OR trim(p_account_email) = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Email akun tidak boleh kosong');
  END IF;

  -- ─── Auto-resolve app_id dari product_name ─────────────────────────────
  IF p_product_name IS NOT NULL AND trim(p_product_name) != '' THEN
    -- Cari premium_apps yang sudah ada (exact match case-insensitive)
    SELECT id INTO v_app_id
    FROM premium_apps
    WHERE lower(trim(name)) = lower(trim(p_product_name))
    LIMIT 1;

    -- Jika belum ada, buat baru dengan icon dari tabel products
    IF v_app_id IS NULL THEN
      -- Cari logo dari products: exact match dulu, lalu partial match
      SELECT COALESCE(
        (SELECT p.logo FROM products p
         WHERE lower(trim(p.name)) = lower(trim(p_product_name))
           AND p.logo IS NOT NULL AND trim(p.logo) != ''
         LIMIT 1),
        (SELECT p.logo FROM products p
         WHERE (lower(p.name) LIKE '%' || lower(trim(p_product_name)) || '%'
             OR lower(trim(p_product_name)) LIKE '%' || lower(p.name) || '%')
           AND p.logo IS NOT NULL AND trim(p.logo) != ''
         ORDER BY length(p.name) ASC
         LIMIT 1)
      ) INTO v_icon_url;

      -- Insert premium_apps baru
      INSERT INTO premium_apps (name, icon_url, category, color, is_active)
      VALUES (trim(p_product_name), v_icon_url, 'streaming', '#685AFF', true)
      ON CONFLICT (name) DO UPDATE SET
        icon_url = CASE
          WHEN premium_apps.icon_url IS NULL OR trim(premium_apps.icon_url) = ''
          THEN EXCLUDED.icon_url
          ELSE premium_apps.icon_url
        END
      RETURNING id INTO v_app_id;
    END IF;
  END IF;

  -- Cari atau buat premium_accounts
  SELECT id INTO v_account_id
  FROM premium_accounts
  WHERE lower(trim(email)) = lower(trim(p_account_email))
  LIMIT 1;

  IF v_account_id IS NULL THEN
    INSERT INTO premium_accounts (
      email, password_encrypted, app_id, email_status, created_date, is_archived, created_by
    ) VALUES (
      lower(trim(p_account_email)), p_account_password, v_app_id, 'active', CURRENT_DATE, false, auth.uid()
    ) RETURNING id INTO v_account_id;
  ELSE
    UPDATE premium_accounts
    SET
      password_encrypted = COALESCE(NULLIF(trim(p_account_password), ''), password_encrypted),
      -- Update app_id jika sebelumnya NULL dan sekarang ada
      app_id = COALESCE(app_id, v_app_id),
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
    'slot_id', v_slot_id, 'action', v_action,
    'app_id', v_app_id
  );
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- ─── Backfill: Fix existing premium_accounts yang app_id NULL ────────────────
-- Coba resolve dari orders yang sudah ada

DO $$
DECLARE
  v_rec RECORD;
  v_app_id UUID;
  v_icon_url TEXT;
  v_product_name TEXT;
BEGIN
  -- Cari premium_accounts tanpa app_id yang punya slot dengan order_id
  FOR v_rec IN
    SELECT DISTINCT pa.id AS account_id, pa.email,
      (SELECT o.items FROM orders o
       JOIN premium_account_slots pas ON pas.order_id = o.id
       WHERE pas.account_id = pa.id
       LIMIT 1) AS order_items
    FROM premium_accounts pa
    WHERE pa.app_id IS NULL
  LOOP
    -- Extract product_name dari order items (JSONB array)
    IF v_rec.order_items IS NOT NULL THEN
      v_product_name := v_rec.order_items->0->>'product_name';
      
      IF v_product_name IS NOT NULL AND trim(v_product_name) != '' THEN
        -- Cari atau buat premium_apps
        SELECT id INTO v_app_id
        FROM premium_apps
        WHERE lower(trim(name)) = lower(trim(v_product_name))
        LIMIT 1;

        IF v_app_id IS NULL THEN
          -- Cari logo dari products
          SELECT COALESCE(
            (SELECT p.logo FROM products p
             WHERE lower(trim(p.name)) = lower(trim(v_product_name))
               AND p.logo IS NOT NULL AND trim(p.logo) != ''
             LIMIT 1),
            (SELECT p.logo FROM products p
             WHERE (lower(p.name) LIKE '%' || lower(trim(v_product_name)) || '%'
                 OR lower(trim(v_product_name)) LIKE '%' || lower(p.name) || '%')
               AND p.logo IS NOT NULL AND trim(p.logo) != ''
             ORDER BY length(p.name) ASC
             LIMIT 1)
          ) INTO v_icon_url;

          INSERT INTO premium_apps (name, icon_url, category, color, is_active)
          VALUES (trim(v_product_name), v_icon_url, 'streaming', '#685AFF', true)
          ON CONFLICT (name) DO NOTHING;

          SELECT id INTO v_app_id
          FROM premium_apps
          WHERE lower(trim(name)) = lower(trim(v_product_name))
          LIMIT 1;
        END IF;

        -- Update premium_accounts
        IF v_app_id IS NOT NULL THEN
          UPDATE premium_accounts SET app_id = v_app_id, updated_at = NOW()
          WHERE id = v_rec.account_id;
        END IF;
      END IF;
    END IF;
  END LOOP;
END $$;
