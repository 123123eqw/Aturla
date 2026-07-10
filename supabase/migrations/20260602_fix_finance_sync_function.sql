-- ============================================================
-- Fix: sync_finance_from_order — robustkan syntax PL/pgSQL
-- Masalah sebelumnya:
--   1. FOR ... IN SELECT jsonb_array_elements() kadang error di Postgres 15+
--   2. RLS blocked insert karena SECURITY DEFINER belum cukup
--   3. finance_categories mungkin belum ada saat INSERT pertama
-- ============================================================

-- Pastikan tabel ada sebelum apapun
CREATE TABLE IF NOT EXISTS finance_categories (
  id          UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name        TEXT NOT NULL,
  type        TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  color       TEXT NOT NULL DEFAULT '#685AFF',
  icon        TEXT NOT NULL DEFAULT 'circle',
  is_default  BOOLEAN NOT NULL DEFAULT false,
  created_by  UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS finance_records (
  id              UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  type            TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  category_id     UUID REFERENCES finance_categories(id) ON DELETE SET NULL,
  amount          NUMERIC(12,2) NOT NULL DEFAULT 0,
  description     TEXT NOT NULL,
  notes           TEXT,
  date            DATE NOT NULL DEFAULT CURRENT_DATE,
  reference_type  TEXT,
  reference_id    TEXT,
  attachment_url  TEXT,
  tags            TEXT[] DEFAULT '{}',
  metadata        JSONB DEFAULT '{}',
  created_by      UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE finance_records ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- RLS
ALTER TABLE finance_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance_records    ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  DROP POLICY IF EXISTS "Admin full access finance_categories" ON finance_categories;
  CREATE POLICY "Admin full access finance_categories" ON finance_categories
    FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

  DROP POLICY IF EXISTS "Admin full access finance_records" ON finance_records;
  CREATE POLICY "Admin full access finance_records" ON finance_records
    FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- Index
CREATE INDEX IF NOT EXISTS idx_finance_records_date      ON finance_records(date DESC);
CREATE INDEX IF NOT EXISTS idx_finance_records_reference ON finance_records(reference_type, reference_id);

-- Default categories (safe upsert)
INSERT INTO finance_categories (name, type, color, icon, is_default) VALUES
  ('Penjualan Produk', 'income',  '#10B981', 'package',       true),
  ('Nokos',            'income',  '#8B5CF6', 'phone',         true),
  ('Top Up Wallet',    'income',  '#F59E0B', 'wallet',        true),
  ('Subscription',     'income',  '#3B82F6', 'star',          true),
  ('Komisi Affiliate', 'income',  '#EC4899', 'users',         true),
  ('Lainnya (Masuk)',  'income',  '#6B7280', 'circle',        true),
  ('Modal / HPP',      'expense', '#EF4444', 'trending-down', true),
  ('Komisi Dibayar',   'expense', '#F97316', 'users',         true),
  ('Refund',           'expense', '#06B6D4', 'rotate-ccw',    true),
  ('Operasional',      'expense', '#84CC16', 'settings',      true),
  ('Lainnya (Keluar)', 'expense', '#6B7280', 'circle',        true)
ON CONFLICT DO NOTHING;

-- ─── RPC: sync_finance_from_order (fixed) ────────────────────────────────────
CREATE OR REPLACE FUNCTION sync_finance_from_order(p_order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order        RECORD;
  v_items        JSONB;
  v_item         JSONB;
  v_n_items      INTEGER;
  v_i            INTEGER;
  v_ref_id       TEXT;
  v_product_name TEXT;
  v_variant_name TEXT;
  v_qty          INTEGER;
  v_price        NUMERIC;
  v_cost_price   NUMERIC;
  v_profit       NUMERIC;
  v_revenue      NUMERIC;
  v_cat_id       UUID;
  v_count_new    INTEGER := 0;
  v_count_skip   INTEGER := 0;
BEGIN
  -- Ambil order
  SELECT id, invoice_code, customer_name, customer_email,
         final_amount, total_amount, items, paid_at, created_at,
         payment_method, status
  INTO v_order
  FROM orders
  WHERE id = p_order_id
    AND status IN ('paid', 'completed');

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order tidak ditemukan atau belum paid');
  END IF;

  v_items := v_order.items;

  -- Validasi items
  IF v_items IS NULL OR jsonb_typeof(v_items) <> 'array' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order items bukan array JSON');
  END IF;

  v_n_items := jsonb_array_length(v_items);

  IF v_n_items = 0 THEN
    RETURN jsonb_build_object('success', true, 'new', 0, 'skipped', 0, 'invoice', v_order.invoice_code);
  END IF;

  -- Ambil category id
  SELECT id INTO v_cat_id
  FROM finance_categories
  WHERE name = 'Penjualan Produk' AND type = 'income'
  LIMIT 1;

  -- Loop pakai index (lebih aman dari FOR ... IN jsonb_array_elements)
  FOR v_i IN 0 .. (v_n_items - 1) LOOP
    v_item := v_items -> v_i;

    v_product_name := COALESCE(v_item ->> 'product_name', v_item ->> 'name', 'Produk');
    v_variant_name := COALESCE(v_item ->> 'variant_name', v_item ->> 'duration', '');
    v_qty          := COALESCE((v_item ->> 'quantity')::INTEGER, 1);
    v_price        := COALESCE((v_item ->> 'price')::NUMERIC, 0);
    v_revenue      := v_price * v_qty;

    -- Reference ID unik: order_id:index
    v_ref_id := p_order_id::TEXT || ':' || v_i::TEXT;

    -- Idempotent — skip jika sudah ada
    IF EXISTS (
      SELECT 1 FROM finance_records
      WHERE reference_type = 'order' AND reference_id = v_ref_id
    ) THEN
      v_count_skip := v_count_skip + 1;
      CONTINUE;
    END IF;

    -- Cari cost_price dari product_variants
    SELECT COALESCE(pv.cost_price, 0) INTO v_cost_price
    FROM product_variants pv
    WHERE lower(trim(pv.name)) = lower(trim(v_variant_name))
       OR lower(trim(pv.name)) = lower(trim(v_product_name))
    ORDER BY
      CASE WHEN lower(trim(pv.name)) = lower(trim(v_variant_name)) THEN 0 ELSE 1 END
    LIMIT 1;

    v_cost_price := COALESCE(v_cost_price, 0);
    v_profit     := v_revenue - (v_cost_price * v_qty);

    -- Insert record
    INSERT INTO finance_records (
      type, category_id, amount, description, notes, date,
      reference_type, reference_id, tags, metadata
    ) VALUES (
      'income',
      v_cat_id,
      v_revenue,
      v_product_name
        || CASE WHEN v_variant_name <> '' THEN ' ' || v_variant_name ELSE '' END
        || CASE WHEN v_qty > 1 THEN ' × ' || v_qty::TEXT ELSE '' END
        || ' — ' || v_order.invoice_code,
      'Customer: ' || v_order.customer_name
        || CASE WHEN v_order.payment_method IS NOT NULL
               THEN ' | Bayar: ' || upper(v_order.payment_method)
               ELSE '' END,
      COALESCE(v_order.paid_at::DATE, v_order.created_at::DATE),
      'order',
      v_ref_id,
      ARRAY[
        lower(regexp_replace(v_product_name, '\s+', '-', 'g')),
        COALESCE(v_order.payment_method, 'unknown')
      ],
      jsonb_build_object(
        'product_name',   v_product_name,
        'variant_name',   v_variant_name,
        'qty',            v_qty,
        'unit_price',     v_price,
        'cost_price',     v_cost_price,
        'cost_total',     v_cost_price * v_qty,
        'profit',         v_profit,
        'invoice_code',   v_order.invoice_code,
        'order_id',       p_order_id,
        'customer_name',  v_order.customer_name,
        'customer_email', v_order.customer_email,
        'payment_method', v_order.payment_method
      )
    );

    v_count_new := v_count_new + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'new',     v_count_new,
    'skipped', v_count_skip,
    'invoice', v_order.invoice_code
  );

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION sync_finance_from_order(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION sync_finance_from_order(UUID) TO service_role;

-- ─── RPC: sync_all_finance_from_orders ───────────────────────────────────────
-- Sinkron semua order paid/completed dalam rentang tanggal
-- p_start_date: tanggal mulai (DATE), default 30 hari lalu
-- p_end_date:   tanggal akhir (DATE), default hari ini

-- Drop versi lama dengan parameter berbeda
DROP FUNCTION IF EXISTS sync_all_finance_from_orders(INTEGER);

CREATE OR REPLACE FUNCTION sync_all_finance_from_orders(
  p_start_date DATE DEFAULT (CURRENT_DATE - INTERVAL '30 days')::DATE,
  p_end_date   DATE DEFAULT CURRENT_DATE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id      UUID;
  v_invoice       TEXT;
  v_total_new     INTEGER := 0;
  v_total_skip    INTEGER := 0;
  v_total_err     INTEGER := 0;
  v_result        JSONB;
  v_error_samples JSONB  := '[]'::JSONB;
BEGIN
  -- Cek admin
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  FOR v_order_id, v_invoice IN
    SELECT id, invoice_code FROM orders
    WHERE status IN ('paid', 'completed')
      AND created_at::DATE BETWEEN p_start_date AND p_end_date
    ORDER BY created_at DESC
  LOOP
    v_result := sync_finance_from_order(v_order_id);
    IF (v_result ->> 'success')::BOOLEAN THEN
      v_total_new  := v_total_new  + COALESCE((v_result ->> 'new')::INTEGER, 0);
      v_total_skip := v_total_skip + COALESCE((v_result ->> 'skipped')::INTEGER, 0);
    ELSE
      v_total_err := v_total_err + 1;
      -- Simpan sample error (maksimal 5 pertama)
      IF jsonb_array_length(v_error_samples) < 5 THEN
        v_error_samples := v_error_samples || jsonb_build_array(
          jsonb_build_object(
            'invoice', v_invoice,
            'error',   COALESCE(v_result ->> 'error', 'unknown')
          )
        );
      END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'success',       true,
    'new',           v_total_new,
    'skipped',       v_total_skip,
    'errors',        v_total_err,
    'error_samples', v_error_samples
  );
END;
$$;

GRANT EXECUTE ON FUNCTION sync_all_finance_from_orders(DATE, DATE) TO authenticated;

-- ─── Fix trigger (pastikan tidak error) ──────────────────────────────────────
CREATE OR REPLACE FUNCTION trigger_sync_finance_on_order_paid()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IN ('paid', 'completed')
     AND (OLD.status IS NULL OR OLD.status NOT IN ('paid', 'completed'))
  THEN
    PERFORM sync_finance_from_order(NEW.id);
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Jangan gagalkan UPDATE order karena finance sync error
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_finance_on_order_paid ON orders;
CREATE TRIGGER trg_sync_finance_on_order_paid
  AFTER UPDATE OF status ON orders
  FOR EACH ROW
  EXECUTE FUNCTION trigger_sync_finance_on_order_paid();

-- ─── RPC: get_finance_summary ─────────────────────────────────────────────────
DROP FUNCTION IF EXISTS get_finance_summary(DATE, DATE);

CREATE OR REPLACE FUNCTION get_finance_summary(
  p_start_date DATE,
  p_end_date   DATE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_total_income  NUMERIC := 0;
  v_total_expense NUMERIC := 0;
  v_by_category   JSONB;
BEGIN
  SELECT
    COALESCE(SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0)
  INTO v_total_income, v_total_expense
  FROM finance_records
  WHERE date BETWEEN p_start_date AND p_end_date;

  SELECT jsonb_agg(row_to_json(t))
  INTO v_by_category
  FROM (
    SELECT
      COALESCE(fc.id::TEXT, 'uncategorized') AS category_id,
      COALESCE(fc.name, 'Tanpa Kategori')    AS category_name,
      fr.type,
      COALESCE(fc.color, '#6B7280')          AS color,
      SUM(fr.amount)                         AS total,
      COUNT(*)::INTEGER                      AS count
    FROM finance_records fr
    LEFT JOIN finance_categories fc ON fc.id = fr.category_id
    WHERE fr.date BETWEEN p_start_date AND p_end_date
    GROUP BY fc.id, fc.name, fr.type, fc.color
    ORDER BY fr.type, SUM(fr.amount) DESC
  ) t;

  RETURN jsonb_build_object(
    'success',       true,
    'total_income',  v_total_income,
    'total_expense', v_total_expense,
    'net_profit',    v_total_income - v_total_expense,
    'by_category',   COALESCE(v_by_category, '[]'::JSONB)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION get_finance_summary(DATE, DATE) TO authenticated;

-- ─── RPC: get_finance_profit_detail ──────────────────────────────────────────
DROP FUNCTION IF EXISTS get_finance_profit_detail(DATE, DATE);

CREATE OR REPLACE FUNCTION get_finance_profit_detail(
  p_start_date DATE,
  p_end_date   DATE
)
RETURNS TABLE (
  product_name TEXT,
  qty_sold     BIGINT,
  revenue      NUMERIC,
  cost_total   NUMERIC,
  profit       NUMERIC,
  margin_pct   NUMERIC
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT
    (metadata ->> 'product_name')::TEXT                        AS product_name,
    SUM((metadata ->> 'qty')::BIGINT)                          AS qty_sold,
    SUM(amount)                                                AS revenue,
    SUM((metadata ->> 'cost_total')::NUMERIC)                  AS cost_total,
    SUM((metadata ->> 'profit')::NUMERIC)                      AS profit,
    CASE
      WHEN SUM(amount) > 0
      THEN ROUND(SUM((metadata ->> 'profit')::NUMERIC) / SUM(amount) * 100, 1)
      ELSE 0
    END                                                        AS margin_pct
  FROM finance_records
  WHERE type = 'income'
    AND reference_type = 'order'
    AND date BETWEEN p_start_date AND p_end_date
    AND metadata ? 'product_name'
  GROUP BY metadata ->> 'product_name'
  ORDER BY SUM((metadata ->> 'profit')::NUMERIC) DESC NULLS LAST;
$$;

GRANT EXECUTE ON FUNCTION get_finance_profit_detail(DATE, DATE) TO authenticated;
