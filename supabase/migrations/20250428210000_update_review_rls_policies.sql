-- Update Review System: Allow Anonymous Submissions with Admin Approval
-- Created: April 28, 2026

-- Drop existing INSERT policy
DROP POLICY IF EXISTS "Authenticated users can create reviews" ON product_reviews;

-- Create new INSERT policy: Allow anyone to submit reviews (authenticated or anonymous)
-- All new reviews will have is_approved = false by default and require admin approval
CREATE POLICY "Anyone can submit reviews for approval" 
    ON product_reviews 
    FOR INSERT 
    TO anon, authenticated 
    WITH CHECK (
        -- For authenticated users: user_id must match auth.uid()
        -- For anonymous users: user_id must be null
        (auth.uid() IS NOT NULL AND user_id = auth.uid())
        OR 
        (auth.uid() IS NULL AND user_id IS NULL)
    );

-- Update is_approved default to false (pending approval)
ALTER TABLE product_reviews ALTER COLUMN is_approved SET DEFAULT false;

-- Update existing approved reviews to maintain their status
-- (This is a no-op for existing data, just ensuring default applies to new rows)

-- Create policy for admin to view all reviews (including pending)
-- Note: This uses a function check that will be created below
DROP POLICY IF EXISTS "Admins can view all reviews" ON product_reviews;
CREATE POLICY "Admins can view all reviews" 
    ON product_reviews 
    FOR SELECT 
    TO authenticated 
    USING (
        is_approved = true 
        OR 
        EXISTS (
            SELECT 1 FROM user_roles ur
            JOIN roles r ON ur.role_id = r.id
            WHERE ur.user_id = auth.uid()
            AND r.name IN ('admin', 'superadmin')
        )
    );

-- Create policy for admin to update reviews (for approval/rejection)
DROP POLICY IF EXISTS "Admins can update any review" ON product_reviews;
CREATE POLICY "Admins can update any review" 
    ON product_reviews 
    FOR UPDATE 
    TO authenticated 
    USING (
        EXISTS (
            SELECT 1 FROM user_roles ur
            JOIN roles r ON ur.role_id = r.id
            WHERE ur.user_id = auth.uid()
            AND r.name IN ('admin', 'superadmin')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM user_roles ur
            JOIN roles r ON ur.role_id = r.id
            WHERE ur.user_id = auth.uid()
            AND r.name IN ('admin', 'superadmin')
        )
    );

-- Create policy for admin to delete any review
DROP POLICY IF EXISTS "Admins can delete any review" ON product_reviews;
CREATE POLICY "Admins can delete any review" 
    ON product_reviews 
    FOR DELETE 
    TO authenticated 
    USING (
        EXISTS (
            SELECT 1 FROM user_roles ur
            JOIN roles r ON ur.role_id = r.id
            WHERE ur.user_id = auth.uid()
            AND r.name IN ('admin', 'superadmin')
        )
    );

-- Create view for pending reviews (for admin dashboard)
CREATE OR REPLACE VIEW pending_reviews AS
SELECT 
    pr.*,
    p.name as product_name,
    p.slug as product_slug,
    CASE 
        WHEN pr.user_id IS NOT NULL THEN 'authenticated'
        ELSE 'anonymous'
    END as reviewer_type
FROM product_reviews pr
JOIN products p ON pr.product_id = p.id
WHERE pr.is_approved = false
ORDER BY pr.created_at DESC;

-- Grant access to pending_reviews view
GRANT SELECT ON pending_reviews TO authenticated;
GRANT SELECT ON pending_reviews TO anon;
