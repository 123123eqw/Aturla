-- 1. Bersihkan policy lama
DROP POLICY IF EXISTS "Public Access Get Objects Payment" ON storage.objects;
DROP POLICY IF EXISTS "Public Upload Objects Payment" ON storage.objects;
DROP POLICY IF EXISTS "Public Update Objects Payment" ON storage.objects;

-- 2. Pastikan Bukcet berstatus Public secara database
UPDATE storage.buckets 
SET public = true 
WHERE id = 'zuxop-payment';

-- 3. Izinkan SEMUA ORANG melihat file (GET)
CREATE POLICY "Public Access Get Objects Payment" 
ON storage.objects FOR SELECT 
TO public
USING (bucket_id = 'zuxop-payment');

-- 4. Izinkan pembeli (TANPA LOGIN / PUBLIC) mengirim foto resi (INSERT)
CREATE POLICY "Public Upload Objects Payment" 
ON storage.objects FOR INSERT 
TO public
WITH CHECK (bucket_id = 'zuxop-payment');

-- 5. Izinkan SEMUA ORANG meng-update
CREATE POLICY "Public Update Objects Payment" 
ON storage.objects FOR UPDATE 
TO public
USING (bucket_id = 'zuxop-payment');
