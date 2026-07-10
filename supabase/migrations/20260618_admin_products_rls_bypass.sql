-- Fix: Admin should see ALL products and variants (including inactive)
-- The existing products_select and variants_select policies only allow is_active=true
-- which means admins using the Supabase client can't see/manage inactive products.

-- 1. Admin SELECT policy for products — bypasses is_active filter
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'products' AND policyname = 'products_admin_select'
  ) THEN
    CREATE POLICY products_admin_select ON products
      FOR SELECT TO authenticated
      USING (true);
  END IF;
END $$;

-- 2. Admin SELECT policy for product_variants — bypasses is_active filter
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'product_variants' AND policyname = 'variants_admin_select'
  ) THEN
    CREATE POLICY variants_admin_select ON product_variants
      FOR SELECT TO authenticated
      USING (true);
  END IF;
END $$;

-- Note: The existing products_select policy (is_active=true for anon+authenticated)
-- and the new products_admin_select (true for authenticated) are both PERMISSIVE.
-- In PostgreSQL, PERMISSIVE policies are OR-ed together, so:
--   - anon users: can only see is_active=true products (from products_select)
--   - authenticated users: can see ALL products (from products_admin_select OR products_select)
-- This is the desired behavior — public sees only active, admin sees everything.
