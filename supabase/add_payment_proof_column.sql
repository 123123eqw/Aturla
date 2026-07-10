-- Script untuk menambahkan kolom 'payment_proof_url' di tabel orders
-- Jalankan ini di SQL Editor pada Dasbor Supabase Anda

ALTER TABLE public.orders 
ADD COLUMN IF NOT EXISTS payment_proof_url TEXT;
