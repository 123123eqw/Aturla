-- ============================================
-- FIX STORAGE POLICIES for "Zuxop Produk" bucket
-- Run this in Supabase SQL Editor
-- ============================================

-- 1. Make bucket PUBLIC so images can be viewed by anyone
UPDATE storage.buckets 
SET public = true 
WHERE name = 'Zuxop Produk';

-- 2. Allow authenticated users (admin) to upload files
CREATE POLICY "Admin can upload product images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'Zuxop Produk'
  AND EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- 3. Allow anyone to view/download product images (public bucket)
CREATE POLICY "Anyone can view product images"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'Zuxop Produk');

-- 4. Allow admin to update product images  
CREATE POLICY "Admin can update product images"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'Zuxop Produk'
  AND EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- 5. Allow admin to delete product images
CREATE POLICY "Admin can delete product images"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'Zuxop Produk'
  AND EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- ============================================
-- Also ensure the 'image' column exists in products table
-- (the schema originally only has 'logo', not 'image')
-- ============================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'products' 
    AND column_name = 'image'
  ) THEN
    ALTER TABLE public.products ADD COLUMN image TEXT;
  END IF;
END $$;
