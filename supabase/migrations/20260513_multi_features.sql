-- ============================================
-- ZUXOP: Multi-Currency Crypto Payment, CRM, Fraud Dashboard, Ticket Support
-- Date: 2026-05-13
-- ============================================

-- ============================================
-- 1. CRYPTO PAYMENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.crypto_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  currency TEXT NOT NULL CHECK (currency IN ('USDT', 'BTC', 'ETH', 'USDC')),
  network TEXT NOT NULL, -- 'TRC20', 'ERC20', 'BEP20', 'Bitcoin'
  amount_crypto NUMERIC(20, 8) NOT NULL,
  amount_fiat NUMERIC(12, 2) NOT NULL,
  fiat_currency TEXT NOT NULL DEFAULT 'USD', -- 'USD', 'IDR', 'MYR'
  exchange_rate NUMERIC(20, 8) NOT NULL,
  wallet_address TEXT NOT NULL,
  tx_hash TEXT,
  confirmations INTEGER DEFAULT 0,
  required_confirmations INTEGER DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'awaiting_payment' CHECK (status IN ('awaiting_payment', 'confirming', 'confirmed', 'expired', 'failed')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 minutes'),
  confirmed_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_crypto_payments_order ON public.crypto_payments(order_id);
CREATE INDEX idx_crypto_payments_status ON public.crypto_payments(status);
CREATE INDEX idx_crypto_payments_tx_hash ON public.crypto_payments(tx_hash) WHERE tx_hash IS NOT NULL;
CREATE INDEX idx_crypto_payments_expires ON public.crypto_payments(expires_at) WHERE status = 'awaiting_payment';

-- ============================================
-- 2. CRYPTO EXCHANGE RATES (cached)
-- ============================================
CREATE TABLE IF NOT EXISTS public.crypto_exchange_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  currency TEXT NOT NULL, -- 'USDT', 'BTC', 'ETH'
  fiat_currency TEXT NOT NULL DEFAULT 'USD',
  rate NUMERIC(20, 8) NOT NULL,
  source TEXT DEFAULT 'coingecko',
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(currency, fiat_currency)
);

-- ============================================
-- 3. SUPPORT TICKETS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number TEXT NOT NULL UNIQUE, -- 'TKT-XXXXXX'
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('order', 'payment', 'account', 'product', 'refund', 'technical', 'other')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'waiting_customer', 'waiting_admin', 'resolved', 'closed')),
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  satisfaction_rating INTEGER CHECK (satisfaction_rating BETWEEN 1 AND 5),
  satisfaction_comment TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_support_tickets_user ON public.support_tickets(user_id);
CREATE INDEX idx_support_tickets_status ON public.support_tickets(status);
CREATE INDEX idx_support_tickets_assigned ON public.support_tickets(assigned_to);
CREATE INDEX idx_support_tickets_number ON public.support_tickets(ticket_number);
CREATE INDEX idx_support_tickets_created ON public.support_tickets(created_at DESC);

-- ============================================
-- 4. TICKET MESSAGES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.ticket_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  is_admin BOOLEAN DEFAULT false,
  is_internal_note BOOLEAN DEFAULT false, -- Admin-only notes
  attachments JSONB DEFAULT '[]', -- Array of file URLs
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_ticket_messages_ticket ON public.ticket_messages(ticket_id);
CREATE INDEX idx_ticket_messages_created ON public.ticket_messages(ticket_id, created_at);

-- ============================================
-- 5. CRM CUSTOMER PROFILES (extended)
-- ============================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS crm_tags TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS crm_notes TEXT,
  ADD COLUMN IF NOT EXISTS crm_segment TEXT DEFAULT 'regular', -- 'vip', 'regular', 'at_risk', 'churned', 'new'
  ADD COLUMN IF NOT EXISTS lifetime_value NUMERIC(12, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_orders INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_order_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS first_order_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS avg_order_value NUMERIC(12, 2) DEFAULT 0;

-- ============================================
-- 6. CRM INTERACTIONS LOG
-- ============================================
CREATE TABLE IF NOT EXISTS public.crm_interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('note', 'email', 'whatsapp', 'call', 'tag_change', 'segment_change', 'ticket', 'order')),
  content TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_crm_interactions_user ON public.crm_interactions(user_id);
CREATE INDEX idx_crm_interactions_created ON public.crm_interactions(user_id, created_at DESC);

-- ============================================
-- 7. FRAUD ALERTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.fraud_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  alert_type TEXT NOT NULL CHECK (alert_type IN ('multi_account', 'suspicious_ip', 'rapid_orders', 'voucher_abuse', 'chargeback', 'device_fingerprint', 'velocity', 'other')),
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'investigating', 'confirmed_fraud', 'false_positive', 'resolved')),
  description TEXT NOT NULL,
  evidence JSONB DEFAULT '{}', -- IP, device fingerprint, related accounts, etc.
  resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  resolution_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_fraud_alerts_status ON public.fraud_alerts(status);
CREATE INDEX idx_fraud_alerts_severity ON public.fraud_alerts(severity);
CREATE INDEX idx_fraud_alerts_user ON public.fraud_alerts(user_id);
CREATE INDEX idx_fraud_alerts_created ON public.fraud_alerts(created_at DESC);

-- ============================================
-- 8. RLS POLICIES
-- ============================================
ALTER TABLE public.crypto_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crypto_exchange_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fraud_alerts ENABLE ROW LEVEL SECURITY;

-- Crypto payments: users see own, admin sees all
CREATE POLICY "crypto_payments_own" ON public.crypto_payments FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "crypto_payments_admin" ON public.crypto_payments FOR ALL USING (is_admin());

-- Exchange rates: public read
CREATE POLICY "exchange_rates_public_read" ON public.crypto_exchange_rates FOR SELECT USING (true);

-- Support tickets: users see own, admin sees all
CREATE POLICY "tickets_own_read" ON public.support_tickets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "tickets_own_insert" ON public.support_tickets FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "tickets_admin" ON public.support_tickets FOR ALL USING (is_admin());

-- Ticket messages: users see messages on their tickets, admin sees all
CREATE POLICY "ticket_messages_own" ON public.ticket_messages FOR SELECT 
  USING (EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = ticket_id AND t.user_id = auth.uid()));
CREATE POLICY "ticket_messages_insert_own" ON public.ticket_messages FOR INSERT 
  WITH CHECK (EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = ticket_id AND t.user_id = auth.uid()) AND is_internal_note = false);
CREATE POLICY "ticket_messages_admin" ON public.ticket_messages FOR ALL USING (is_admin());

-- CRM interactions: admin only
CREATE POLICY "crm_interactions_admin" ON public.crm_interactions FOR ALL USING (is_admin());

-- Fraud alerts: admin only
CREATE POLICY "fraud_alerts_admin" ON public.fraud_alerts FOR ALL USING (is_admin());

-- ============================================
-- 9. FUNCTIONS
-- ============================================

-- Generate ticket number
CREATE OR REPLACE FUNCTION public.generate_ticket_number()
RETURNS TEXT AS $$
DECLARE
  v_number TEXT;
  v_exists BOOLEAN;
BEGIN
  LOOP
    v_number := 'TKT-' || upper(substr(md5(random()::text), 1, 6));
    SELECT EXISTS(SELECT 1 FROM public.support_tickets WHERE ticket_number = v_number) INTO v_exists;
    EXIT WHEN NOT v_exists;
  END LOOP;
  RETURN v_number;
END;
$$ LANGUAGE plpgsql;

-- Create support ticket
CREATE OR REPLACE FUNCTION public.create_support_ticket(
  p_user_id UUID,
  p_subject TEXT,
  p_category TEXT,
  p_priority TEXT DEFAULT 'medium',
  p_message TEXT DEFAULT NULL,
  p_order_id UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_ticket_id UUID;
  v_ticket_number TEXT;
BEGIN
  v_ticket_number := generate_ticket_number();
  
  INSERT INTO public.support_tickets (ticket_number, user_id, subject, category, priority, order_id)
  VALUES (v_ticket_number, p_user_id, p_subject, p_category, p_priority, p_order_id)
  RETURNING id INTO v_ticket_id;
  
  -- Insert initial message if provided
  IF p_message IS NOT NULL AND p_message != '' THEN
    INSERT INTO public.ticket_messages (ticket_id, sender_id, message, is_admin)
    VALUES (v_ticket_id, p_user_id, p_message, false);
  END IF;
  
  RETURN jsonb_build_object(
    'success', true,
    'ticket_id', v_ticket_id,
    'ticket_number', v_ticket_number
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update CRM stats on order completion
CREATE OR REPLACE FUNCTION public.update_crm_stats()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
    UPDATE public.profiles SET
      total_orders = COALESCE(total_orders, 0) + 1,
      lifetime_value = COALESCE(lifetime_value, 0) + COALESCE(NEW.final_amount, 0),
      last_order_at = NOW(),
      first_order_at = COALESCE(first_order_at, NOW()),
      avg_order_value = (COALESCE(lifetime_value, 0) + COALESCE(NEW.final_amount, 0)) / (COALESCE(total_orders, 0) + 1)
    WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_update_crm_stats
  AFTER UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.update_crm_stats();

-- Auto-update triggers
CREATE TRIGGER set_crypto_payments_updated_at
  BEFORE UPDATE ON public.crypto_payments
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER set_support_tickets_updated_at
  BEFORE UPDATE ON public.support_tickets
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER set_fraud_alerts_updated_at
  BEFORE UPDATE ON public.fraud_alerts
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

-- ============================================
-- DONE
-- ============================================
SELECT 'Multi-features migration complete!' as result;
