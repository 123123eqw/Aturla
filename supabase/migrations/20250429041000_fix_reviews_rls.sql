-- =============================================
-- FIX: Reviews, Wishlists, User Roles RLS - April 29, 2026
-- 
-- Problem: 406 errors on wishlists, product_reviews, product_review_stats, user_roles
-- Fix: Fix RLS policies untuk tables ini
-- =============================================

-- =============================================
-- 1. Fix Product Reviews RLS
-- =============================================
ALTER TABLE IF EXISTS product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS review_votes ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "Reviews are viewable by everyone" ON product_reviews;
DROP POLICY IF EXISTS "Authenticated users can create reviews" ON product_reviews;
DROP POLICY IF EXISTS "Users can update their own reviews" ON product_reviews;
DROP POLICY IF EXISTS "Users can delete their own reviews" ON product_reviews;
DROP POLICY IF EXISTS "product_reviews_admin_all" ON product_reviews;
DROP POLICY IF EXISTS "product_reviews_user_own" ON product_reviews;
DROP POLICY IF EXISTS "product_reviews_public_select" ON product_reviews;
DROP POLICY IF EXISTS "product_reviews_user_insert" ON product_reviews;

-- Public dapat melihat review yang sudah di-approve
CREATE POLICY "product_reviews_public_select"
ON product_reviews FOR SELECT TO public, anon, authenticated
USING (is_approved = true);

-- User yang login bisa lihat review mereka sendiri (termasuk yang belum di-approve)
CREATE POLICY "product_reviews_user_own"
ON product_reviews FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- Admin bisa lihat semua review
CREATE POLICY "product_reviews_admin_all"
ON product_reviews FOR ALL TO authenticated
USING (is_admin());

-- User bisa create review
CREATE POLICY "product_reviews_user_insert"
ON product_reviews FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

-- User bisa update/delete review mereka sendiri
CREATE POLICY "product_reviews_user_update"
ON product_reviews FOR UPDATE TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "product_reviews_user_delete"
ON product_reviews FOR DELETE TO authenticated
USING (user_id = auth.uid());

-- =============================================
-- 2. Fix Review Votes RLS
-- =============================================
DROP POLICY IF EXISTS "Review votes are viewable by everyone" ON review_votes;
DROP POLICY IF EXISTS "Authenticated users can vote on reviews" ON review_votes;
DROP POLICY IF EXISTS "review_votes_admin_all" ON review_votes;
DROP POLICY IF EXISTS "review_votes_public_select" ON review_votes;
DROP POLICY IF EXISTS "review_votes_user_insert" ON review_votes;

-- Public bisa lihat votes
CREATE POLICY "review_votes_public_select"
ON review_votes FOR SELECT TO public, anon, authenticated
USING (true);

-- User yang login bisa vote
CREATE POLICY "review_votes_user_insert"
ON review_votes FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

-- User bisa hapus vote mereka sendiri
CREATE POLICY "review_votes_user_delete"
ON review_votes FOR DELETE TO authenticated
USING (user_id = auth.uid());

-- Admin bisa manage semua
CREATE POLICY "review_votes_admin_all"
ON review_votes FOR ALL TO authenticated
USING (is_admin());

-- =============================================
-- 3. Fix Wishlists RLS (if still having issues)
-- =============================================
ALTER TABLE IF EXISTS wishlists ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "wishlists_user_select" ON wishlists;
DROP POLICY IF EXISTS "wishlists_user_insert" ON wishlists;
DROP POLICY IF EXISTS "wishlists_user_delete" ON wishlists;
DROP POLICY IF EXISTS "wishlists_admin_all" ON wishlists;

-- User bisa lihat wishlist mereka sendiri
CREATE POLICY "wishlists_user_select"
ON wishlists FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- User bisa insert wishlist mereka sendiri
CREATE POLICY "wishlists_user_insert"
ON wishlists FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

-- User bisa delete wishlist mereka sendiri
CREATE POLICY "wishlists_user_delete"
ON wishlists FOR DELETE TO authenticated
USING (user_id = auth.uid());

-- Admin bisa manage semua
CREATE POLICY "wishlists_admin_all"
ON wishlists FOR ALL TO authenticated
USING (is_admin());

-- =============================================
-- 4. Fix Product Review Stats (VIEW permissions)
-- =============================================
-- Views menggunakan RLS dari underlying table (product_reviews)
-- Jadi view sudah otomatis mengikuti policy di atas

-- =============================================
-- 5. Fix User Roles (if table exists)
-- =============================================
DO $$
BEGIN
  -- Check if user_roles table exists
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_roles') THEN
    -- Enable RLS
    EXECUTE 'ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY';
    
    -- Drop existing policies
    EXECUTE 'DROP POLICY IF EXISTS "user_roles_public_select" ON user_roles';
    EXECUTE 'DROP POLICY IF EXISTS "user_roles_user_own" ON user_roles';
    EXECUTE 'DROP POLICY IF EXISTS "user_roles_admin_all" ON user_roles';
    
    -- User bisa lihat role mereka sendiri
    EXECUTE 'CREATE POLICY "user_roles_user_own" ON user_roles FOR SELECT TO authenticated USING (user_id = auth.uid())';
    
    -- Admin bisa manage semua
    EXECUTE 'CREATE POLICY "user_roles_admin_all" ON user_roles FOR ALL TO authenticated USING (is_admin())';
  END IF;
END $$;

-- =============================================
-- 6. Ensure is_admin function exists
-- =============================================
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- DONE
-- =============================================
SELECT 'Reviews, Wishlists, User Roles RLS fixed!' as status;
