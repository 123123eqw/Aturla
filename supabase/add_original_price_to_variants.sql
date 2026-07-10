-- Script untuk menambahkan kolom 'original_price' ke tabel product_variants
-- Jalankan kode ini di panel SQL Editor pada Dasbor Supabase Anda

ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS original_price numeric DEFAULT 0;
