-- ============================================================
-- ZUXOPSTORE: New Features Complete Migration
-- Date: 2026-06-01
-- Features:
--   1. Crypto payment support (wallet_topups extension)
--   2. Member Invite System  ← FIRST (other tables reference it)
--   3. Finance Records (catatan keuangan)
--   4. Kanban Boards + Notes
--   5. Premium Accounts Manager
-- ============================================================

-- ============================================================
-- 1. EXTEND wallet_topups FOR CRYPTO
-- ============================================================
ALTER TABLE wallet_topups
  ADD COLUMN IF NOT EXISTS crypto_currency TEXT,
  ADD COLUMN IF NOT EXISTS crypto_network TEXT,
  ADD COLUMN IF NOT EXISTS crypto_tx_hash TEXT,
  ADD COLUMN IF NOT EXISTS crypto_wallet_address TEXT;

-- ============================================================
-- 2. MEMBER INVITE SYSTEM (must be first — other RLS policies reference it)
-- ============================================================

CREATE TABLE IF NOT EXISTS member_invites (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT,
  permissions TEXT[] NOT NULL DEFAULT ARRAY['kanban', 'notes'],
  token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  invited_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  accepted_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  accepted_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '7 days',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_member_invites_token ON member_invites(token);
CREATE INDEX IF NOT EXISTS idx_member_invites_email ON member_invites(email);
CREATE INDEX IF NOT EXISTS idx_member_invites_accepted_user ON member_invites(accepted_user_id);
CREATE INDEX IF NOT EXISTS idx_member_invites_status ON member_invites(status);

ALTER TABLE member_invites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_manage_invites" ON member_invites;
CREATE POLICY "admin_manage_invites" ON member_invites
  FOR ALL TO authenticated USING (is_admin());

DROP POLICY IF EXISTS "user_read_own_invite" ON member_invites;
CREATE POLICY "user_read_own_invite" ON member_invites
  FOR SELECT TO authenticated
  USING (
    is_admin() OR
    accepted_user_id = auth.uid() OR
    email = (SELECT email FROM profiles WHERE id = auth.uid())
  );

-- ============================================================
-- 3. HELPER FUNCTION (depends on member_invites)
-- ============================================================

CREATE OR REPLACE FUNCTION has_workspace_access(p_permission TEXT DEFAULT 'all')
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN (
    is_admin() OR
    EXISTS (
      SELECT 1 FROM member_invites mi
      WHERE mi.accepted_user_id = auth.uid()
        AND mi.status = 'accepted'
        AND (mi.permissions @> ARRAY[p_permission] OR mi.permissions @> ARRAY['all'])
    )
  );
END;
$$;

-- ============================================================
-- 4. FINANCE RECORDS (Catatan Keuangan)
-- ============================================================

CREATE TABLE IF NOT EXISTS finance_categories (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  color TEXT NOT NULL DEFAULT '#685AFF',
  icon TEXT NOT NULL DEFAULT 'circle',
  is_default BOOLEAN DEFAULT FALSE,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS finance_records (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  category_id UUID REFERENCES finance_categories(id) ON DELETE SET NULL,
  amount BIGINT NOT NULL CHECK (amount > 0),
  description TEXT NOT NULL,
  notes TEXT,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  reference_type TEXT CHECK (reference_type IN ('order', 'topup', 'withdrawal', 'manual', 'subscription', 'affiliate')),
  reference_id UUID,
  attachment_url TEXT,
  tags TEXT[] DEFAULT '{}',
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_finance_records_date ON finance_records(date DESC);
CREATE INDEX IF NOT EXISTS idx_finance_records_type ON finance_records(type);
CREATE INDEX IF NOT EXISTS idx_finance_records_category ON finance_records(category_id);
CREATE INDEX IF NOT EXISTS idx_finance_records_created_by ON finance_records(created_by);

-- Default categories (safe to re-run — no unique constraint on name, use DO block)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM finance_categories WHERE name = 'Penjualan Produk' AND is_default = TRUE) THEN
    INSERT INTO finance_categories (name, type, color, icon, is_default) VALUES
      ('Penjualan Produk',      'income',  '#10b981', 'shopping-bag',  TRUE),
      ('Top Up Wallet',         'income',  '#3b82f6', 'wallet',        TRUE),
      ('Langganan Premium',     'income',  '#8b5cf6', 'crown',         TRUE),
      ('Komisi Affiliate',      'income',  '#f59e0b', 'award',         TRUE),
      ('Pendapatan Lainnya',    'income',  '#06b6d4', 'plus-circle',   TRUE),
      ('Biaya Server/Hosting',  'expense', '#ef4444', 'server',        TRUE),
      ('Biaya Domain',          'expense', '#f97316', 'globe',         TRUE),
      ('Biaya API/Tools',       'expense', '#ec4899', 'zap',           TRUE),
      ('Pembelian Akun Premium','expense', '#6366f1', 'key',           TRUE),
      ('Biaya Marketing',       'expense', '#14b8a6', 'megaphone',     TRUE),
      ('Pengeluaran Lainnya',   'expense', '#64748b', 'minus-circle',  TRUE);
  END IF;
END;
$$;

ALTER TABLE finance_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_manage_finance_categories" ON finance_categories;
CREATE POLICY "admin_manage_finance_categories" ON finance_categories
  FOR ALL TO authenticated USING (is_admin());

DROP POLICY IF EXISTS "admin_manage_finance_records" ON finance_records;
CREATE POLICY "admin_manage_finance_records" ON finance_records
  FOR ALL TO authenticated USING (is_admin());

DROP POLICY IF EXISTS "member_manage_finance_categories" ON finance_categories;
CREATE POLICY "member_manage_finance_categories" ON finance_categories
  FOR ALL TO authenticated
  USING (has_workspace_access('finance'));

DROP POLICY IF EXISTS "member_manage_finance_records" ON finance_records;
CREATE POLICY "member_manage_finance_records" ON finance_records
  FOR ALL TO authenticated
  USING (has_workspace_access('finance'));

-- ============================================================
-- 5. KANBAN BOARDS + NOTES
-- ============================================================

CREATE TABLE IF NOT EXISTS kanban_boards (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  color TEXT NOT NULL DEFAULT '#685AFF',
  emoji TEXT DEFAULT '📋',
  is_archived BOOLEAN DEFAULT FALSE,
  position INTEGER DEFAULT 0,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kanban_columns (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  board_id UUID NOT NULL REFERENCES kanban_boards(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT DEFAULT '#64748b',
  position INTEGER NOT NULL DEFAULT 0,
  card_limit INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kanban_cards (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  board_id UUID NOT NULL REFERENCES kanban_boards(id) ON DELETE CASCADE,
  column_id UUID NOT NULL REFERENCES kanban_columns(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  priority TEXT DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  due_date DATE,
  labels TEXT[] DEFAULT '{}',
  assignee_ids UUID[] DEFAULT '{}',
  attachments JSONB DEFAULT '[]',
  checklist JSONB DEFAULT '[]',
  position INTEGER NOT NULL DEFAULT 0,
  is_archived BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kanban_card_comments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  card_id UUID NOT NULL REFERENCES kanban_cards(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notes (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT,
  color TEXT DEFAULT '#ffffff',
  is_pinned BOOLEAN DEFAULT FALSE,
  tags TEXT[] DEFAULT '{}',
  is_archived BOOLEAN DEFAULT FALSE,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kanban_cards_board    ON kanban_cards(board_id);
CREATE INDEX IF NOT EXISTS idx_kanban_cards_column   ON kanban_cards(column_id);
CREATE INDEX IF NOT EXISTS idx_kanban_cards_archived ON kanban_cards(is_archived);
CREATE INDEX IF NOT EXISTS idx_notes_pinned          ON notes(is_pinned) WHERE is_pinned = TRUE;
CREATE INDEX IF NOT EXISTS idx_notes_created_by      ON notes(created_by);

ALTER TABLE kanban_boards        ENABLE ROW LEVEL SECURITY;
ALTER TABLE kanban_columns       ENABLE ROW LEVEL SECURITY;
ALTER TABLE kanban_cards         ENABLE ROW LEVEL SECURITY;
ALTER TABLE kanban_card_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE notes                ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "workspace_access_kanban_boards"   ON kanban_boards;
CREATE POLICY "workspace_access_kanban_boards" ON kanban_boards
  FOR ALL TO authenticated USING (has_workspace_access('kanban'));

DROP POLICY IF EXISTS "workspace_access_kanban_columns"  ON kanban_columns;
CREATE POLICY "workspace_access_kanban_columns" ON kanban_columns
  FOR ALL TO authenticated USING (has_workspace_access('kanban'));

DROP POLICY IF EXISTS "workspace_access_kanban_cards"    ON kanban_cards;
CREATE POLICY "workspace_access_kanban_cards" ON kanban_cards
  FOR ALL TO authenticated USING (has_workspace_access('kanban'));

DROP POLICY IF EXISTS "workspace_access_kanban_comments" ON kanban_card_comments;
CREATE POLICY "workspace_access_kanban_comments" ON kanban_card_comments
  FOR ALL TO authenticated USING (has_workspace_access('kanban'));

DROP POLICY IF EXISTS "workspace_access_notes"           ON notes;
CREATE POLICY "workspace_access_notes" ON notes
  FOR ALL TO authenticated USING (has_workspace_access('notes'));

-- ============================================================
-- 6. PREMIUM ACCOUNTS MANAGER
-- ============================================================

CREATE TABLE IF NOT EXISTS premium_apps (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  icon_url TEXT,
  category TEXT DEFAULT 'other'
    CHECK (category IN ('streaming', 'productivity', 'ai', 'gaming', 'music', 'education', 'other')),
  color TEXT DEFAULT '#685AFF',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS premium_accounts (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  email TEXT NOT NULL,
  password_encrypted TEXT NOT NULL,
  app_id UUID NOT NULL REFERENCES premium_apps(id) ON DELETE RESTRICT,
  email_status TEXT NOT NULL DEFAULT 'active'
    CHECK (email_status IN ('active', 'inactive', 'login_with_number')),
  created_date DATE NOT NULL DEFAULT CURRENT_DATE,
  warranty_until DATE,
  warranty_notes TEXT,
  notes TEXT,
  is_archived BOOLEAN DEFAULT FALSE,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS premium_account_slots (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES premium_accounts(id) ON DELETE CASCADE,
  app_id UUID REFERENCES premium_apps(id) ON DELETE SET NULL,
  slot_name TEXT,
  user_name TEXT,
  user_phone TEXT,
  user_email TEXT,
  premium_start DATE,
  premium_end DATE,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'expired', 'available', 'suspended')),
  price BIGINT DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS premium_account_audit_log (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES premium_accounts(id) ON DELETE CASCADE,
  action TEXT NOT NULL
    CHECK (action IN ('view_password', 'create', 'update', 'delete', 'archive')),
  performed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  ip_address TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_premium_accounts_app      ON premium_accounts(app_id);
CREATE INDEX IF NOT EXISTS idx_premium_accounts_status   ON premium_accounts(email_status);
CREATE INDEX IF NOT EXISTS idx_premium_accounts_archived ON premium_accounts(is_archived);
CREATE INDEX IF NOT EXISTS idx_premium_slots_account     ON premium_account_slots(account_id);
CREATE INDEX IF NOT EXISTS idx_premium_slots_status      ON premium_account_slots(status);
CREATE INDEX IF NOT EXISTS idx_premium_slots_end         ON premium_account_slots(premium_end);
CREATE INDEX IF NOT EXISTS idx_premium_audit_account     ON premium_account_audit_log(account_id);

-- Default apps (idempotent)
INSERT INTO premium_apps (name, category, color) VALUES
  ('Netflix',               'streaming',    '#e50914'),
  ('Spotify',               'music',        '#1db954'),
  ('Disney+',               'streaming',    '#113ccf'),
  ('YouTube Premium',       'streaming',    '#ff0000'),
  ('ChatGPT Plus',          'ai',           '#10a37f'),
  ('Canva Pro',             'productivity', '#7d2ae8'),
  ('Adobe Creative Cloud',  'productivity', '#ff0000'),
  ('Microsoft 365',         'productivity', '#0078d4'),
  ('Duolingo Plus',         'education',    '#58cc02'),
  ('Grammarly Premium',     'productivity', '#15c39a'),
  ('VPN Premium',           'other',        '#685AFF'),
  ('Notion Plus',           'productivity', '#000000')
ON CONFLICT (name) DO NOTHING;

ALTER TABLE premium_apps              ENABLE ROW LEVEL SECURITY;
ALTER TABLE premium_accounts          ENABLE ROW LEVEL SECURITY;
ALTER TABLE premium_account_slots     ENABLE ROW LEVEL SECURITY;
ALTER TABLE premium_account_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "workspace_access_premium_apps"    ON premium_apps;
CREATE POLICY "workspace_access_premium_apps" ON premium_apps
  FOR ALL TO authenticated USING (has_workspace_access('accounts'));

DROP POLICY IF EXISTS "workspace_access_premium_accounts" ON premium_accounts;
CREATE POLICY "workspace_access_premium_accounts" ON premium_accounts
  FOR ALL TO authenticated USING (has_workspace_access('accounts'));

DROP POLICY IF EXISTS "workspace_access_premium_slots"   ON premium_account_slots;
CREATE POLICY "workspace_access_premium_slots" ON premium_account_slots
  FOR ALL TO authenticated USING (has_workspace_access('accounts'));

DROP POLICY IF EXISTS "workspace_access_premium_audit"   ON premium_account_audit_log;
CREATE POLICY "workspace_access_premium_audit" ON premium_account_audit_log
  FOR ALL TO authenticated USING (has_workspace_access('accounts'));

-- ============================================================
-- 7. RPC FUNCTIONS
-- ============================================================

-- Accept invite
CREATE OR REPLACE FUNCTION accept_member_invite(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_invite member_invites%ROWTYPE;
  v_user_id UUID := auth.uid();
  v_user_email TEXT;
BEGIN
  SELECT email INTO v_user_email FROM profiles WHERE id = v_user_id;

  SELECT * INTO v_invite FROM member_invites
  WHERE token = p_token
    AND status = 'pending'
    AND expires_at > NOW();

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invite tidak valid atau sudah kadaluarsa');
  END IF;

  IF lower(v_invite.email) != lower(v_user_email) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Email tidak sesuai dengan invite');
  END IF;

  UPDATE member_invites
  SET status = 'accepted',
      accepted_user_id = v_user_id,
      accepted_at = NOW()
  WHERE id = v_invite.id;

  RETURN jsonb_build_object('success', true, 'permissions', v_invite.permissions);
END;
$$;

-- Finance summary
CREATE OR REPLACE FUNCTION get_finance_summary(
  p_start_date DATE DEFAULT DATE_TRUNC('month', CURRENT_DATE)::DATE,
  p_end_date   DATE DEFAULT CURRENT_DATE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_total_income  BIGINT;
  v_total_expense BIGINT;
  v_by_category   JSONB;
BEGIN
  IF NOT has_workspace_access('finance') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Access denied');
  END IF;

  SELECT COALESCE(SUM(amount), 0) INTO v_total_income
  FROM finance_records
  WHERE type = 'income' AND date BETWEEN p_start_date AND p_end_date;

  SELECT COALESCE(SUM(amount), 0) INTO v_total_expense
  FROM finance_records
  WHERE type = 'expense' AND date BETWEEN p_start_date AND p_end_date;

  SELECT jsonb_agg(
    jsonb_build_object(
      'category_id',   fc.id,
      'category_name', fc.name,
      'type',          fc.type,
      'color',         fc.color,
      'total',         COALESCE(SUM(fr.amount), 0),
      'count',         COUNT(fr.id)
    )
  ) INTO v_by_category
  FROM finance_categories fc
  LEFT JOIN finance_records fr
    ON fr.category_id = fc.id
   AND fr.date BETWEEN p_start_date AND p_end_date
  GROUP BY fc.id, fc.name, fc.type, fc.color;

  RETURN jsonb_build_object(
    'success',       true,
    'total_income',  v_total_income,
    'total_expense', v_total_expense,
    'net_profit',    v_total_income - v_total_expense,
    'by_category',   COALESCE(v_by_category, '[]'::jsonb),
    'start_date',    p_start_date,
    'end_date',      p_end_date
  );
END;
$$;

-- Log password view
CREATE OR REPLACE FUNCTION log_password_view(p_account_id UUID, p_ip TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NOT has_workspace_access('accounts') THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  INSERT INTO premium_account_audit_log (account_id, action, performed_by, ip_address)
  VALUES (p_account_id, 'view_password', auth.uid(), p_ip);
END;
$$;

-- ============================================================
-- 8. CRON JOBS (pg_cron — safe to re-run)
-- ============================================================

-- Auto-expire premium slots daily at 01:00
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'expire-premium-slots') THEN
    PERFORM cron.unschedule('expire-premium-slots');
  END IF;
END;
$$;

SELECT cron.schedule(
  'expire-premium-slots',
  '0 1 * * *',
  $cron$
    UPDATE premium_account_slots
    SET status = 'expired', updated_at = NOW()
    WHERE status = 'active'
      AND premium_end IS NOT NULL
      AND premium_end < CURRENT_DATE;
  $cron$
);

-- Auto-expire pending invites daily at 02:00
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'expire-member-invites') THEN
    PERFORM cron.unschedule('expire-member-invites');
  END IF;
END;
$$;

SELECT cron.schedule(
  'expire-member-invites',
  '0 2 * * *',
  $cron$
    UPDATE member_invites
    SET status = 'expired'
    WHERE status = 'pending'
      AND expires_at < NOW();
  $cron$
);
