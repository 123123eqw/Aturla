-- ═══════════════════════════════════════════════════════════════════════════
-- FIX FINAL: Finance Sync — Jalankan STEP 1, 2, 3 berurutan di SQL Editor
-- Root cause: tabel finance_records LAMA punya:
--   - reference_id UUID  → harus TEXT (untuk simpan 'uuid:0', 'uuid:1')
--   - amount bigint      → harus NUMERIC (untuk desimal)
--   - tidak ada metadata → perlu tambah kolom
-- ═══════════════════════════════════════════════════════════════════════════

-- ─── STEP 1: Fix schema tabel ─────────────────────────────────────────────────
-- (Jalankan ini dulu, cek hasilnya sebelum lanjut ke STEP 2)

ALTER TABLE finance_records
  ALTER COLUMN reference_id TYPE TEXT USING reference_id::TEXT;

ALTER TABLE finance_records
  ALTER COLUMN amount TYPE NUMERIC(12,2) USING amount::NUMERIC;

ALTER TABLE finance_records
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- Verifikasi: reference_id harus "text", amount harus "numeric"
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'finance_records'
ORDER BY ordinal_position;

-- ─── STEP 2: Update RLS + Default categories ──────────────────────────────────

ALTER TABLE finance_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance_records    ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  DROP POLICY IF EXISTS "Admin full access finance_categories" ON finance_categories;
  CREATE POLICY "Admin full access finance_categories" ON finance_categories
    FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

  DROP POLICY IF EXISTS "Admin full access finance_records" ON finance_records;
  CREATE POLICY "Admin full access finance_records" ON finance_records
    FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

  DROP POLICY IF EXISTS "Service role bypass finance_categories" ON finance_categories;
  CREATE POLICY "Service role bypass finance_categories" ON finance_categories
    FOR ALL TO service_role USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "Service role bypass finance_records" ON finance_records;
  CREATE POLICY "Service role bypass finance_records" ON finance_records
    FOR ALL TO service_role USING (true) WITH CHECK (true);
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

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

CREATE INDEX IF NOT EXISTS idx_finance_records_date      ON finance_records(date DESC);
CREATE INDEX IF NOT EXISTS idx_finance_records_reference ON finance_records(reference_type, reference_id);

-- ─── STEP 3: RPC sync_finance_from_order (schema-aware) ──────────────────────
-- reference_id sekarang TEXT — semua comparison TEXT=TEXT, tidak ada UUID mismatch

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
  v_revenue      NUMERIC;
  v_profit       NUMERIC;
  v_cat_id       UUID;
  v_new          INTEGER := 0;
  v_skip         INTEGER := 0;
  v_order_id_txt TEXT;
  v_ref_count    INTEGER;
BEGIN
  v_order_id_txt := p_order_id::TEXT;

  SELECT id, invoice_code, customer_name, customer_email,
         final_amount, total_amount, items, paid_at, created_at,
         payment_method, status
  INTO v_order
  FROM orders
  WHERE id = p_order_id
    AND status IN ('paid', 'completed');

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error',
      'Order ' || v_order_id_txt || ' tidak ditemukan atau bukan paid/completed');
  END IF;

  -- Normalize items ke array
  v_items := v_order.items;
  IF v_items IS NULL OR jsonb_typeof(v_items) = 'null' THEN
    v_items := jsonb_build_array(jsonb_build_object(
      'product_name','Pesanan','quantity',1,
      'price', COALESCE(v_order.final_amount, v_order.total_amount, 0)));
  ELSIF jsonb_typeof(v_items) <> 'array' THEN
    v_items := jsonb_build_array(v_items);
  ELSIF jsonb_array_length(v_items) = 0 THEN
    v_items := jsonb_build_array(jsonb_build_object(
      'product_name','Pesanan','quantity',1,
      'price', COALESCE(v_order.final_amount, v_order.total_amount, 0)));
  END IF;
  v_n_items := jsonb_array_length(v_items);

  -- Quick idempotency check (TEXT = TEXT — tidak ada UUID involvement)
  SELECT COUNT(*)::INTEGER INTO v_ref_count
  FROM finance_records
  WHERE reference_type = 'order'
    AND (reference_id = v_order_id_txt
      OR reference_id = (v_order_id_txt || ':0'));

  IF v_ref_count > 0 THEN
    RETURN jsonb_build_object('success', true, 'new', 0, 'skipped', v_n_items,
                              'invoice', v_order.invoice_code);
  END IF;

  SELECT id INTO v_cat_id FROM finance_categories
  WHERE name = 'Penjualan Produk' AND type = 'income' LIMIT 1;

  FOR v_i IN 0 .. (v_n_items - 1) LOOP
    v_item   := v_items -> v_i;
    v_ref_id := v_order_id_txt || ':' || v_i::TEXT;

    -- Per-item idempotency (TEXT = TEXT)
    SELECT COUNT(*)::INTEGER INTO v_ref_count
    FROM finance_records
    WHERE reference_type = 'order' AND reference_id = v_ref_id;

    IF v_ref_count > 0 THEN
      v_skip := v_skip + 1;
      CONTINUE;
    END IF;

    v_product_name := COALESCE(NULLIF(trim(v_item->>'product_name'),''),
                               NULLIF(trim(v_item->>'name'),''), 'Produk');
    v_variant_name := COALESCE(NULLIF(trim(v_item->>'variant_name'),''),
                               NULLIF(trim(v_item->>'duration'),''), '');
    v_qty          := GREATEST(1, COALESCE((v_item->>'quantity')::INTEGER, 1));
    v_price        := COALESCE((v_item->>'price')::NUMERIC, 0);

    IF v_price = 0 AND v_n_items = 1 THEN
      v_price := COALESCE(v_order.final_amount, v_order.total_amount, 0)::NUMERIC / v_qty;
    END IF;
    v_revenue := v_price * v_qty;

    -- Cari cost_price dari product_variants
    v_cost_price := 0;
    IF v_variant_name <> '' THEN
      SELECT COALESCE(pv.cost_price, 0) INTO v_cost_price
      FROM product_variants pv
      WHERE lower(trim(pv.name)) = lower(trim(v_variant_name))
      LIMIT 1;
    END IF;
    IF v_cost_price = 0 AND v_product_name NOT IN ('Produk','Pesanan') THEN
      SELECT COALESCE(pv.cost_price, 0) INTO v_cost_price
      FROM product_variants pv JOIN products p ON p.id = pv.product_id
      WHERE lower(trim(p.name)) = lower(trim(v_product_name))
      ORDER BY pv.cost_price DESC LIMIT 1;
    END IF;
    v_profit := v_revenue - (v_cost_price * v_qty);

    INSERT INTO finance_records (
      type, category_id, amount, description, notes, date,
      reference_type, reference_id, tags, metadata
    ) VALUES (
      'income', v_cat_id, v_revenue,
      v_product_name
        || CASE WHEN v_variant_name <> '' THEN ' ' || v_variant_name ELSE '' END
        || CASE WHEN v_qty > 1 THEN ' x' || v_qty::TEXT ELSE '' END
        || ' - ' || v_order.invoice_code,
      'Customer: ' || COALESCE(v_order.customer_name, 'Guest')
        || CASE WHEN v_order.payment_method IS NOT NULL
               THEN ' | ' || upper(v_order.payment_method) ELSE '' END,
      COALESCE(v_order.paid_at::DATE, v_order.created_at::DATE, CURRENT_DATE),
      'order',
      v_ref_id,   -- TEXT: 'uuid:0', 'uuid:1', dst
      ARRAY[lower(regexp_replace(v_product_name,'[^a-zA-Z0-9]','-','g')),
            COALESCE(v_order.payment_method,'unknown')],
      jsonb_build_object(
        'product_name',   v_product_name,
        'variant_name',   v_variant_name,
        'qty',            v_qty,
        'unit_price',     v_price,
        'cost_price',     v_cost_price,
        'cost_total',     v_cost_price * v_qty,
        'profit',         v_profit,
        'invoice_code',   v_order.invoice_code,
        'order_id',       v_order_id_txt,
        'customer_name',  COALESCE(v_order.customer_name,'Guest'),
        'customer_email', v_order.customer_email,
        'payment_method', v_order.payment_method
      )
    );
    v_new := v_new + 1;
  END LOOP;

  RETURN jsonb_build_object('success', true, 'new', v_new, 'skipped', v_skip,
                            'invoice', v_order.invoice_code);
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM,
                            'order_id', v_order_id_txt);
END;
$$;

GRANT EXECUTE ON FUNCTION sync_finance_from_order(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION sync_finance_from_order(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION sync_finance_from_order(UUID) TO postgres;

-- ─── STEP 4: Trigger auto-sync saat order → paid/completed ───────────────────

CREATE OR REPLACE FUNCTION trigger_sync_finance_on_order_paid()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IN ('paid', 'completed')
     AND (OLD.status IS NULL OR OLD.status NOT IN ('paid', 'completed'))
  THEN
    PERFORM sync_finance_from_order(NEW.id);
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW; -- jangan pernah gagalkan UPDATE order
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_finance_on_order_paid ON orders;
CREATE TRIGGER trg_sync_finance_on_order_paid
  AFTER UPDATE OF status ON orders
  FOR EACH ROW EXECUTE FUNCTION trigger_sync_finance_on_order_paid();

CREATE OR REPLACE FUNCTION trigger_sync_finance_on_order_insert()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IN ('paid', 'completed') THEN
    PERFORM sync_finance_from_order(NEW.id);
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_finance_on_order_insert ON orders;
CREATE TRIGGER trg_sync_finance_on_order_insert
  AFTER INSERT ON orders
  FOR EACH ROW EXECUTE FUNCTION trigger_sync_finance_on_order_insert();

-- ─── STEP 5: Backfill semua histori order ─────────────────────────────────────
-- Jalankan ini setelah STEP 1-4 berhasil

DO $$
DECLARE
  v_id     UUID;
  v_inv    TEXT;
  v_result JSONB;
  v_new    INTEGER := 0;
  v_skip   INTEGER := 0;
  v_err    INTEGER := 0;
BEGIN
  FOR v_id, v_inv IN
    SELECT id, invoice_code FROM orders
    WHERE status IN ('paid','completed')
    ORDER BY created_at ASC
  LOOP
    v_result := sync_finance_from_order(v_id);
    IF (v_result->>'success')::BOOLEAN THEN
      v_new  := v_new  + COALESCE((v_result->>'new')::INTEGER, 0);
      v_skip := v_skip + COALESCE((v_result->>'skipped')::INTEGER, 0);
    ELSE
      v_err := v_err + 1;
      RAISE NOTICE 'Error %: %', v_inv, v_result->>'error';
    END IF;
  END LOOP;
  RAISE NOTICE '=== Backfill selesai: % baru, % skip, % error ===', v_new, v_skip, v_err;
END $$;

-- ─── RPC Summary & Profit (untuk tampilan dashboard) ─────────────────────────

DROP FUNCTION IF EXISTS get_finance_summary(DATE, DATE);
CREATE OR REPLACE FUNCTION get_finance_summary(p_start_date DATE, p_end_date DATE)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public AS $$
DECLARE v_income NUMERIC:=0; v_expense NUMERIC:=0; v_by_cat JSONB; BEGIN
  SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END),0),
         COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0)
  INTO v_income, v_expense FROM finance_records WHERE date BETWEEN p_start_date AND p_end_date;
  SELECT jsonb_agg(row_to_json(t)) INTO v_by_cat FROM (
    SELECT COALESCE(fc.id::TEXT,'uncategorized') AS category_id,
           COALESCE(fc.name,'Tanpa Kategori') AS category_name,
           fr.type, COALESCE(fc.color,'#6B7280') AS color,
           SUM(fr.amount) AS total, COUNT(*)::INTEGER AS count
    FROM finance_records fr LEFT JOIN finance_categories fc ON fc.id = fr.category_id
    WHERE fr.date BETWEEN p_start_date AND p_end_date
    GROUP BY fc.id, fc.name, fr.type, fc.color ORDER BY fr.type, SUM(fr.amount) DESC) t;
  RETURN jsonb_build_object('success',true,'total_income',v_income,'total_expense',v_expense,
    'net_profit',v_income-v_expense,'by_category',COALESCE(v_by_cat,'[]'::JSONB));
END; $$;
GRANT EXECUTE ON FUNCTION get_finance_summary(DATE, DATE) TO authenticated;

DROP FUNCTION IF EXISTS get_finance_profit_detail(DATE, DATE);
CREATE OR REPLACE FUNCTION get_finance_profit_detail(p_start_date DATE, p_end_date DATE)
RETURNS TABLE (product_name TEXT, qty_sold BIGINT, revenue NUMERIC, cost_total NUMERIC,
               profit NUMERIC, margin_pct NUMERIC)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
  SELECT (metadata->>'product_name')::TEXT,
    SUM((metadata->>'qty')::BIGINT), SUM(amount),
    SUM((metadata->>'cost_total')::NUMERIC), SUM((metadata->>'profit')::NUMERIC),
    CASE WHEN SUM(amount)>0
         THEN ROUND(SUM((metadata->>'profit')::NUMERIC)/SUM(amount)*100,1)
         ELSE 0 END
  FROM finance_records
  WHERE type='income' AND reference_type='order'
    AND date BETWEEN p_start_date AND p_end_date AND metadata?'product_name'
  GROUP BY metadata->>'product_name'
  ORDER BY SUM((metadata->>'profit')::NUMERIC) DESC NULLS LAST;
$$;
GRANT EXECUTE ON FUNCTION get_finance_profit_detail(DATE, DATE) TO authenticated;

SELECT
  (SELECT COUNT(*) FROM finance_records) AS total_catatan,
  (SELECT COUNT(*) FROM finance_categories) AS total_kategori,
  'Done! Trigger aktif, setiap order paid otomatis masuk ke catatan keuangan.' AS status;
