-- Script untuk mengizinkan proses upload File ke Bucket "zuxop-payment"
-- Pastikan Anda sudah membuat bucket baru dengan nama tepat "zuxop-payment"

-- Hapus policy lama jika ada (opsional)
DROP POLICY IF EXISTS "Public Access Get Objects Payment" ON storage.objects;
DROP POLICY IF EXISTS "Public Upload Objects Payment" ON storage.objects;
DROP POLICY IF EXISTS "Public Update Objects Payment" ON storage.objects;
DROP POLICY IF EXISTS "Public Delete Objects Payment" ON storage.objects;

-- 1. Mengizinkan publik melihat file (GET public URL)
CREATE POLICY "Public Access Get Objects Payment" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'zuxop-payment');

-- 2. Mengizinkan siapa saja mengunggah bukti pembayaran (kirim file)
CREATE POLICY "Public Upload Objects Payment" 
ON storage.objects FOR INSERT 
WITH CHECK (bucket_id = 'zuxop-payment');

-- 3. Mengizinkan siapa saja memperbarui data/gambar di bucket yang sama
CREATE POLICY "Public Update Objects Payment" 
ON storage.objects FOR UPDATE 
USING (bucket_id = 'zuxop-payment');

-- 4. Mengizinkan penghapusan file (oleh admin)
CREATE POLICY "Public Delete Objects Payment" 
ON storage.objects FOR DELETE 
USING (bucket_id = 'zuxop-payment');
