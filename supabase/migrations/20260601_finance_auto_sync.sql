-- ============================================================
-- Finance Auto-Sync dari Orders
-- Date: 2026-06-01
--
-- 1. Buat tabel finance_categories + finance_records (jika belum ada)
-- 2. Tambah kolom metadata JSONB ke finance_records
--    → menyimpan: cost_price, profit, qty, invoice_code, product_name
-- 3. RPC: sync_finance_from_order(p_order_id)
--    → Dipanggil otomatis saat order paid/completed
--    → Loop setiap item di orders.items
--    → Cari cost_price dari product_variants
--    → Insert/update finance_records per item
--    → Idempotent: skip jika sudah ada (reference_id = order_id + item index)
-- 4. RPC: get_finance_summary(p_start_date, p_end_date)
--    → Dipakai AdminFinance tab Ringkasan
-- 5. Trigger: auto-sync saat order status berubah ke paid/completed
-- ============================================================

BEGIN;

-- ─── 1. Tabel finance_categories ────────────────────────────────────────────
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

ALTER TABLE finance_categories ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admin full access finance_categories" ON finance_categories;
CREATE POLICY "Admin full access finance_categories" ON finance_categories
  FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

-- ─── 2. Tabel finance_records ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance_records (
  id              UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  type            TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  category_id     UUID REFERENCES finance_categories(id) ON DELETE SET NULL,
  amount          NUMERIC(12,2) NOT NULL DEFAULT 0,  -- harga jual (revenue)
  description     TEXT NOT NULL,
  notes           TEXT,
  date            DATE NOT NULL DEFAULT CURRENT_DATE,
  reference_type  TEXT,   -- 'order', 'nokos', 'topup', 'manual'
  reference_id    TEXT,   -- order_id atau invoice_code
  attachment_url  TEXT,
  tags            TEXT[] DEFAULT '{}',
  -- Kolom tambahan untuk auto-sync dari order
  metadata        JSONB DEFAULT '{}',
  -- metadata berisi: { cost_price, profit, qty, product_name, invoice_code,
  --                    variant_name, payment_method, customer_name }
  created_by      UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Tambah kolom metadata jika tabel sudah ada tapi belum punya kolom ini
ALTER TABLE finance_records ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

ALTER TABLE finance_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admin full access finance_records" ON finance_records;
CREATE POLICY "Admin full access finance_records" ON finance_records
  FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

-- Index untuk lookup cepat
CREATE INDEX IF NOT EXISTS idx_finance_records_date         ON finance_records(date DESC);
CREATE INDEX IF NOT EXISTS idx_finance_records_type         ON finance_records(type);
CREATE INDEX IF NOT EXISTS idx_finance_records_reference    ON finance_records(reference_type, reference_id);
CREATE INDEX IF NOT EXISTS idx_finance_records_category     ON finance_records(category_id);

-- ─── 3. Default categories ───────────────────────────────────────────────────
INSERT INTO finance_categories (name, type, color, icon, is_default) VALUES
  ('Penjualan Produk',    'income',  '#10B981', 'package',    true),
  ('Nokos',               'income',  '#8B5CF6', 'phone',      true),
  ('Top Up Wallet',       'income',  '#F59E0B', 'wallet',     true),
  ('Subscription',        'income',  '#3B82F6', 'star',       true),
  ('Komisi Affiliate',    'income',  '#EC4899', 'users',      true),
  ('Lainnya (Masuk)',     'income',  '#6B7280', 'circle',     true),
  ('Modal / HPP',         'expense', '#EF4444', 'trending-down', true),
  ('Komisi Dibayar',      'expense', '#F97316', 'users',      true),
  ('Refund',              'expense', '#06B6D4', 'rotate-ccw', true),
  ('Operasional',         'expense', '#84CC16', 'settings',   true),
  ('Lainnya (Keluar)',    'expense', '#6B7280', 'circle',     true)
ON CONFLICT DO NOTHING;

-- ─── 4. RPC: sync_finance_from_order ────────────────────────────────────────
-- Dipanggil saat order paid/completed
-- Membuat 1 finance_record per item di order
-- Idempotent: reference_id = '{order_id}:{item_index}'

CREATE OR REPLACE FUNCTION sync_finance_from_order(p_order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order         RECORD;
  v_item          JSONB;
  v_item_idx      INTEGER := 0;
  v_ref_id        TEXT;
  v_product_name  TEXT;
  v_variant_name  TEXT;
  v_qty           INTEGER;
  v_price         NUMERIC;
  v_cost_price    NUMERIC;
  v_profit        NUMERIC;
  v_revenue       NUMERIC;
  v_cat_id        UUID;
  v_count_new     INTEGER := 0;
  v_count_skip    INTEGER := 0;
BEGIN
  -- Ambil data order
  SELECT
    id, invoice_code, customer_name, customer_email,
    final_amount, total_amount, items, paid_at, created_at,
    payment_method, status
  INTO v_order
  FROM orders
  WHERE id = p_order_id
    AND status IN ('paid', 'completed');

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order tidak ditemukan atau belum paid');
  END IF;

  -- Validasi items adalah array
  IF v_order.items IS NULL OR jsonb_typeof(v_order.items) != 'array' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order items tidak valid');
  END IF;

  -- Ambil category_id untuk "Penjualan Produk"
  SELECT id INTO v_cat_id
  FROM finance_categories
  WHERE name = 'Penjualan Produk' AND type = 'income'
  LIMIT 1;

  -- Loop setiap item
  FOR v_item IN SELECT jsonb_array_elements(v_order.items)
  LOOP
    v_product_name := COALESCE(v_item->>'product_name', v_item->>'name', 'Produk');
    v_variant_name := COALESCE(v_item->>'variant_name', v_item->>'duration', '');
    v_qty          := COALESCE((v_item->>'quantity')::INTEGER, 1);
    v_price        := COALESCE((v_item->>'price')::NUMERIC, 0);
    v_revenue      := v_price * v_qty;

    -- Reference ID unik per item: order_id:item_index
    v_ref_id := p_order_id::TEXT || ':' || v_item_idx::TEXT;

    -- Skip jika sudah ada (idempotent)
    IF EXISTS (
      SELECT 1 FROM finance_records
      WHERE reference_type = 'order' AND reference_id = v_ref_id
    ) THEN
      v_count_skip := v_count_skip + 1;
      v_item_idx   := v_item_idx + 1;
      CONTINUE;
    END IF;

    -- Cari cost_price dari product_variants berdasarkan variant_name
    SELECT COALESCE(pv.cost_price, 0) INTO v_cost_price
    FROM product_variants pv
    WHERE lower(trim(pv.name)) = lower(trim(v_variant_name))
       OR lower(trim(pv.name)) = lower(trim(v_product_name))
    ORDER BY
      CASE WHEN lower(trim(pv.name)) = lower(trim(v_variant_name)) THEN 0 ELSE 1 END
    LIMIT 1;

    v_cost_price := COALESCE(v_cost_price, 0);
    v_profit     := v_revenue - (v_cost_price * v_qty);

    -- Insert finance record
    INSERT INTO finance_records (
      type, category_id, amount, description, notes, date,
      reference_type, reference_id, tags, metadata
    ) VALUES (
      'income',
      v_cat_id,
      v_revenue,
      -- Deskripsi: "Netflix 1bln × 2 — INV-20260601-001"
      v_product_name
        || CASE WHEN v_variant_name != '' THEN ' ' || v_variant_name ELSE '' END
        || CASE WHEN v_qty > 1 THEN ' × ' || v_qty ELSE '' END
        || ' — ' || v_order.invoice_code,
      -- Notes: info customer
      'Customer: ' || v_order.customer_name
        || CASE WHEN v_order.payment_method IS NOT NULL
                THEN ' | Bayar: ' || upper(v_order.payment_method)
                ELSE '' END,
      -- Tanggal: pakai paid_at jika ada, fallback ke created_at
      COALESCE(v_order.paid_at::DATE, v_order.created_at::DATE),
      'order',
      v_ref_id,
      -- Tags: nama produk + payment method
      ARRAY[
        lower(regexp_replace(v_product_name, '\s+', '-', 'g')),
        COALESCE(v_order.payment_method, 'unknown')
      ],
      -- Metadata lengkap untuk tampilan di UI
      jsonb_build_object(
        'product_name',    v_product_name,
        'variant_name',    v_variant_name,
        'qty',             v_qty,
        'unit_price',      v_price,
        'cost_price',      v_cost_price,
        'cost_total',      v_cost_price * v_qty,
        'profit',          v_profit,
        'invoice_code',    v_order.invoice_code,
        'order_id',        p_order_id,
        'customer_name',   v_order.customer_name,
        'customer_email',  v_order.customer_email,
        'payment_method',  v_order.payment_method
      )
    );

    v_count_new  := v_count_new + 1;
    v_item_idx   := v_item_idx + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'success',    true,
    'new',        v_count_new,
    'skipped',    v_count_skip,
    'invoice',    v_order.invoice_code
  );

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION sync_finance_from_order(UUID) TO authenticated;

-- ─── 5. RPC: get_finance_summary ────────────────────────────────────────────
-- Dipakai AdminFinance tab Ringkasan
-- Menghitung total income/expense + breakdown per kategori

DROP FUNCTION IF EXISTS get_finance_summary CASCADE;

CREATE OR REPLACE FUNCTION get_finance_summary(
  p_start_date DATE,
  p_end_date   DATE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total_income  NUMERIC := 0;
  v_total_expense NUMERIC := 0;
  v_total_profit  NUMERIC := 0;
  v_by_category   JSONB;
BEGIN
  -- Total income & expense
  SELECT
    COALESCE(SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0)
  INTO v_total_income, v_total_expense
  FROM finance_records
  WHERE date BETWEEN p_start_date AND p_end_date;

  v_total_profit := v_total_income - v_total_expense;

  -- Breakdown per kategori
  SELECT jsonb_agg(row_to_json(t))
  INTO v_by_category
  FROM (
    SELECT
      COALESCE(fc.id::TEXT, 'uncategorized')  AS category_id,
      COALESCE(fc.name, 'Tanpa Kategori')     AS category_name,
      fr.type,
      COALESCE(fc.color, '#6B7280')           AS color,
      SUM(fr.amount)                          AS total,
      COUNT(*)::INTEGER                       AS count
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
    'net_profit',    v_total_profit,
    'by_category',   COALESCE(v_by_category, '[]'::JSONB)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION get_finance_summary(DATE, DATE) TO authenticated;

-- ─── 6. RPC: get_finance_profit_detail ──────────────────────────────────────
-- Dipakai tab baru "Per Produk" di AdminFinance
-- Return: per produk → qty terjual, revenue, modal, profit, margin %

CREATE OR REPLACE FUNCTION get_finance_profit_detail(
  p_start_date DATE,
  p_end_date   DATE
)
RETURNS TABLE (
  product_name  TEXT,
  qty_sold      BIGINT,
  revenue       NUMERIC,
  cost_total    NUMERIC,
  profit        NUMERIC,
  margin_pct    NUMERIC
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT
    (metadata->>'product_name')::TEXT                         AS product_name,
    SUM((metadata->>'qty')::BIGINT)                           AS qty_sold,
    SUM(amount)                                               AS revenue,
    SUM((metadata->>'cost_total')::NUMERIC)                   AS cost_total,
    SUM((metadata->>'profit')::NUMERIC)                       AS profit,
    CASE
      WHEN SUM(amount) > 0
      THEN ROUND(SUM((metadata->>'profit')::NUMERIC) / SUM(amount) * 100, 1)
      ELSE 0
    END                                                       AS margin_pct
  FROM finance_records
  WHERE type = 'income'
    AND reference_type = 'order'
    AND date BETWEEN p_start_date AND p_end_date
    AND metadata ? 'product_name'
  GROUP BY metadata->>'product_name'
  ORDER BY SUM((metadata->>'profit')::NUMERIC) DESC;
$$;

GRANT EXECUTE ON FUNCTION get_finance_profit_detail(DATE, DATE) TO authenticated;

-- ─── 7. Trigger: auto-sync saat order status → paid/completed ───────────────
-- Trigger ini berjalan di DB level — tidak perlu frontend memanggil RPC

CREATE OR REPLACE FUNCTION trigger_sync_finance_on_order_paid()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Hanya sync jika status berubah ke paid atau completed
  -- dan sebelumnya bukan paid/completed (hindari double sync)
  IF NEW.status IN ('paid', 'completed')
     AND (OLD.status IS NULL OR OLD.status NOT IN ('paid', 'completed'))
  THEN
    -- Jalankan sync secara async-ish (tidak block transaksi utama)
    PERFORM sync_finance_from_order(NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_finance_on_order_paid ON orders;
CREATE TRIGGER trg_sync_finance_on_order_paid
  AFTER UPDATE OF status ON orders
  FOR EACH ROW
  EXECUTE FUNCTION trigger_sync_finance_on_order_paid();

-- Juga trigger saat INSERT langsung dengan status paid (edge case)
CREATE OR REPLACE FUNCTION trigger_sync_finance_on_order_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IN ('paid', 'completed') THEN
    PERFORM sync_finance_from_order(NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_finance_on_order_insert ON orders;
CREATE TRIGGER trg_sync_finance_on_order_insert
  AFTER INSERT ON orders
  FOR EACH ROW
  EXECUTE FUNCTION trigger_sync_finance_on_order_insert();

COMMIT;
