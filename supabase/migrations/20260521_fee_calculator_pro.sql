-- ============================================
-- Fee Calculator Pro - Complete Schema Migration
-- ============================================
-- Creates all tables, indexes, constraints, RLS policies,
-- and storage bucket for the Fee Calculator Pro feature.
-- ============================================

-- ============================================
-- Pro Subscriptions
-- ============================================
CREATE TABLE IF NOT EXISTS pro_subscriptions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    plan TEXT NOT NULL CHECK (plan IN ('basic', 'premium')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'expired', 'cancelled')),
    starts_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_pro_subscriptions_active_user 
    ON pro_subscriptions(user_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_pro_subscriptions_expires 
    ON pro_subscriptions(expires_at) WHERE status = 'active';

-- ============================================
-- Subscription Requests (manual payment flow)
-- ============================================
CREATE TABLE IF NOT EXISTS subscription_requests (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    plan TEXT NOT NULL CHECK (plan IN ('basic', 'premium')),
    amount INTEGER NOT NULL CHECK (amount > 0),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    payment_proof_url TEXT NOT NULL,
    rejection_reason TEXT,
    reviewed_by UUID REFERENCES auth.users(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscription_requests_user 
    ON subscription_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_subscription_requests_status 
    ON subscription_requests(status) WHERE status = 'pending';

-- ============================================
-- Fee Templates
-- ============================================
CREATE TABLE IF NOT EXISTS fee_templates (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 50),
    marketplace TEXT NOT NULL CHECK (marketplace IN ('shopee', 'tiktok')),
    fee_config JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, name, marketplace)
);

CREATE INDEX IF NOT EXISTS idx_fee_templates_user 
    ON fee_templates(user_id);

-- ============================================
-- Cloud Calculation History
-- ============================================
CREATE TABLE IF NOT EXISTS calculation_history (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    marketplace TEXT NOT NULL CHECK (marketplace IN ('shopee', 'tiktok')),
    mode TEXT NOT NULL CHECK (mode IN ('profit', 'harga-jual')),
    product_name TEXT NOT NULL,
    input_price BIGINT NOT NULL,
    selling_price BIGINT NOT NULL,
    service_fee INTEGER NOT NULL DEFAULT 1250,
    packing_cost INTEGER NOT NULL DEFAULT 0,
    fees JSONB NOT NULL DEFAULT '[]',
    total_fee_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
    total_fee_nominal BIGINT NOT NULL DEFAULT 0,
    total_fee_all BIGINT NOT NULL DEFAULT 0,
    net_revenue BIGINT NOT NULL DEFAULT 0,
    calculated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_calc_history_user_date 
    ON calculation_history(user_id, calculated_at DESC);
CREATE INDEX IF NOT EXISTS idx_calc_history_user_marketplace 
    ON calculation_history(user_id, marketplace);

-- ============================================
-- Email Leads
-- ============================================
CREATE TABLE IF NOT EXISTS fee_calculator_leads (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    email TEXT NOT NULL,
    source TEXT NOT NULL CHECK (source IN ('shopee', 'tiktok')),
    newsletter_opt_in BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(email, source)
);

CREATE INDEX IF NOT EXISTS idx_fee_leads_email 
    ON fee_calculator_leads(email);
CREATE INDEX IF NOT EXISTS idx_fee_leads_created 
    ON fee_calculator_leads(created_at DESC);

-- ============================================
-- Digital Products
-- ============================================
CREATE TABLE IF NOT EXISTS fee_calculator_products (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    title TEXT NOT NULL CHECK (char_length(title) <= 80),
    description TEXT NOT NULL CHECK (char_length(description) <= 200),
    price INTEGER NOT NULL CHECK (price >= 0),
    checkout_url TEXT NOT NULL,
    image_url TEXT,
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fee_products_active 
    ON fee_calculator_products(sort_order) WHERE is_active = true;

-- ============================================
-- Cross-Sell Products
-- ============================================
CREATE TABLE IF NOT EXISTS fee_calculator_cross_sell (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL CHECK (char_length(description) <= 60),
    marketplace_tag TEXT NOT NULL CHECK (marketplace_tag IN ('shopee', 'tiktok', 'both')),
    cta_url TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cross_sell_active 
    ON fee_calculator_cross_sell(marketplace_tag, sort_order) WHERE is_active = true;

-- ============================================
-- Affiliate Links Configuration
-- ============================================
CREATE TABLE IF NOT EXISTS fee_calculator_affiliates (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    label TEXT NOT NULL,
    url TEXT NOT NULL,
    threshold_percent NUMERIC(5,2) NOT NULL DEFAULT 10,
    is_active BOOLEAN DEFAULT true,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- Analytics Events
-- ============================================
CREATE TABLE IF NOT EXISTS fee_calculator_analytics (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    event_type TEXT NOT NULL,
    action TEXT NOT NULL,
    session_id TEXT NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    page_path TEXT NOT NULL DEFAULT '/fee-calculator',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_type_date 
    ON fee_calculator_analytics(event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_session 
    ON fee_calculator_analytics(session_id, created_at);
CREATE INDEX IF NOT EXISTS idx_analytics_user 
    ON fee_calculator_analytics(user_id) WHERE user_id IS NOT NULL;

-- ============================================
-- RLS Policies
-- ============================================

-- Pro Subscriptions: users see own, service_role manages all
ALTER TABLE pro_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own subscription" 
    ON pro_subscriptions FOR SELECT TO authenticated 
    USING (user_id = auth.uid());

CREATE POLICY "System manages subscriptions" 
    ON pro_subscriptions FOR ALL TO service_role 
    USING (true);

-- Subscription Requests: users see/create own, service_role manages all
ALTER TABLE subscription_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own requests" 
    ON subscription_requests FOR SELECT TO authenticated 
    USING (user_id = auth.uid());

CREATE POLICY "Users create own requests" 
    ON subscription_requests FOR INSERT TO authenticated 
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "System manages requests" 
    ON subscription_requests FOR ALL TO service_role 
    USING (true);

-- Fee Templates: users manage own
ALTER TABLE fee_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own templates" 
    ON fee_templates FOR ALL TO authenticated 
    USING (user_id = auth.uid()) 
    WITH CHECK (user_id = auth.uid());

-- Calculation History: users manage own
ALTER TABLE calculation_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own history" 
    ON calculation_history FOR ALL TO authenticated 
    USING (user_id = auth.uid()) 
    WITH CHECK (user_id = auth.uid());

-- Email Leads: anyone can insert, service_role reads
ALTER TABLE fee_calculator_leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can submit lead" 
    ON fee_calculator_leads FOR INSERT 
    WITH CHECK (true);

CREATE POLICY "System reads leads" 
    ON fee_calculator_leads FOR SELECT TO service_role 
    USING (true);

-- Digital Products: public read (active only), service_role manages
ALTER TABLE fee_calculator_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read products" 
    ON fee_calculator_products FOR SELECT 
    USING (is_active = true);

CREATE POLICY "System manages products" 
    ON fee_calculator_products FOR ALL TO service_role 
    USING (true);

-- Cross-Sell: public read (active only), service_role manages
ALTER TABLE fee_calculator_cross_sell ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read cross-sell" 
    ON fee_calculator_cross_sell FOR SELECT 
    USING (is_active = true);

CREATE POLICY "System manages cross-sell" 
    ON fee_calculator_cross_sell FOR ALL TO service_role 
    USING (true);

-- Affiliates: public read (active only), service_role manages
ALTER TABLE fee_calculator_affiliates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read affiliates" 
    ON fee_calculator_affiliates FOR SELECT 
    USING (is_active = true);

CREATE POLICY "System manages affiliates" 
    ON fee_calculator_affiliates FOR ALL TO service_role 
    USING (true);

-- Analytics: anyone can insert, service_role reads all
ALTER TABLE fee_calculator_analytics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert analytics" 
    ON fee_calculator_analytics FOR INSERT 
    WITH CHECK (true);

CREATE POLICY "System reads analytics" 
    ON fee_calculator_analytics FOR SELECT TO service_role 
    USING (true);

-- ============================================
-- Storage Bucket: subscription-proofs
-- ============================================
-- Create the bucket for payment proof screenshots
INSERT INTO storage.buckets (id, name, public)
VALUES ('subscription-proofs', 'subscription-proofs', true)
ON CONFLICT (id) DO NOTHING;

-- Authenticated users can upload payment proofs
CREATE POLICY "Authenticated users upload proofs"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'subscription-proofs');

-- Public read access for admin review
CREATE POLICY "Public read subscription proofs"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'subscription-proofs');

-- Service role can manage all objects in the bucket
CREATE POLICY "Service role manages subscription proofs"
    ON storage.objects FOR ALL TO service_role
    USING (bucket_id = 'subscription-proofs');
