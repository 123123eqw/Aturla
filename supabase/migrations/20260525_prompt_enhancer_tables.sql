-- ============================================================================
-- Migration: Prompt Enhancer AI Tables
-- Creates prompt_history, prompt_shares, and prompt_enhancer_analytics tables
-- with indexes and RLS policies
-- ============================================================================

-- ============================================
-- Prompt Enhancement History (authenticated users)
-- ============================================
CREATE TABLE IF NOT EXISTS prompt_history (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    input_prompt TEXT NOT NULL CHECK (char_length(input_prompt) BETWEEN 3 AND 2000),
    enhanced_prompt TEXT NOT NULL CHECK (char_length(enhanced_prompt) <= 4000),
    platform TEXT NOT NULL CHECK (platform IN ('chatgpt', 'claude', 'midjourney', 'veo', 'sora', 'leonardo-ai', 'stable-diffusion')),
    style TEXT NOT NULL CHECK (style IN ('realistic', 'cinematic', 'anime', 'luxury', 'minimalist', 'cyberpunk')),
    detail_level TEXT NOT NULL CHECK (detail_level IN ('short', 'detailed', 'ultra-detailed')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_prompt_history_user_date ON prompt_history(user_id, created_at DESC);

-- ============================================
-- Shared Prompts (public, time-limited)
-- ============================================
CREATE TABLE IF NOT EXISTS prompt_shares (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    input_prompt TEXT NOT NULL CHECK (char_length(input_prompt) <= 2000),
    enhanced_prompt TEXT NOT NULL CHECK (char_length(enhanced_prompt) <= 4000),
    platform TEXT NOT NULL CHECK (platform IN ('chatgpt', 'claude', 'midjourney', 'veo', 'sora', 'leonardo-ai', 'stable-diffusion')),
    style TEXT NOT NULL CHECK (style IN ('realistic', 'cinematic', 'anime', 'luxury', 'minimalist', 'cyberpunk')),
    detail_level TEXT NOT NULL CHECK (detail_level IN ('short', 'detailed', 'ultra-detailed')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (NOW() + INTERVAL '30 days')
);

CREATE INDEX IF NOT EXISTS idx_prompt_shares_expires ON prompt_shares(expires_at);
CREATE INDEX IF NOT EXISTS idx_prompt_shares_id ON prompt_shares(id) WHERE expires_at > NOW();

-- ============================================
-- Prompt Enhancer Analytics
-- ============================================
CREATE TABLE IF NOT EXISTS prompt_enhancer_analytics (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    event_type TEXT NOT NULL CHECK (event_type IN ('page_view', 'enhancement_request', 'copy_action', 'share_action')),
    session_id TEXT NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    metadata JSONB DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_pe_analytics_type_date ON prompt_enhancer_analytics(event_type, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_pe_analytics_session ON prompt_enhancer_analytics(session_id);

-- ============================================
-- RLS Policies
-- ============================================

-- Prompt History: users manage own
ALTER TABLE prompt_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own history" ON prompt_history
    FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- Prompt Shares: public read active, anyone can insert
ALTER TABLE prompt_shares ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read active shares" ON prompt_shares
    FOR SELECT USING (expires_at > NOW());

CREATE POLICY "Anyone can create shares" ON prompt_shares
    FOR INSERT WITH CHECK (true);

-- Analytics: anyone can insert, service_role reads
ALTER TABLE prompt_enhancer_analytics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert analytics" ON prompt_enhancer_analytics
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Service reads analytics" ON prompt_enhancer_analytics
    FOR SELECT TO service_role USING (true);

-- ============================================
-- Verification
-- ============================================
SELECT 'prompt_enhancer tables created successfully' AS result;
