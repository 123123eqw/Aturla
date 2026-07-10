// ============================================
// SUPABASE DATABASE TYPES
// Auto-generated types for Supabase tables
// ============================================

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      [key: string]: any
      profiles: {
        Row: {
          id: string
          email: string
          name: string | null
          role: 'admin' | 'user'
          avatar_url: string | null
          phone: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          name?: string | null
          role?: 'admin' | 'user'
          avatar_url?: string | null
          phone?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          name?: string | null
          role?: 'admin' | 'user'
          avatar_url?: string | null
          phone?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      products: {
        Row: {
          id: string
          slug: string
          name: string
          description: string | null
          image: string | null
          category: string
          terms: string | null
          warranty: string | null
          created_at: string
        }
        Insert: {
          id?: string
          slug: string
          name: string
          description?: string | null
          image?: string | null
          category: string
          terms?: string | null
          warranty?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          slug?: string
          name?: string
          description?: string | null
          image?: string | null
          category?: string
          terms?: string | null
          warranty?: string | null
          created_at?: string
        }
      }
      product_variants: {
        Row: {
          id: string
          product_id: string
          name: string
          price: number
          original_price: number | null
          stock: number
          sold_count: number
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          product_id: string
          name: string
          price: number
          original_price?: number | null
          stock?: number
          sold_count?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          product_id?: string
          name?: string
          price?: number
          original_price?: number | null
          stock?: number
          sold_count?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      orders: {
        Row: {
          id: string
          invoice_code: string
          user_id: string | null
          customer_name: string
          customer_email: string
          customer_whatsapp: string
          total_amount: number
          discount_amount: number
          final_amount: number
          status: 'pending' | 'paid' | 'processing' | 'completed' | 'cancelled' | 'expired' | 'refunded' | 'awaiting_confirmation'
          payment_method: 'qris' | 'manual' | 'bank_transfer' | 'wallet' | 'midtrans'
          items: Json
          voucher_code: string | null
          notes: string | null
          expires_at: string | null
          paid_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          invoice_code?: string
          user_id?: string | null
          customer_name: string
          customer_email: string
          customer_whatsapp: string
          total_amount: number
          discount_amount?: number
          final_amount: number
          status?: 'pending' | 'paid' | 'processing' | 'completed' | 'cancelled' | 'expired' | 'refunded' | 'awaiting_confirmation'
          payment_method?: 'qris' | 'manual' | 'bank_transfer' | 'wallet' | 'midtrans'
          items: Json
          voucher_code?: string | null
          notes?: string | null
          expires_at?: string | null
          paid_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          invoice_code?: string
          user_id?: string | null
          customer_name?: string
          customer_email?: string
          customer_whatsapp?: string
          total_amount?: number
          discount_amount?: number
          final_amount?: number
          status?: 'pending' | 'paid' | 'processing' | 'completed' | 'cancelled' | 'expired' | 'refunded' | 'awaiting_confirmation'
          payment_method?: 'qris' | 'manual' | 'bank_transfer' | 'wallet' | 'midtrans'
          items?: Json
          voucher_code?: string | null
          notes?: string | null
          expires_at?: string | null
          paid_at?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      transactions: {
        Row: {
          id: string
          order_id: string | null
          user_id: string | null
          type: 'payment' | 'refund' | 'topup' | 'withdrawal'
          amount: number
          status: 'pending' | 'success' | 'failed' | 'cancelled'
          payment_method: string | null
          transaction_ref: string | null
          description: string | null
          metadata: Json
          created_at: string
        }
        Insert: {
          id?: string
          order_id?: string | null
          user_id?: string | null
          type: 'payment' | 'refund' | 'topup' | 'withdrawal'
          amount: number
          status?: 'pending' | 'success' | 'failed' | 'cancelled'
          payment_method?: string | null
          transaction_ref?: string | null
          description?: string | null
          metadata?: Json
          created_at?: string
        }
        Update: {
          id?: string
          order_id?: string | null
          user_id?: string | null
          type?: 'payment' | 'refund' | 'topup' | 'withdrawal'
          amount?: number
          status?: 'pending' | 'success' | 'failed' | 'cancelled'
          payment_method?: string | null
          transaction_ref?: string | null
          description?: string | null
          metadata?: Json
          created_at?: string
        }
      }
      vouchers: {
        Row: {
          id: string
          code: string
          type: 'percentage' | 'fixed'
          value: number
          min_order: number | null
          max_discount: number | null
          is_active: boolean
          usage_limit: number | null
          used_count: number
          expires_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          code: string
          type: 'percentage' | 'fixed'
          value: number
          min_order?: number | null
          max_discount?: number | null
          is_active?: boolean
          usage_limit?: number | null
          used_count?: number
          expires_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          code?: string
          type?: 'percentage' | 'fixed'
          value?: number
          min_order?: number | null
          max_discount?: number | null
          is_active?: boolean
          usage_limit?: number | null
          used_count?: number
          expires_at?: string | null
          created_at?: string
        }
      }
      wallets: {
        Row: {
          id: string
          user_id: string
          balance: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          balance?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          balance?: number
          created_at?: string
          updated_at?: string
        }
      }
      wallet_transactions: {
        Row: {
          id: string
          wallet_id: string
          user_id: string
          type: 'credit' | 'debit'
          amount: number
          balance_before: number
          balance_after: number
          reference: string | null
          description: string | null
          created_at: string
        }
        Insert: {
          id?: string
          wallet_id: string
          user_id: string
          type: 'credit' | 'debit'
          amount: number
          balance_before: number
          balance_after: number
          reference?: string | null
          description?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          wallet_id?: string
          user_id?: string
          type?: 'credit' | 'debit'
          amount?: number
          balance_before?: number
          balance_after?: number
          reference?: string | null
          description?: string | null
          created_at?: string
        }
      }
      admin_logs: {
        Row: {
          id: string
          admin_id: string
          action: string
          target_type: string | null
          target_id: string | null
          details: Json | null
          created_at: string
        }
        Insert: {
          id?: string
          admin_id: string
          action: string
          target_type?: string | null
          target_id?: string | null
          details?: Json | null
          created_at?: string
        }
        Update: {
          id?: string
          admin_id?: string
          action?: string
          target_type?: string | null
          target_id?: string | null
          details?: Json | null
          created_at?: string
        }
      }
      settings: {
        Row: {
          key: string
          value: Json
          updated_at: string
        }
        Insert: {
          key: string
          value: Json
          updated_at?: string
        }
        Update: {
          key?: string
          value?: Json
          updated_at?: string
        }
      }
      affiliates: {
        Row: {
          id: string
          user_id: string
          referral_code: string
          commission_rate: number
          total_earnings: number
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          referral_code: string
          commission_rate?: number
          total_earnings?: number
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          referral_code?: string
          commission_rate?: number
          total_earnings?: number
          created_at?: string
        }
      }
      categories: {
        Row: {
          id: string
          name: string
          slug: string
          display_name: string | null
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          display_name?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          display_name?: string | null
          created_at?: string
        }
      }
      webhook_logs: {
        Row: {
          id: string
          source: string
          event_type: string
          payload: Json
          status: 'failed' | 'received' | 'processed' | 'ignored'
          error_message: string | null
          processed_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          source: string
          event_type: string
          payload: Json
          status?: 'failed' | 'received' | 'processed' | 'ignored'
          error_message?: string | null
          processed_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          source?: string
          event_type?: string
          payload?: Json
          status?: 'failed' | 'received' | 'processed' | 'ignored'
          error_message?: string | null
          processed_at?: string | null
          created_at?: string
        }
      }
      voucher_usage: {
        Row: {
          id: string
          voucher_id: string
          user_id: string
          order_id: string
          discount_amount: number
          created_at: string
        }
        Insert: {
          id?: string
          voucher_id: string
          user_id: string
          order_id: string
          discount_amount: number
          created_at?: string
        }
        Update: {
          id?: string
          voucher_id?: string
          user_id?: string
          order_id?: string
          discount_amount?: number
          created_at?: string
        }
      }
      accounts: {
        Row: {
          id: string
          email: string
          password_hash: string | null
          notes: string | null
          active_days: string | null
          active_until: string | null
          product_id: string | null
          product_name: string | null
          price: number | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          email: string
          password_hash?: string | null
          notes?: string | null
          active_days?: string | null
          active_until?: string | null
          product_id?: string | null
          product_name?: string | null
          price?: number | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          password_hash?: string | null
          notes?: string | null
          active_days?: string | null
          active_until?: string | null
          product_id?: string | null
          product_name?: string | null
          price?: number | null
          created_at?: string
          updated_at?: string
        }
      }
      commissions: {
        Row: {
          id: string
          affiliate_id: string
          order_id: string
          amount: number
          status: string
          created_at: string
        }
        Insert: {
          id?: string
          affiliate_id: string
          order_id: string
          amount: number
          status?: string
          created_at?: string
        }
        Update: {
          id?: string
          affiliate_id?: string
          order_id?: string
          amount?: number
          status?: string
          created_at?: string
        }
      }
    }
    Functions: {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      [key: string]: any
      is_admin: {
        Args: Record<string, never>
        Returns: boolean
      }
      generate_invoice_code: {
        Args: Record<string, never>
        Returns: string
      }
      cleanup_expired_orders: {
        Args: Record<string, never>
        Returns: void
      }
      get_cogs_for_period: {
        Args: { p_start: string; p_end: string }
        Returns: number
      }
      process_payment_success_complete: {
        Args: { p_order_id: string; p_gateway_ref: string; p_gateway_payload: { approved_by: string; approved_at: string }; p_idempotency_key: string }
        Returns: { success: boolean; error?: string; cashback?: { earned: number }; is_guest?: boolean; is_partial?: boolean; refund_amount?: number }
      }
      admin_refund_order: {
        Args: { p_order_id: string; p_reason: string; p_refund_items: { item_index: number; quantity: number }[] }
        Returns: { success: boolean; error?: string; is_guest?: boolean; is_partial?: boolean; refund_amount?: number }
      }
      upsert_premium_slot_from_order: {
        Args: { p_account_email: string; p_account_password: string; p_order_id: string; p_order_invoice: string; p_customer_name: string; p_customer_email: string; p_customer_phone: string; p_premium_start: string; p_premium_end: string; p_product_name: string; p_product_id: string; p_price: number }
        Returns: { success: boolean; error?: string; action?: string }
      }
      get_finance_summary: { Args: { p_start_date: string; p_end_date: string }; Returns: Record<string, unknown> }
      get_finance_profit_detail: { Args: { p_start_date: string; p_end_date: string }; Returns: Record<string, unknown> }
      get_affiliate_leaderboard: { Args: { p_limit: number }; Returns: Record<string, unknown> }
      accept_member_invite: { Args: { p_token: string }; Returns: Record<string, unknown> }
      get_active_flash_sales_optimized: { Args: { limit_count: number }; Returns: Record<string, unknown> }
      secure_approve_withdrawal: { Args: { p_withdrawal_id: string }; Returns: Record<string, unknown> }
      secure_approve_topup: { Args: { p_topup_id: string }; Returns: Record<string, unknown> }
      secure_reject_topup: { Args: { p_topup_id: string; p_reason?: string }; Returns: Record<string, unknown> }
      log_password_view: { Args: { p_account_id: string }; Returns: void }
      secure_create_withdrawal: { Args: { p_amount: number; p_method: string }; Returns: Record<string, unknown> }
      earn_coins: { Args: { p_user_id: string; p_amount: number; p_description?: string }; Returns: Record<string, unknown> }
      get_daily_profit_chart: { Args: { p_start: string; p_end: string }; Returns: Record<string, unknown> }
    }
    Enums: {
      [_ in never]: never
    }
  }
}
