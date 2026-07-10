-- Fix Review RLS: Prevent Infinite Recursion
-- Created: April 28, 2026

-- Drop existing problematic policies
DROP POLICY IF EXISTS "Admins can view all reviews" ON product_reviews;
DROP POLICY IF EXISTS "Admins can update any review" ON product_reviews;
DROP POLICY IF EXISTS "Admins can delete any review" ON product_reviews;
DROP POLICY IF EXISTS "Anyone can submit reviews for approval" ON product_reviews;

-- Create SECURITY DEFINER function to check admin status
-- This runs as the owner and bypasses RLS, preventing recursion
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = auth.uid()
        AND r.name IN ('admin', 'superadmin')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION is_admin() TO authenticated;

-- Create new INSERT policy: Allow anyone to submit reviews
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

-- Create simplified SELECT policy using the function
CREATE POLICY "Reviews viewable by all" 
    ON product_reviews 
    FOR SELECT 
    TO anon, authenticated 
    USING (
        is_approved = true  -- Everyone can see approved reviews
        OR 
        user_id = auth.uid()  -- Users can see their own reviews
        OR 
        is_admin()  -- Admins can see all reviews
    );

-- Create UPDATE policy for admins using the function
CREATE POLICY "Admins can update reviews" 
    ON product_reviews 
    FOR UPDATE 
    TO authenticated 
    USING (is_admin())
    WITH CHECK (is_admin());

-- Create DELETE policy for admins using the function
CREATE POLICY "Admins can delete reviews" 
    ON product_reviews 
    FOR DELETE 
    TO authenticated 
    USING (is_admin());

-- Create UPDATE policy for users to update their own reviews
CREATE POLICY "Users can update own reviews" 
    ON product_reviews 
    FOR UPDATE 
    TO authenticated 
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- Create DELETE policy for users to delete their own reviews
CREATE POLICY "Users can delete own reviews" 
    ON product_reviews 
    FOR DELETE 
    TO authenticated 
    USING (user_id = auth.uid());

-- Recreate view for pending reviews
DROP VIEW IF EXISTS pending_reviews;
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

-- Grant access to product_review_stats view
GRANT SELECT ON product_review_stats TO authenticated;
GRANT SELECT ON product_review_stats TO anon;
