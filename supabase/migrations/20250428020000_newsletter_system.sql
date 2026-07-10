-- Newsletter System Migration
-- Created: April 28, 2026

-- Enable uuid extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create newsletter_subscribers table
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT,
    is_active BOOLEAN DEFAULT true,
    source TEXT DEFAULT 'website',
    subscribed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    unsubscribed_at TIMESTAMP WITH TIME ZONE,
    unsubscribe_token TEXT UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
    preferences JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_email ON newsletter_subscribers(email);
CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_is_active ON newsletter_subscribers(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_subscribed_at ON newsletter_subscribers(subscribed_at DESC);

-- Create newsletter_campaigns table (for future newsletter sending feature)
CREATE TABLE IF NOT EXISTS newsletter_campaigns (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    subject TEXT NOT NULL,
    content TEXT NOT NULL,
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'sending', 'sent', 'cancelled')),
    scheduled_at TIMESTAMP WITH TIME ZONE,
    sent_at TIMESTAMP WITH TIME ZONE,
    sent_count INTEGER DEFAULT 0,
    open_count INTEGER DEFAULT 0,
    click_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create newsletter_logs table
CREATE TABLE IF NOT EXISTS newsletter_logs (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    campaign_id UUID REFERENCES newsletter_campaigns(id) ON DELETE CASCADE,
    subscriber_id UUID REFERENCES newsletter_subscribers(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'bounced')),
    sent_at TIMESTAMP WITH TIME ZONE,
    opened_at TIMESTAMP WITH TIME ZONE,
    clicked_at TIMESTAMP WITH TIME ZONE,
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for newsletter_logs
CREATE INDEX IF NOT EXISTS idx_newsletter_logs_campaign_id ON newsletter_logs(campaign_id);
CREATE INDEX IF NOT EXISTS idx_newsletter_logs_subscriber_id ON newsletter_logs(subscriber_id);
CREATE INDEX IF NOT EXISTS idx_newsletter_logs_status ON newsletter_logs(status);

-- Create updated_at trigger for newsletter_subscribers
CREATE TRIGGER update_newsletter_subscribers_updated_at 
    BEFORE UPDATE ON newsletter_subscribers 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Create updated_at trigger for newsletter_campaigns
CREATE TRIGGER update_newsletter_campaigns_updated_at 
    BEFORE UPDATE ON newsletter_campaigns 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Enable RLS on newsletter tables
ALTER TABLE newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE newsletter_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE newsletter_logs ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for newsletter_subscribers
-- Allow anyone to subscribe (insert)
CREATE POLICY "Anyone can subscribe to newsletter" 
    ON newsletter_subscribers 
    FOR INSERT 
    WITH CHECK (true);

-- Allow users to view their own subscription (by email matching)
CREATE POLICY "Users can view their own subscription" 
    ON newsletter_subscribers 
    FOR SELECT 
    TO authenticated 
    USING (email = (SELECT email FROM auth.users WHERE id = auth.uid()));

-- Allow users to update their own subscription (unsubscribe)
CREATE POLICY "Users can update their own subscription" 
    ON newsletter_subscribers 
    FOR UPDATE 
    TO authenticated 
    USING (email = (SELECT email FROM auth.users WHERE id = auth.uid()));

-- Create function to handle unsubscribe
CREATE OR REPLACE FUNCTION unsubscribe_from_newsletter(p_token TEXT)
RETURNS BOOLEAN AS $$
DECLARE
    v_subscriber_id UUID;
BEGIN
    SELECT id INTO v_subscriber_id
    FROM newsletter_subscribers
    WHERE unsubscribe_token = p_token;
    
    IF v_subscriber_id IS NULL THEN
        RETURN false;
    END IF;
    
    UPDATE newsletter_subscribers
    SET 
        is_active = false,
        unsubscribed_at = NOW(),
        updated_at = NOW()
    WHERE id = v_subscriber_id;
    
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create view for active subscribers count
CREATE OR REPLACE VIEW newsletter_stats AS
SELECT 
    COUNT(*) FILTER (WHERE is_active = true) as active_subscribers,
    COUNT(*) FILTER (WHERE is_active = false) as unsubscribed_count,
    COUNT(*) as total_subscribers,
    DATE_TRUNC('month', subscribed_at) as month,
    COUNT(*) FILTER (WHERE DATE_TRUNC('month', subscribed_at) = DATE_TRUNC('month', NOW())) as new_this_month
FROM newsletter_subscribers
GROUP BY DATE_TRUNC('month', subscribed_at);
