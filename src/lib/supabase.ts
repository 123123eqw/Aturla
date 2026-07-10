import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

// Environment variables validation
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

const isDev = import.meta.env.DEV
const hasValidConfig = supabaseUrl && !supabaseUrl.includes('your-supabase-url') &&
                       supabaseAnonKey && !supabaseAnonKey.includes('your-supabase-anon-key')

// In development without configured credentials, don't crash — emit a clear
// console warning so the dev server starts and you can see the UI skeleton.
// In production with missing credentials, also warn rather than crash so
// the user sees a meaningful error page instead of a white screen.
if (!hasValidConfig) {
  const msg = 'Supabase credentials not configured properly — copy .env.example to .env and fill in VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY'
  if (isDev) {
    console.warn(
      '%c[Zuxop Config] %c' + msg,
      'color: #f59e0b; font-weight: bold',
      'color: #94a3b8',
    );
  } else {
    console.warn(`[Supabase] ${msg}. Some features may not work.`)
  }
}

// Production-ready Supabase client with connection optimization.
// When credentials are missing, createClient is still called with a placeholder URL.
// This produces a real client object whose methods return safe fallbacks
// (empty promises, no-op callbacks) so the app never crashes — it just
// shows empty states until proper credentials are provided.
const _supabaseUrl = hasValidConfig ? supabaseUrl! : 'https://placeholder.supabase.co'
const _supabaseAnonKey = hasValidConfig ? supabaseAnonKey! : 'placeholder-key'

export const supabase = createClient<Database>(_supabaseUrl, _supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
  db: {
    schema: 'public',
  },
  realtime: {
    params: {
      eventsPerSecond: 2,
    },
  },
})

// ============================================
// TABLE INTERFACES (Manual definitions for compatibility)
// ============================================

export interface Product {
  id: string
  slug: string
  name: string
  description: string | null
  image: string | null
  logo: string | null
  category: string
  terms: string | null
  warranty: string | null
  price: number
  original_price: number | null
  stock: number
  is_active: boolean
  packages: ProductPackage[] | null
  created_at: string
  updated_at: string
}

export interface ProductPackage {
  id: string
  product_id: string
  name: string
  duration: string
  price: number
  original_price: number | null
  is_active: boolean
  created_at: string
}

export interface ProductVariant {
  id: string
  product_id: string
  name: string
  price: number
  original_price: number | null
  cost_price: number | null
  stock: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Order {
  id: string
  invoice_code: string
  user_id: string | null
  customer_name: string
  customer_email: string
  customer_whatsapp: string
  total_amount: number
  discount_amount: number
  final_amount: number
  status: 'pending' | 'paid' | 'processing' | 'completed' | 'cancelled' | 'expired' | 'refunded'
  payment_method: 'qris' | 'manual' | 'bank_transfer' | 'wallet' | 'midtrans'
  items: OrderItem[]
  voucher_code: string | null
  notes: string | null
  expires_at: string | null
  paid_at: string | null
  created_at: string
  updated_at: string
}

export interface OrderItem {
  product_id: string
  product_name: string
  price: number
  quantity: number
  duration: string | null
}

export interface Voucher {
  id: string
  code: string
  description: string | null
  discount_type: 'percent' | 'fixed'
  discount_value: number
  min_purchase: number
  max_discount: number | null
  max_usage: number
  used_count: number
  valid_from: string
  valid_until: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Transaction {
  id: string
  order_id: string | null
  user_id: string | null
  type: 'payment' | 'refund' | 'topup' | 'withdrawal'
  amount: number
  status: 'pending' | 'success' | 'failed' | 'cancelled'
  payment_method: string | null
  transaction_ref: string | null
  description: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export interface Profile {
  id: string
  email: string
  name: string | null
  role: 'admin' | 'user'
  avatar_url: string | null
  phone: string | null
  created_at: string
  updated_at: string
}

export interface Account {
  id: string
  product_id: string
  email: string
  password: string
  additional_info: Record<string, unknown>
  status: 'available' | 'sold' | 'reserved' | 'expired'
  sold_to_order_id: string | null
  sold_at: string | null
  created_at: string
  updated_at: string
}

export interface Wallet {
  id: string
  user_id: string
  balance: number
  created_at: string
  updated_at: string
}

export interface WalletTransaction {
  id: string
  wallet_id: string
  user_id: string
  type: 'topup' | 'payment' | 'refund' | 'bonus'
  amount: number
  balance_before: number
  balance_after: number
  status: 'pending' | 'success' | 'failed'
  reference_id: string | null
  description: string | null
  created_at: string
}

export interface WebhookLog {
  id: string
  source: string
  event_type: string | null
  payload: Record<string, unknown>
  status: 'received' | 'processed' | 'failed' | 'ignored'
  error_message: string | null
  processed_at: string | null
  created_at: string
}

export interface Setting {
  id: string
  key: string
  value: string | null
  description: string | null
  created_at: string
  updated_at: string
}

export interface VoucherUsage {
  id: string
  voucher_id: string
  voucher_code: string
  order_id: string
  user_id: string
  user_email: string
  client_ip: string
  used_at: string
}

export interface Affiliate {
  id: string
  user_id: string
  email: string
  affiliate_user_id: string
  referral_code: string
  commission_rate: number
  total_earnings: number
  created_at: string
}

export interface Category {
  id: string
  name: string
  slug: string
  icon: string | null
  sort_order: number
  is_active: boolean
  created_at: string
}

export interface AdminStats {
  total_users: number
  total_orders: number
  total_revenue: number
  total_paid_orders: number
  total_pending_orders: number
  total_wallet_balance: number
  total_topups: number
  total_active_products: number
  total_available_accounts: number
}

export type VoucherUsageDetails = VoucherUsage & {
  // Extended fields for anti-fraud usage
}

export type AffiliateDetails = Affiliate & {
  // Extended fields for affiliate usage
}

export default supabase
