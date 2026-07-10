import { z } from 'zod';

// ============================================
// AUTH VALIDATIONS
// ============================================

export const loginSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(1, 'Password harus diisi'),
});

export const registerSchema = z
  .object({
    name: z
      .string()
      .min(2, 'Nama minimal 2 karakter')
      .max(100, 'Nama maksimal 100 karakter'),
    email: z.string().email('Email tidak valid'),
    password: z
      .string()
      .min(8, 'Password minimal 8 karakter')
      .regex(/[A-Z]/, 'Password harus mengandung huruf kapital')
      .regex(/[a-z]/, 'Password harus mengandung huruf kecil')
      .regex(/[0-9]/, 'Password harus mengandung angka'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Password tidak sama',
    path: ['confirmPassword'],
  });

// ============================================
// PROFILE VALIDATIONS
// ============================================

export const profileUpdateSchema = z.object({
  name: z
    .string()
    .min(2, 'Nama minimal 2 karakter')
    .max(100, 'Nama maksimal 100 karakter')
    .optional(),
  phone: z
    .string()
    .regex(/^\+?[0-9]{10,15}$/, 'Nomor telepon tidak valid')
    .optional()
    .or(z.literal('')),
  avatar_url: z.string().url('URL tidak valid').optional().or(z.literal('')),
});

// ============================================
// ORDER/CHECKOUT VALIDATIONS
// ============================================

export const checkoutSchema = z.object({
  customerName: z
    .string()
    .min(2, 'Nama minimal 2 karakter')
    .max(100, 'Nama maksimal 100 karakter'),
  customerEmail: z.string().email('Email tidak valid'),
  customerWhatsapp: z
    .string()
    .regex(/^\+?[0-9]{10,15}$/, 'Nomor WhatsApp tidak valid'),
  notes: z.string().max(500, 'Catatan maksimal 500 karakter').optional(),
  website: z.string().max(0).optional(), // Honeypot field - should be empty
});

// ============================================
// VOUCHER VALIDATIONS
// ============================================

export const voucherSchema = z.object({
  code: z
    .string()
    .min(3, 'Kode voucher minimal 3 karakter')
    .max(50, 'Kode voucher maksimal 50 karakter')
    .regex(/^[A-Z0-9_-]+$/i, 'Kode voucher hanya boleh huruf, angka, dash, dan underscore'),
});

// ============================================
// CONTACT/FAQ SEARCH VALIDATIONS
// ============================================

export const contactSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter').max(100),
  email: z.string().email('Email tidak valid'),
  message: z.string().min(10, 'Pesan minimal 10 karakter').max(2000),
  website: z.string().max(0).optional(), // Honeypot field
});

export const searchSchema = z.object({
  query: z
    .string()
    .min(1, 'Query tidak boleh kosong')
    .max(100, 'Query maksimal 100 karakter')
    .trim(),
});

// ============================================
// WALLET TOPUP VALIDATIONS
// ============================================

export const topupSchema = z.object({
  amount: z
    .number()
    .min(10000, 'Minimal topup Rp 10.000')
    .max(10000000, 'Maksimal topup Rp 10.000.000'),
});

// ============================================
// WITHDRAWAL VALIDATIONS
// ============================================

export const withdrawalSchema = z.object({
  amount: z.number().min(50000, 'Minimal penarikan Rp 50.000'),
  bankName: z.string().min(2, 'Nama bank harus diisi'),
  accountNumber: z.string().min(5, 'Nomor rekening tidak valid'),
  accountName: z.string().min(2, 'Nama pemilik rekening harus diisi'),
});

// ============================================
// TYPE EXPORTS
// ============================================

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type VoucherInput = z.infer<typeof voucherSchema>;
export type ContactInput = z.infer<typeof contactSchema>;
export type SearchInput = z.infer<typeof searchSchema>;
export type TopupInput = z.infer<typeof topupSchema>;
export type WithdrawalInput = z.infer<typeof withdrawalSchema>;
