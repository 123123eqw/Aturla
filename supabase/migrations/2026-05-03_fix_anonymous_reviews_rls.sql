-- ============================================================================
-- FIX: Allow Anonymous Users to Submit Reviews
-- Created: May 3, 2026
-- 
-- Problem: Anonymous users cannot submit reviews (RLS policy only for authenticated)
-- Fix: Add INSERT policy for anon role with user_id IS NULL
-- ============================================================================

-- Drop existing anonymous policy if exists
DROP POLICY IF EXISTS "product_reviews_anon_insert" ON product_reviews;

-- Create policy for anonymous users to submit reviews
-- Anonymous users must have user_id = NULL
CREATE POLICY "product_reviews_anon_insert"
ON product_reviews FOR INSERT TO anon
WITH CHECK (
    user_id IS NULL
    AND auth.uid() IS NULL
);

-- ============================================================================
-- Also fix: Allow authenticated users to submit with NULL user_id (optional name/email mode)
-- ============================================================================

-- Update the authenticated insert policy to be more flexible
DROP POLICY IF EXISTS "product_reviews_user_insert" ON product_reviews;

-- Recreate with support for both authenticated with user_id AND authenticated without user_id
CREATE POLICY "product_reviews_user_insert"
ON product_reviews FOR INSERT TO authenticated
WITH CHECK (
    -- User can submit with their auth.uid() as user_id
    (user_id = auth.uid())
    OR
    -- OR submit anonymously (user_id IS NULL) even when logged in
    (user_id IS NULL AND auth.uid() IS NOT NULL)
);

-- ============================================================================
-- Grant necessary permissions
-- ============================================================================

GRANT INSERT ON product_reviews TO anon;
GRANT INSERT ON product_reviews TO authenticated;
