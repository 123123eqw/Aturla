-- ============================================================
-- BACKFILL: Sinkronisasi order lama ke premium_accounts
-- Date: 2026-06-01
--
-- Fitur: auto-match product_name dari order ke premium_apps
--   - Cari premium_apps berdasarkan nama (case-insensitive)
--   - Jika tidak ada → buat app baru otomatis dari product_name
--   - Set app_id di premium_accounts supaya tidak "Unknown App"
-- ============================================================

BEGIN;

-- ─── Fix schema ──────────────────────────────────────────────────────────────
ALTER TABLE premium_accounts
  ALTER COLUMN app_id DROP NOT NULL;

-- Unique index pada premium_apps.name supaya ON CONFLICT (name) bisa jalan
CREATE UNIQUE INDEX IF NOT EXISTS uq_premium_apps_name
  ON premium_apps (name);

ALTER TABLE premium_account_slots
  DROP CONSTRAINT IF EXISTS uq_premium_slot_account_order;
ALTER TABLE premium_account_slots
  ADD CONSTRAINT uq_premium_slot_account_order
  UNIQUE (account_id, order_id);

-- ─── Step 1: Flatten credentials + product_name dari order ───────────────────

WITH order_credentials AS (

  -- Format lama: account_email di root item
  SELECT
    o.id                                                        AS order_id,
    o.invoice_code,
    o.customer_name,
    CASE WHEN o.customer_email LIKE '%@customer.zuxop.com'
         THEN NULL ELSE o.customer_email END                    AS customer_email,
    o.customer_whatsapp,
    COALESCE(o.final_amount, o.total_amount)                    AS amount,
    o.created_at::DATE                                          AS order_date,
    lower(trim(item->>'account_email'))                         AS account_email,
    NULLIF(trim(item->>'account_password'), '')                 AS account_password,
    NULLIF(trim(item->>'active_until'), '')                     AS active_until,
    CASE WHEN (item->>'active_days') ~ '^\d+$'
         THEN (item->>'active_days')::INTEGER END               AS active_days,
    -- Ambil nama produk untuk matching ke premium_apps
    trim(item->>'product_name')                                 AS product_name
  FROM orders o
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE WHEN jsonb_typeof(o.items) = 'array' THEN o.items ELSE '[]'::jsonb END
  ) AS item
  WHERE o.status IN ('paid', 'completed')
    AND o.created_at >= NOW() - INTERVAL '7 days'
    AND jsonb_typeof(o.items) = 'array'
    AND item->>'account_email' IS NOT NULL
    AND trim(item->>'account_email') != ''

  UNION ALL

  -- Format baru: item.accounts[] array
  SELECT
    o.id,
    o.invoice_code,
    o.customer_name,
    CASE WHEN o.customer_email LIKE '%@customer.zuxop.com'
         THEN NULL ELSE o.customer_email END,
    o.customer_whatsapp,
    COALESCE(o.final_amount, o.total_amount),
    o.created_at::DATE,
    lower(trim(acct->>'email')),
    NULLIF(trim(acct->>'password'), ''),
    NULLIF(trim(acct->>'active_until'), ''),
    CASE WHEN (acct->>'active_days') ~ '^\d+$'
         THEN (acct->>'active_days')::INTEGER END,
    trim(item->>'product_name')
  FROM orders o
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE WHEN jsonb_typeof(o.items) = 'array' THEN o.items ELSE '[]'::jsonb END
  ) AS item
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE WHEN jsonb_typeof(item->'accounts') = 'array' THEN item->'accounts' ELSE '[]'::jsonb END
  ) AS acct
  WHERE o.status IN ('paid', 'completed')
    AND o.created_at >= NOW() - INTERVAL '7 days'
    AND jsonb_typeof(o.items) = 'array'
    AND jsonb_typeof(item->'accounts') = 'array'
    AND acct->>'email' IS NOT NULL
    AND trim(acct->>'email') != ''

),

-- ─── Step 2: Deduplicate & hitung tanggal ────────────────────────────────────
deduped AS (
  SELECT DISTINCT ON (order_id, account_email)
    order_id, invoice_code, customer_name, customer_email,
    customer_whatsapp, amount, order_date,
    account_email, account_password, product_name,
    order_date AS premium_start,
    CASE
      WHEN NULLIF(active_until, '') IS NOT NULL THEN active_until::DATE
      WHEN active_days IS NOT NULL AND active_days > 0 THEN order_date + active_days
      ELSE NULL
    END AS premium_end
  FROM order_credentials
  ORDER BY order_id, account_email
),

-- ─── Step 3: Auto-upsert premium_apps dari product_name ──────────────────────
-- Insert app baru jika nama belum ada, sekaligus ambil icon dari tabel products
upserted_apps AS (
  INSERT INTO premium_apps (name, icon_url, category, color, is_active)
  SELECT DISTINCT ON (d.product_name)
    d.product_name,
    -- Ambil logo dari products: exact match dulu, lalu partial match
    COALESCE(
      (SELECT p.logo FROM products p
       WHERE lower(trim(p.name)) = lower(trim(d.product_name))
         AND p.logo IS NOT NULL AND trim(p.logo) != ''
       LIMIT 1),
      (SELECT p.logo FROM products p
       WHERE (lower(p.name) LIKE '%' || lower(d.product_name) || '%'
           OR lower(d.product_name) LIKE '%' || lower(p.name) || '%')
         AND p.logo IS NOT NULL AND trim(p.logo) != ''
       ORDER BY length(p.name) ASC
       LIMIT 1)
    ),
    'streaming',
    '#685AFF',
    true
  FROM deduped d
  WHERE d.product_name IS NOT NULL AND trim(d.product_name) != ''
  ON CONFLICT (name)
  DO UPDATE SET
    -- Update icon_url jika sebelumnya kosong
    icon_url = CASE
      WHEN premium_apps.icon_url IS NULL OR premium_apps.icon_url = ''
      THEN EXCLUDED.icon_url
      ELSE premium_apps.icon_url
    END,
    is_active = EXCLUDED.is_active
  RETURNING id, name
),

-- Gabungkan app baru + app yang sudah ada
all_apps AS (
  SELECT id, name FROM upserted_apps
  UNION ALL
  SELECT pa.id, pa.name
  FROM premium_apps pa
  WHERE pa.name IN (SELECT product_name FROM deduped WHERE product_name IS NOT NULL)
    AND pa.name NOT IN (SELECT name FROM upserted_apps)
),
apps_final AS (
  SELECT DISTINCT ON (lower(name)) id, name FROM all_apps
),

-- ─── Step 4: Upsert premium_accounts dengan app_id ───────────────────────────
upserted_accounts AS (
  INSERT INTO premium_accounts (
    email, password_encrypted, app_id, email_status, created_date, is_archived
  )
  SELECT DISTINCT ON (d.account_email)
    d.account_email,
    COALESCE(d.account_password, '(lihat order)'),
    af.id,   -- app_id dari product_name
    'active',
    d.order_date,
    false
  FROM deduped d
  LEFT JOIN apps_final af ON lower(af.name) = lower(d.product_name)
  ORDER BY d.account_email, d.order_date ASC
  ON CONFLICT (lower(email))
  DO UPDATE SET
    -- Update password jika ada yang baru
    password_encrypted = CASE
      WHEN EXCLUDED.password_encrypted IS NOT NULL
        AND EXCLUDED.password_encrypted != '(lihat order)'
      THEN EXCLUDED.password_encrypted
      ELSE premium_accounts.password_encrypted
    END,
    -- Update app_id jika sebelumnya NULL
    app_id = CASE
      WHEN premium_accounts.app_id IS NULL AND EXCLUDED.app_id IS NOT NULL
      THEN EXCLUDED.app_id
      ELSE premium_accounts.app_id
    END,
    updated_at = NOW()
  RETURNING id, lower(email) AS email
),

-- Gabungkan akun baru + akun yang sudah ada
all_accounts AS (
  SELECT id, email FROM upserted_accounts
  UNION ALL
  SELECT pa.id, lower(pa.email)
  FROM premium_accounts pa
  WHERE lower(pa.email) IN (SELECT account_email FROM deduped)
    AND lower(pa.email) NOT IN (SELECT email FROM upserted_accounts)
),
accounts_final AS (
  SELECT DISTINCT ON (email) id, email FROM all_accounts
),

-- ─── Step 5: Join semua data ──────────────────────────────────────────────────
joined AS (
  SELECT
    d.*,
    af.id  AS account_id,
    app.id AS app_id,
    CASE
      WHEN d.premium_end IS NOT NULL AND d.premium_end < CURRENT_DATE THEN 'expired'
      ELSE 'active'
    END AS slot_status
  FROM deduped d
  JOIN accounts_final af  ON af.email = d.account_email
  LEFT JOIN apps_final app ON lower(app.name) = lower(d.product_name)
)

-- ─── Step 6: Upsert premium_account_slots ────────────────────────────────────
INSERT INTO premium_account_slots (
  account_id, order_id, order_invoice,
  slot_name, user_name, user_phone, user_email,
  premium_start, premium_end, status, price, app_id
)
SELECT
  account_id,
  order_id,
  invoice_code,
  'Slot dari Order #' || invoice_code,
  NULLIF(trim(customer_name), ''),
  NULLIF(trim(customer_whatsapp), ''),
  customer_email,
  premium_start,
  premium_end,
  slot_status,
  amount,
  app_id
FROM joined
ON CONFLICT (account_id, order_id)
DO UPDATE SET
  user_name     = COALESCE(EXCLUDED.user_name,     premium_account_slots.user_name),
  user_phone    = COALESCE(EXCLUDED.user_phone,    premium_account_slots.user_phone),
  user_email    = COALESCE(EXCLUDED.user_email,    premium_account_slots.user_email),
  premium_start = COALESCE(EXCLUDED.premium_start, premium_account_slots.premium_start),
  premium_end   = COALESCE(EXCLUDED.premium_end,   premium_account_slots.premium_end),
  status        = EXCLUDED.status,
  order_invoice = EXCLUDED.order_invoice,
  app_id        = COALESCE(EXCLUDED.app_id,        premium_account_slots.app_id),
  updated_at    = NOW()
;

COMMIT;

-- ─── Step 7: Sync icon_url dari products.logo ke premium_apps ────────────────
-- Match berdasarkan nama (case-insensitive)
UPDATE premium_apps pa
SET icon_url = p.logo
FROM products p
WHERE lower(trim(p.name)) = lower(trim(pa.name))
  AND p.logo IS NOT NULL
  AND trim(p.logo) != ''
  AND (pa.icon_url IS NULL OR pa.icon_url = '');

-- Juga coba match parsial: product_name LIKE '%app_name%' atau sebaliknya
-- Berguna untuk kasus "Capcut Premium" → produk "CapCut" atau "Capcut Pro"
UPDATE premium_apps pa
SET icon_url = p.logo
FROM products p
WHERE pa.icon_url IS NULL
  AND p.logo IS NOT NULL
  AND trim(p.logo) != ''
  AND (
    lower(p.name) LIKE '%' || lower(pa.name) || '%'
    OR lower(pa.name) LIKE '%' || lower(p.name) || '%'
  );

COMMIT;

-- ─── Ringkasan hasil ──────────────────────────────────────────────────────────
SELECT
  pa.email                                                      AS akun_email,
  COALESCE(papp.name, '(belum ada app)')                        AS app_name,
  COUNT(pas.id)                                                 AS jumlah_slot,
  COUNT(CASE WHEN pas.status = 'active'  THEN 1 END)           AS slot_aktif,
  COUNT(CASE WHEN pas.status = 'expired' THEN 1 END)           AS slot_expired
FROM premium_accounts pa
LEFT JOIN premium_apps papp ON papp.id = pa.app_id
JOIN premium_account_slots pas ON pas.account_id = pa.id
WHERE pas.order_id IN (
  SELECT id FROM orders
  WHERE status IN ('paid', 'completed')
    AND created_at >= NOW() - INTERVAL '7 days'
)
GROUP BY pa.email, papp.name
ORDER BY pa.email;
