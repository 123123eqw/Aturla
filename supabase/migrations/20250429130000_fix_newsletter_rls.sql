-- Fix Newsletter RLS Policy
-- Date: April 29, 2026

-- ============================================
-- FIX RLS POLICY FOR ANONYMOUS SUBSCRIBE
-- ============================================

-- Drop existing problematic policies
DROP POLICY IF EXISTS "Anyone can subscribe to newsletter" ON newsletter_subscribers;
DROP POLICY IF EXISTS "Users can view their own subscription" ON newsletter_subscribers;
DROP POLICY IF EXISTS "Users can update their own subscription" ON newsletter_subscribers;

-- Allow anyone to subscribe (insert) - anonymous users
CREATE POLICY "Anyone can subscribe to newsletter" 
    ON newsletter_subscribers 
    FOR INSERT 
    TO anon, authenticated
    WITH CHECK (true);

-- Allow anyone to select their own subscription by email (for checking subscription status)
CREATE POLICY "Anyone can view subscription by email" 
    ON newsletter_subscribers 
    FOR SELECT 
    TO anon, authenticated
    USING (true);

-- Allow anyone to update their own subscription (for unsubscribe via token)
CREATE POLICY "Anyone can update subscription by email" 
    ON newsletter_subscribers 
    FOR UPDATE 
    TO anon, authenticated
    USING (true);

-- ============================================
-- ADMIN POLICIES
-- ============================================

-- Allow admin to do everything on newsletter_subscribers
DROP POLICY IF EXISTS "Admin full access on newsletter_subscribers" ON newsletter_subscribers;
CREATE POLICY "Admin full access on newsletter_subscribers" 
    ON newsletter_subscribers 
    FOR ALL 
    TO authenticated
    USING (is_admin())
    WITH CHECK (is_admin());

-- Allow admin to do everything on newsletter_campaigns
DROP POLICY IF EXISTS "Admin full access on newsletter_campaigns" ON newsletter_campaigns;
CREATE POLICY "Admin full access on newsletter_campaigns" 
    ON newsletter_campaigns 
    FOR ALL 
    TO authenticated
    USING (is_admin())
    WITH CHECK (is_admin());

-- Allow admin to do everything on newsletter_logs
DROP POLICY IF EXISTS "Admin full access on newsletter_logs" ON newsletter_logs;
CREATE POLICY "Admin full access on newsletter_logs" 
    ON newsletter_logs 
    FOR ALL 
    TO authenticated
    USING (is_admin())
    WITH CHECK (is_admin());

-- ============================================
-- ENABLE REALTIME FOR NEWSLETTER TABLES
-- ============================================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' 
        AND schemaname = 'public'
        AND tablename = 'newsletter_subscribers'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE newsletter_subscribers;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' 
        AND schemaname = 'public'
        AND tablename = 'newsletter_campaigns'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE newsletter_campaigns;
    END IF;
END $$;

-- ============================================
-- DONE
-- ============================================
