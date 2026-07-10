-- ============================================================
-- MIGRATION: Drop Wishlists Feature
-- Date: 2026-05-12
-- 
-- Removes the wishlists/wishlists_disabled tables completely.
-- This feature is no longer used in the frontend.
-- ============================================================

-- Remove from realtime publication first
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND schemaname = 'public' 
    AND tablename = 'wishlists'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.wishlists;
  END IF;
  
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND schemaname = 'public' 
    AND tablename = 'wishlists_disabled'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.wishlists_disabled;
  END IF;
END $$;

-- Drop policies
DO $$
DECLARE
  r RECORD;
BEGIN
  -- Drop all policies on wishlists
  FOR r IN (SELECT policyname FROM pg_policies WHERE tablename = 'wishlists' AND schemaname = 'public') LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.wishlists', r.policyname);
  END LOOP;
  
  -- Drop all policies on wishlists_disabled
  FOR r IN (SELECT policyname FROM pg_policies WHERE tablename = 'wishlists_disabled' AND schemaname = 'public') LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.wishlists_disabled', r.policyname);
  END LOOP;
END $$;

-- Drop tables (CASCADE will remove indexes and constraints)
DROP TABLE IF EXISTS public.wishlists CASCADE;
DROP TABLE IF EXISTS public.wishlists_disabled CASCADE;

-- Done
SELECT 'Wishlists tables dropped successfully' as status;
