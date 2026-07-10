import { supabase } from '@/lib/supabase'
import type { 
  Product, 
  Order, 
  Voucher, 
  Account, 
  Profile,
  Transaction,
  AdminStats,
  ProductVariant
} from '@/lib/supabase'

// ============================================
// ADMIN SERVICE - CRUD Operations
// ============================================

// ============================================
// PRODUCTS
// ============================================
export const ProductService = {
  async getAll() {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false })
    return { data, error }
  },

  async getById(id: string) {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('id', id)
      .single()
    return { data, error }
  },

  async getBySlug(slug: string) {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('slug', slug)
      .single()
    return { data, error }
  },

  async create(product: Omit<Product, 'id' | 'created_at' | 'updated_at'>) {
    const { data, error } = await supabase
      .from('products')
      .insert(product)
      .select()
      .single()
    return { data, error }
  },

  async update(id: string, product: Partial<Product>) {
    const { data, error } = await supabase
      .from('products')
      .update(product)
      .eq('id', id)
      .select()
      .single()
    return { data, error }
  },

  async delete(id: string) {
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', id)
    return { error }
  },

  async toggleActive(id: string, isActive: boolean) {
    const { data, error } = await supabase
      .from('products')
      .update({ is_active: isActive })
      .eq('id', id)
      .select()
      .single()
    return { data, error }
  },

  async updateStock(id: string, stock: number) {
    const { data, error } = await supabase
      .from('products')
      .update({ stock })
      .eq('id', id)
      .select()
      .single()
    return { data, error }
  },
}

// ============================================
// PRODUCT VARIANTS
// ============================================
export const VariantService = {
  async getAll(productId?: string) {
    let query = supabase
      .from('product_variants')
      .select('*, products(name)')
      .order('price', { ascending: true })

    if (productId) {
      query = query.eq('product_id', productId)
    }

    const { data, error } = await query
    return { data, error }
  },

  async getById(id: string) {
    const { data, error } = await supabase
      .from('product_variants')
      .select('*, products(name)')
      .eq('id', id)
      .single()
    return { data, error }
  },

  async getByProductId(productId: string) {
    const { data, error } = await supabase
      .from('product_variants')
      .select('*')
      .eq('product_id', productId)
      .eq('is_active', true)
      .order('price', { ascending: true })
    return { data, error }
  },

  async create(variant: Omit<ProductVariant, 'id' | 'created_at' | 'updated_at'>) {
    const { data, error } = await supabase
      .from('product_variants')
      .insert(variant)
      .select()
      .single()
    return { data, error }
  },

  async update(id: string, variant: Partial<ProductVariant>) {
    const { data, error } = await supabase
      .from('product_variants')
      .update(variant)
      .eq('id', id)
      .select()
      .single()
    return { data, error }
  },

  async delete(id: string) {
    const { error } = await supabase
      .from('product_variants')
      .delete()
      .eq('id', id)
    return { error }
  },

  async toggleActive(id: string, isActive: boolean) {
    const { data, error } = await supabase
      .from('product_variants')
      .update({ is_active: isActive })
      .eq('id', id)
      .select()
      .single()
    return { data, error }
  },

  async updateStock(id: string, stock: number) {
    const { data, error } = await supabase
      .from('product_variants')
      .update({ stock })
      .eq('id', id)
      .select()
      .single()
    return { data, error }
  },
}

// ============================================
// ORDERS
// ============================================
export const OrderService = {
  async getAll(filters?: { status?: string; limit?: number }) {
    let query = supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })

    if (filters?.status) {
      query = query.eq('status', filters.status)
    }
    if (filters?.limit) {
      query = query.limit(filters.limit)
    }

    const { data, error } = await query
    return { data, error }
  },

  async getById(id: string) {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('id', id)
      .single()
    return { data, error }
  },

  async getByInvoice(invoiceCode: string) {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('invoice_code', invoiceCode)
      .single()
    return { data, error }
  },

  async updateStatus(id: string, status: Order['status'], paidAt?: string) {
    const updateData: Partial<Order> = { status }
    if (paidAt) updateData.paid_at = paidAt

    const { data, error } = await supabase
      .from('orders')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()
    return { data, error }
  },

  async markAsPaid(id: string) {
    const { data, error } = await supabase
      .from('orders')
      .update({ 
        status: 'paid', 
        paid_at: new Date().toISOString() 
      })
      .eq('id', id)
      .select()
      .single()
    return { data, error }
  },

  async cancel(id: string) {
    const { data, error } = await supabase
      .from('orders')
      .update({ status: 'cancelled' })
      .eq('id', id)
      .select()
      .single()
    return { data, error }
  },

  async delete(id: string) {
    const { error } = await supabase
      .from('orders')
      .delete()
      .eq('id', id)
    return { error }
  },
}

// ============================================
// VOUCHERS
// ============================================
export const VoucherService = {
  async getAll() {
    const { data, error } = await supabase
      .from('vouchers')
      .select('*')
      .order('created_at', { ascending: false })
    return { data, error }
  },

  async getById(id: string) {
    const { data, error } = await supabase
      .from('vouchers')
      .select('*')
      .eq('id', id)
      .single()
    return { data, error }
  },

  async getByCode(code: string) {
    const { data, error } = await supabase
      .from('vouchers')
      .select('*')
      .eq('code', code.toUpperCase())
      .single()
    return { data, error }
  },

  async create(voucher: Omit<Voucher, 'id' | 'created_at' | 'updated_at' | 'used_count'>) {
    const { data, error } = await supabase
      .from('vouchers')
      .insert({ ...voucher, code: voucher.code.toUpperCase() })
      .select()
      .single()
    return { data, error }
  },

  async update(id: string, voucher: Partial<Voucher>) {
    const { data, error } = await supabase
      .from('vouchers')
      .update(voucher)
      .eq('id', id)
      .select()
      .single()
    return { data, error }
  },

  async delete(id: string) {
    const { error } = await supabase
      .from('vouchers')
      .delete()
      .eq('id', id)
    return { error }
  },

  async toggleActive(id: string, isActive: boolean) {
    const { data, error } = await supabase
      .from('vouchers')
      .update({ is_active: isActive })
      .eq('id', id)
      .select()
      .single()
    return { data, error }
  },

  async incrementUsage(id: string) {
    const { data: voucher } = await supabase
      .from('vouchers')
      .select('used_count')
      .eq('id', id)
      .single()

    if (voucher) {
      const { data, error } = await supabase
        .from('vouchers')
        .update({ used_count: voucher.used_count + 1 })
        .eq('id', id)
        .select()
        .single()
      return { data, error }
    }
    return { data: null, error: new Error('Voucher not found') }
  },
}

// ============================================
// ACCOUNTS (for auto delivery)
// ============================================
export const AccountService = {
  async getAll(productId?: string) {
    let query = supabase
      .from('accounts')
      .select('*, products(name)')
      .order('created_at', { ascending: false })

    if (productId) {
      query = query.eq('product_id', productId)
    }

    const { data, error } = await query
    return { data, error }
  },

  async getAvailable(productId: string) {
    const { data, error } = await supabase
      .from('accounts')
      .select('*')
      .eq('product_id', productId)
      .eq('status', 'available')
      .limit(1)
      .single()
    return { data, error }
  },

  async create(account: Omit<Account, 'id' | 'created_at' | 'updated_at' | 'sold_at' | 'sold_to_order_id'>) {
    const { data, error } = await supabase
      .from('accounts')
      .insert(account)
      .select()
      .single()
    return { data, error }
  },

  async createBulk(accounts: Array<Omit<Account, 'id' | 'created_at' | 'updated_at' | 'sold_at' | 'sold_to_order_id'>>) {
    const { data, error } = await supabase
      .from('accounts')
      .insert(accounts)
      .select()
    return { data, error }
  },

  async update(id: string, account: Partial<Account>) {
    const { data, error } = await supabase
      .from('accounts')
      .update(account)
      .eq('id', id)
      .select()
      .single()
    return { data, error }
  },

  async delete(id: string) {
    const { error } = await supabase
      .from('accounts')
      .delete()
      .eq('id', id)
    return { error }
  },

  async markAsSold(id: string, orderId: string) {
    const { data, error } = await supabase
      .from('accounts')
      .update({ 
        status: 'sold', 
        sold_to_order_id: orderId,
        sold_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single()
    return { data, error }
  },

  async getStats(productId?: string) {
    let query = supabase.from('accounts').select('status', { count: 'exact' })
    
    if (productId) {
      query = query.eq('product_id', productId)
    }

    const [available, sold, reserved] = await Promise.all([
      supabase.from('accounts').select('*', { count: 'exact', head: true })
        .eq('status', 'available')
        .then(r => r.count || 0),
      supabase.from('accounts').select('*', { count: 'exact', head: true })
        .eq('status', 'sold')
        .then(r => r.count || 0),
      supabase.from('accounts').select('*', { count: 'exact', head: true })
        .eq('status', 'reserved')
        .then(r => r.count || 0),
    ])

    return { available, sold, reserved, total: available + sold + reserved }
  },
}

// ============================================
// USERS/PROFILES
// ============================================
export const UserService = {
  async getAll() {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
    return { data, error }
  },

  async getById(id: string) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', id)
      .single()
    return { data, error }
  },

  async update(id: string, profile: Partial<Profile>) {
    const { data, error } = await supabase
      .from('profiles')
      .update(profile)
      .eq('id', id)
      .select()
      .single()
    return { data, error }
  },

  async setRole(id: string, role: 'admin' | 'user') {
    const { data, error } = await supabase
      .from('profiles')
      .update({ role })
      .eq('id', id)
      .select()
      .single()
    return { data, error }
  },
}

// ============================================
// TRANSACTIONS
// ============================================
export const TransactionService = {
  async getAll(filters?: { userId?: string; status?: string; limit?: number }) {
    let query = supabase
      .from('transactions')
      .select('*')
      .order('created_at', { ascending: false })

    if (filters?.userId) {
      query = query.eq('user_id', filters.userId)
    }
    if (filters?.status) {
      query = query.eq('status', filters.status)
    }
    if (filters?.limit) {
      query = query.limit(filters.limit)
    }

    const { data, error } = await query
    return { data, error }
  },

  async create(transaction: Omit<Transaction, 'id' | 'created_at'>) {
    const { data, error } = await supabase
      .from('transactions')
      .insert(transaction)
      .select()
      .single()
    return { data, error }
  },

  async updateStatus(id: string, status: Transaction['status']) {
    const { data, error } = await supabase
      .from('transactions')
      .update({ status })
      .eq('id', id)
      .select()
      .single()
    return { data, error }
  },
}

// ============================================
// SETTINGS
// ============================================
export const SettingsService = {
  async getAll() {
    const { data, error } = await supabase
      .from('settings')
      .select('*')
    
    if (error) return { data: null, error }
    
    const settings: Record<string, string> = {}
    data?.forEach(item => {
      if (item.value) settings[item.key] = item.value
    })
    
    return { data: settings, error: null }
  },

  async get(key: string) {
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', key)
      .single()
    return { data: data?.value, error }
  },

  async set(key: string, value: string, description?: string) {
    const { data, error } = await supabase
      .from('settings')
      .upsert({ key, value, description })
      .select()
      .single()
    return { data, error }
  },

  async delete(key: string) {
    const { error } = await supabase
      .from('settings')
      .delete()
      .eq('key', key)
    return { error }
  },
}

// ============================================
// ADMIN STATS
// ============================================
export const StatsService = {
  async getDashboardStats(): Promise<{ data: AdminStats | null; error: Error | null }> {
    try {
      const { data, error } = await supabase
        .from('admin_stats')
        .select('*')
        .single()

      if (error) throw error
      return { data, error: null }
    } catch (err) {
      return { data: null, error: err as Error }
    }
  },

  async getRevenueByPeriod(startDate: string, endDate: string) {
    const { data, error } = await supabase
      .from('orders')
      .select('final_amount, created_at')
      .in('status', ['paid', 'completed'])
      .gte('created_at', startDate)
      .lte('created_at', endDate)
      .order('created_at', { ascending: true })

    return { data, error }
  },

  async getOrdersByStatus() {
    const statuses = ['pending', 'paid', 'processing', 'completed', 'cancelled', 'expired']
    const results: Record<string, number> = {}

    for (const status of statuses) {
      const { count } = await supabase
        .from('orders')
        .select('*', { count: 'exact', head: true })
        .eq('status', status)
      
      results[status] = count || 0
    }

    return results
  },
}

// ============================================
// WALLET SERVICE
// ============================================
export const WalletService = {
  async getByUserId(userId: string) {
    const { data, error } = await supabase
      .from('wallets')
      .select('*')
      .eq('user_id', userId)
      .single()
    return { data, error }
  },

  async addBalance(userId: string, amount: number, description?: string) {
    // Use secure RPC function - direct table updates are blocked by RLS
    const { data, error } = await supabase.rpc('secure_wallet_credit', {
      p_user_id: userId,
      p_amount: amount,
      p_description: description || 'Admin top-up',
      p_reference_type: 'admin_topup',
      p_reference_id: null,
    })

    if (error) return { data: null, error }
    if (!data.success) return { data: null, error: new Error(data.error) }

    return { data: { balance: data.balance, credited: data.credited }, error: null }
  },

  async deductBalance(userId: string, amount: number, description?: string) {
    // Use secure RPC function - direct table updates are blocked by RLS
    const { data, error } = await supabase.rpc('secure_wallet_debit', {
      p_user_id: userId,
      p_amount: amount,
      p_description: description || 'Admin deduction',
      p_reference_type: 'admin_deduction',
      p_reference_id: null,
    })

    if (error) return { data: null, error }
    if (!data.success) return { data: null, error: new Error(data.error) }

    return { data: { balance: data.balance, debited: data.debited }, error: null }
  },

  async getTransactions(userId: string, limit = 50) {
    const { data, error } = await supabase
      .from('wallet_transactions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit)
    return { data, error }
  },
}
