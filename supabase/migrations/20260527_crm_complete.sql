-- ============================================
-- CRM COMPLETE OVERHAUL
-- Auto-segmentation, RFM scoring, health score, automation
-- ============================================

-- 1. Add missing CRM columns to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS rfm_recency_score INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rfm_frequency_score INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rfm_monetary_score INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rfm_total_score INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS health_score INTEGER DEFAULT 50,
  ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS total_tickets INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS open_tickets INTEGER DEFAULT 0;

-- 2. CRM Automation Rules table
CREATE TABLE IF NOT EXISTS public.crm_automation_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('segment_change', 'health_drop', 'inactivity', 'order_completed', 'new_customer', 'vip_threshold')),
  conditions JSONB DEFAULT '{}',
  action_type TEXT NOT NULL CHECK (action_type IN ('change_segment', 'add_tag', 'send_notification', 'create_task', 'send_whatsapp')),
  action_config JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT true,
  last_run_at TIMESTAMPTZ,
  run_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. CRM Tasks table (follow-ups, reminders)
CREATE TABLE IF NOT EXISTS public.crm_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  type TEXT NOT NULL DEFAULT 'follow_up' CHECK (type IN ('follow_up', 'call', 'email', 'whatsapp', 'review', 'other')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  due_date TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_crm_tasks_user ON public.crm_tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_crm_tasks_status ON public.crm_tasks(status);
CREATE INDEX IF NOT EXISTS idx_crm_tasks_due ON public.crm_tasks(due_date) WHERE status = 'pending';

-- 4. CRM Saved Segments (custom filters)
CREATE TABLE IF NOT EXISTS public.crm_saved_segments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  filters JSONB NOT NULL DEFAULT '{}',
  customer_count INTEGER DEFAULT 0,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. CRM Email/WhatsApp Templates
CREATE TABLE IF NOT EXISTS public.crm_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('email', 'whatsapp', 'notification')),
  subject TEXT,
  body TEXT NOT NULL,
  variables TEXT[] DEFAULT '{}',
  category TEXT DEFAULT 'general' CHECK (category IN ('general', 'welcome', 're_engagement', 'promo', 'vip', 'follow_up', 'thank_you')),
  is_active BOOLEAN DEFAULT true,
  usage_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. CRM Campaign table (bulk messaging)
CREATE TABLE IF NOT EXISTS public.crm_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('email', 'whatsapp', 'notification')),
  template_id UUID REFERENCES public.crm_templates(id) ON DELETE SET NULL,
  segment_filter JSONB DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'sending', 'completed', 'cancelled')),
  scheduled_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  total_recipients INTEGER DEFAULT 0,
  sent_count INTEGER DEFAULT 0,
  opened_count INTEGER DEFAULT 0,
  clicked_count INTEGER DEFAULT 0,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. RPC: Get CRM Stats with real calculations
CREATE OR REPLACE FUNCTION public.get_crm_stats()
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    'total_customers', (SELECT COUNT(*) FROM profiles WHERE role = 'user'),
    'vip_count', (SELECT COUNT(*) FROM profiles WHERE crm_segment = 'vip'),
    'at_risk_count', (SELECT COUNT(*) FROM profiles WHERE crm_segment = 'at_risk'),
    'churned_count', (SELECT COUNT(*) FROM profiles WHERE crm_segment = 'churned'),
    'new_this_month', (SELECT COUNT(*) FROM profiles WHERE role = 'user' AND created_at >= NOW() - INTERVAL '30 days'),
    'avg_lifetime_value', (SELECT COALESCE(AVG(lifetime_value), 0) FROM profiles WHERE role = 'user' AND lifetime_value > 0),
    'total_revenue', (SELECT COALESCE(SUM(lifetime_value), 0) FROM profiles WHERE role = 'user'),
    'avg_orders_per_customer', (SELECT COALESCE(AVG(total_orders), 0) FROM profiles WHERE role = 'user' AND total_orders > 0),
    'active_last_7_days', (SELECT COUNT(*) FROM profiles WHERE role = 'user' AND last_active_at >= NOW() - INTERVAL '7 days'),
    'active_last_30_days', (SELECT COUNT(*) FROM profiles WHERE role = 'user' AND last_active_at >= NOW() - INTERVAL '30 days'),
    'total_wallet_balance', (SELECT COALESCE(SUM(balance), 0) FROM wallets),
    'total_affiliators', (SELECT COUNT(DISTINCT affiliate_user_id) FROM vouchers WHERE affiliate_user_id IS NOT NULL),
    'total_spending', (
      SELECT COALESCE(SUM(ABS(amount)), 0) FROM wallet_transactions WHERE type IN ('purchase', 'debit')
    )
  ) INTO result;
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8. RPC: Auto-segment customers based on rules
CREATE OR REPLACE FUNCTION public.crm_auto_segment()
RETURNS JSON AS $$
DECLARE
  updated_count INTEGER := 0;
  r RECORD;
BEGIN
  -- VIP: lifetime_value > 500000 OR total_orders >= 10
  UPDATE profiles SET crm_segment = 'vip'
  WHERE role = 'user'
    AND crm_segment != 'vip'
    AND (lifetime_value >= 500000 OR total_orders >= 10);
  GET DIAGNOSTICS updated_count = ROW_COUNT;

  -- At Risk: last order > 30 days ago, was active before
  UPDATE profiles SET crm_segment = 'at_risk'
  WHERE role = 'user'
    AND crm_segment NOT IN ('vip', 'churned')
    AND total_orders > 0
    AND last_order_at < NOW() - INTERVAL '30 days'
    AND last_order_at >= NOW() - INTERVAL '90 days';

  -- Churned: last order > 90 days ago
  UPDATE profiles SET crm_segment = 'churned'
  WHERE role = 'user'
    AND crm_segment != 'churned'
    AND total_orders > 0
    AND last_order_at < NOW() - INTERVAL '90 days';

  -- New: created within 7 days, no orders yet
  UPDATE profiles SET crm_segment = 'new'
  WHERE role = 'user'
    AND crm_segment = 'regular'
    AND created_at >= NOW() - INTERVAL '7 days'
    AND total_orders = 0;

  -- Regular: everyone else who doesn't fit above
  UPDATE profiles SET crm_segment = 'regular'
  WHERE role = 'user'
    AND crm_segment = 'new'
    AND created_at < NOW() - INTERVAL '7 days';

  RETURN json_build_object('success', true, 'updated', updated_count);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 9. RPC: Calculate RFM scores
CREATE OR REPLACE FUNCTION public.crm_calculate_rfm()
RETURNS JSON AS $$
BEGIN
  -- Recency score (1-5): based on days since last order
  UPDATE profiles SET rfm_recency_score = CASE
    WHEN last_order_at >= NOW() - INTERVAL '7 days' THEN 5
    WHEN last_order_at >= NOW() - INTERVAL '14 days' THEN 4
    WHEN last_order_at >= NOW() - INTERVAL '30 days' THEN 3
    WHEN last_order_at >= NOW() - INTERVAL '60 days' THEN 2
    ELSE 1
  END
  WHERE role = 'user' AND last_order_at IS NOT NULL;

  -- Frequency score (1-5): based on total orders
  UPDATE profiles SET rfm_frequency_score = CASE
    WHEN total_orders >= 20 THEN 5
    WHEN total_orders >= 10 THEN 4
    WHEN total_orders >= 5 THEN 3
    WHEN total_orders >= 2 THEN 2
    ELSE 1
  END
  WHERE role = 'user';

  -- Monetary score (1-5): based on lifetime value
  UPDATE profiles SET rfm_monetary_score = CASE
    WHEN lifetime_value >= 1000000 THEN 5
    WHEN lifetime_value >= 500000 THEN 4
    WHEN lifetime_value >= 200000 THEN 3
    WHEN lifetime_value >= 50000 THEN 2
    ELSE 1
  END
  WHERE role = 'user';

  -- Total RFM score
  UPDATE profiles SET rfm_total_score = rfm_recency_score + rfm_frequency_score + rfm_monetary_score
  WHERE role = 'user';

  -- Health score (0-100): composite
  UPDATE profiles SET health_score = LEAST(100, GREATEST(0,
    (rfm_total_score * 7) + -- max 105 -> capped at 100
    CASE WHEN last_order_at >= NOW() - INTERVAL '14 days' THEN 15 ELSE 0 END +
    CASE WHEN total_orders >= 3 THEN 10 ELSE 0 END
  ))
  WHERE role = 'user';

  RETURN json_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 10. RPC: Get customer orders for CRM detail
CREATE OR REPLACE FUNCTION public.crm_get_customer_orders(p_user_id UUID, p_limit INTEGER DEFAULT 20)
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) INTO result
  FROM (
    SELECT id, invoice_code, final_amount, status, created_at, items, payment_gateway
    FROM orders
    WHERE user_id = p_user_id
    ORDER BY created_at DESC
    LIMIT p_limit
  ) t;
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 11. RPC: Get segment distribution for charts
CREATE OR REPLACE FUNCTION public.crm_segment_distribution()
RETURNS JSON AS $$
BEGIN
  RETURN (
    SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)
    FROM (
      SELECT crm_segment as segment, COUNT(*) as count
      FROM profiles
      WHERE role = 'user'
      GROUP BY crm_segment
    ) t
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 12. RPC: Get revenue by segment
CREATE OR REPLACE FUNCTION public.crm_revenue_by_segment()
RETURNS JSON AS $$
BEGIN
  RETURN (
    SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)
    FROM (
      SELECT crm_segment as segment, 
             SUM(lifetime_value) as total_revenue,
             AVG(lifetime_value) as avg_revenue,
             COUNT(*) as customer_count
      FROM profiles
      WHERE role = 'user'
      GROUP BY crm_segment
    ) t
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 13. RPC: Customer growth trend (last 12 months)
CREATE OR REPLACE FUNCTION public.crm_customer_growth()
RETURNS JSON AS $$
BEGIN
  RETURN (
    SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)
    FROM (
      SELECT 
        TO_CHAR(date_trunc('month', created_at), 'YYYY-MM') as month,
        COUNT(*) as new_customers,
        SUM(COUNT(*)) OVER (ORDER BY date_trunc('month', created_at)) as cumulative
      FROM profiles
      WHERE role = 'user' AND created_at >= NOW() - INTERVAL '12 months'
      GROUP BY date_trunc('month', created_at)
      ORDER BY date_trunc('month', created_at)
    ) t
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 14. RLS for new tables
ALTER TABLE public.crm_automation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_saved_segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_campaigns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "crm_automation_rules_admin" ON public.crm_automation_rules;
CREATE POLICY "crm_automation_rules_admin" ON public.crm_automation_rules FOR ALL USING (is_admin());

DROP POLICY IF EXISTS "crm_tasks_admin" ON public.crm_tasks;
CREATE POLICY "crm_tasks_admin" ON public.crm_tasks FOR ALL USING (is_admin());

DROP POLICY IF EXISTS "crm_saved_segments_admin" ON public.crm_saved_segments;
CREATE POLICY "crm_saved_segments_admin" ON public.crm_saved_segments FOR ALL USING (is_admin());

DROP POLICY IF EXISTS "crm_templates_admin" ON public.crm_templates;
CREATE POLICY "crm_templates_admin" ON public.crm_templates FOR ALL USING (is_admin());

DROP POLICY IF EXISTS "crm_campaigns_admin" ON public.crm_campaigns;
CREATE POLICY "crm_campaigns_admin" ON public.crm_campaigns FOR ALL USING (is_admin());

-- 15. Insert default templates
INSERT INTO public.crm_templates (name, type, subject, body, variables, category) VALUES
('Welcome New Customer', 'whatsapp', NULL, 'Halo {{name}}! 👋 Selamat datang di Zuxop Store. Terima kasih sudah mendaftar! Jangan lupa cek promo terbaru kami ya. Ada yang bisa kami bantu?', ARRAY['name'], 'welcome'),
('Re-engagement', 'whatsapp', NULL, 'Halo {{name}}! 😊 Kami kangen nih! Sudah lama tidak belanja di Zuxop Store. Yuk cek koleksi terbaru kami, ada diskon spesial untuk kamu!', ARRAY['name'], 're_engagement'),
('VIP Thank You', 'whatsapp', NULL, 'Halo {{name}}! 🌟 Terima kasih sudah menjadi pelanggan VIP kami. Sebagai apresiasi, kamu mendapat akses eksklusif ke promo VIP. Cek sekarang!', ARRAY['name'], 'vip'),
('Order Follow Up', 'whatsapp', NULL, 'Halo {{name}}! Terima kasih sudah order di Zuxop Store. Semoga puas dengan produknya ya! Jangan lupa kasih review ⭐', ARRAY['name'], 'follow_up'),
('Promo Blast', 'whatsapp', NULL, 'Halo {{name}}! 🔥 Ada promo spesial hari ini! Diskon hingga {{discount}}% untuk semua produk. Buruan sebelum kehabisan!', ARRAY['name', 'discount'], 'promo')
ON CONFLICT DO NOTHING;

-- 16. Insert default automation rules
INSERT INTO public.crm_automation_rules (name, description, trigger_type, conditions, action_type, action_config) VALUES
('Auto VIP Upgrade', 'Automatically upgrade to VIP when LTV > 500k', 'vip_threshold', '{"min_ltv": 500000}', 'change_segment', '{"segment": "vip"}'),
('Inactivity Alert', 'Flag customers inactive for 30+ days', 'inactivity', '{"days": 30}', 'add_tag', '{"tag": "needs_attention"}'),
('Welcome Message', 'Send welcome message to new customers', 'new_customer', '{}', 'send_notification', '{"template": "welcome"}')
ON CONFLICT DO NOTHING;
