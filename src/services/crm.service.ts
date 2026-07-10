import { supabase } from '@/lib/supabase';

// ============================================
// TYPES
// ============================================
export type CrmSegment = 'vip' | 'regular' | 'at_risk' | 'churned' | 'new';

export interface CrmCustomer {
  id: string;
  email: string;
  name: string;
  phone?: string;
  avatarUrl?: string;
  crmTags: string[];
  crmNotes: string | null;
  crmSegment: CrmSegment;
  lifetimeValue: number;
  totalOrders: number;
  lastOrderAt: string | null;
  firstOrderAt: string | null;
  avgOrderValue: number;
  loyaltyTier: string;
  totalCoinsEarned: number;
  currentStreak: number;
  createdAt: string;
  // RFM & Health
  rfmRecencyScore: number;
  rfmFrequencyScore: number;
  rfmMonetaryScore: number;
  rfmTotalScore: number;
  healthScore: number;
  lastActiveAt: string | null;
  totalTickets: number;
  openTickets: number;
}

export interface CrmInteraction {
  id: string;
  userId: string;
  adminId: string | null;
  adminName?: string;
  type: 'note' | 'email' | 'whatsapp' | 'call' | 'tag_change' | 'segment_change' | 'ticket' | 'order';
  content: string | null;
  metadata: Record<string, any>;
  createdAt: string;
}

export interface CrmStats {
  totalCustomers: number;
  vipCount: number;
  atRiskCount: number;
  churnedCount: number;
  newThisMonth: number;
  avgLifetimeValue: number;
  totalRevenue: number;
  avgOrdersPerCustomer: number;
  activeLast7Days: number;
  activeLast30Days: number;
  totalWalletBalance: number;
  totalAffiliators: number;
  totalSpending: number;
}

export interface CrmTask {
  id: string;
  userId: string;
  assignedTo: string | null;
  title: string;
  description: string | null;
  type: 'follow_up' | 'call' | 'email' | 'whatsapp' | 'review' | 'other';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  dueDate: string | null;
  completedAt: string | null;
  createdAt: string;
  customerName?: string;
  customerEmail?: string;
}

export interface CrmTemplate {
  id: string;
  name: string;
  type: 'email' | 'whatsapp' | 'notification';
  subject: string | null;
  body: string;
  variables: string[];
  category: string;
  isActive: boolean;
  usageCount: number;
  createdAt: string;
}

export interface CrmAutomationRule {
  id: string;
  name: string;
  description: string | null;
  triggerType: string;
  conditions: Record<string, any>;
  actionType: string;
  actionConfig: Record<string, any>;
  isActive: boolean;
  lastRunAt: string | null;
  runCount: number;
  createdAt: string;
}

export interface CrmCampaign {
  id: string;
  name: string;
  type: 'email' | 'whatsapp' | 'notification';
  templateId: string | null;
  segmentFilter: Record<string, any>;
  status: 'draft' | 'scheduled' | 'sending' | 'completed' | 'cancelled';
  scheduledAt: string | null;
  sentAt: string | null;
  totalRecipients: number;
  sentCount: number;
  openedCount: number;
  clickedCount: number;
  createdAt: string;
}

export interface CustomerOrder {
  id: string;
  invoice_code: string;
  final_amount: number;
  status: string;
  created_at: string;
  items: any[];
  payment_gateway: string | null;
}

export interface SegmentDistribution {
  segment: string;
  count: number;
}

export interface RevenueBySegment {
  segment: string;
  total_revenue: number;
  avg_revenue: number;
  customer_count: number;
}

export interface CustomerGrowth {
  month: string;
  new_customers: number;
  cumulative: number;
}

// ============================================
// SERVICE
// ============================================
export const CrmService = {
  /**
   * Get customers with CRM data (with pagination)
   */
  async getCustomers(filters?: {
    segment?: CrmSegment;
    tag?: string;
    search?: string;
    sortBy?: 'lifetime_value' | 'total_orders' | 'last_order_at' | 'created_at' | 'health_score' | 'rfm_total_score';
    sortOrder?: 'asc' | 'desc';
    limit?: number;
    offset?: number;
    minLtv?: number;
    maxLtv?: number;
    minOrders?: number;
    maxOrders?: number;
    loyaltyTier?: string;
    healthScoreMin?: number;
    healthScoreMax?: number;
    lastActiveDays?: number;
  }): Promise<{ customers: CrmCustomer[]; total: number }> {
    let query = supabase
      .from('profiles')
      .select('*', { count: 'exact' })
      .eq('role', 'user');

    if (filters?.segment) query = query.eq('crm_segment', filters.segment);
    if (filters?.tag) query = query.contains('crm_tags', [filters.tag]);
    if (filters?.search) {
      query = query.or(`name.ilike.%${filters.search}%,email.ilike.%${filters.search}%,phone.ilike.%${filters.search}%`);
    }
    if (filters?.minLtv) query = query.gte('lifetime_value', filters.minLtv);
    if (filters?.maxLtv) query = query.lte('lifetime_value', filters.maxLtv);
    if (filters?.minOrders) query = query.gte('total_orders', filters.minOrders);
    if (filters?.maxOrders) query = query.lte('total_orders', filters.maxOrders);
    if (filters?.loyaltyTier) query = query.eq('loyalty_tier', filters.loyaltyTier);
    if (filters?.healthScoreMin) query = query.gte('health_score', filters.healthScoreMin);
    if (filters?.healthScoreMax) query = query.lte('health_score', filters.healthScoreMax);
    if (filters?.lastActiveDays) {
      const since = new Date(Date.now() - filters.lastActiveDays * 24 * 60 * 60 * 1000).toISOString();
      query = query.gte('last_active_at', since);
    }

    const sortBy = filters?.sortBy || 'created_at';
    const sortOrder = filters?.sortOrder === 'asc';
    query = query.order(sortBy, { ascending: sortOrder });

    const limit = filters?.limit || 20;
    const offset = filters?.offset || 0;
    query = query.range(offset, offset + limit - 1);

    const { data, count, error } = await query;
    if (error) throw new Error(error.message);

    return {
      customers: (data || []).map(this.mapCustomer),
      total: count || 0,
    };
  },

  /**
   * Get single customer detail
   */
  async getCustomerDetail(userId: string): Promise<CrmCustomer | null> {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (!data) return null;
    return this.mapCustomer(data);
  },

  /**
   * Get customer orders - direct query (no RPC dependency)
   */
  async getCustomerOrders(userId: string, limit = 20): Promise<CustomerOrder[]> {
    // First get customer email for matching guest orders too
    const { data: profile } = await supabase
      .from('profiles')
      .select('email')
      .eq('id', userId)
      .single();

    let query = supabase
      .from('orders')
      .select('id, invoice_code, final_amount, status, created_at, items, payment_gateway')
      .order('created_at', { ascending: false })
      .limit(limit);

    // Match by user_id OR customer_email (to catch guest orders)
    if (profile?.email) {
      query = query.or(`user_id.eq.${userId},customer_email.eq.${profile.email}`);
    } else {
      query = query.eq('user_id', userId);
    }

    const { data: orders, error } = await query;

    if (error) {
      console.error('[CRM] getCustomerOrders error:', error.message);
      return [];
    }
    return orders || [];
  },

  /**
   * Get customer wallet info
   */
  async getCustomerWallet(userId: string): Promise<{ balance: number; totalTopups: number; totalSpent: number }> {
    // Get wallet balance from wallets table
    const { data: wallet } = await supabase
      .from('wallets')
      .select('balance')
      .eq('user_id', userId)
      .single();

    // Get total approved topups
    const { data: topups } = await supabase
      .from('wallet_topups')
      .select('amount')
      .eq('user_id', userId)
      .eq('status', 'approved');

    const totalTopups = (topups || []).reduce((sum: number, t: any) => sum + (t.amount || 0), 0);
    const balance = wallet?.balance || 0;

    return {
      balance,
      totalTopups,
      totalSpent: totalTopups - balance,
    };
  },

  /**
   * Get customer interactions (combines crm_interactions + orders + wallet_transactions + nokos_orders)
   */
  async getInteractions(userId: string, limit = 50): Promise<CrmInteraction[]> {
    try {
      const results: CrmInteraction[] = [];

      // 1. CRM interactions (admin notes, tag changes, etc.)
      const { data: crmData } = await supabase
        .from('crm_interactions')
        .select('*, admin:profiles!crm_interactions_admin_id_fkey(name)')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(20);

      if (crmData) {
        results.push(...crmData.map((i: any) => ({
          id: i.id,
          userId: i.user_id,
          adminId: i.admin_id,
          adminName: i.admin?.name,
          type: i.type as CrmInteraction['type'],
          content: i.content,
          metadata: i.metadata || {},
          createdAt: i.created_at,
        })));
      }

      // 2. Orders as activity
      const { data: ordersData } = await supabase
        .from('orders')
        .select('id, invoice_code, final_amount, status, created_at, items')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(15);

      if (ordersData) {
        results.push(...ordersData.map((o: any) => ({
          id: `order-${o.id}`,
          userId,
          adminId: null,
          type: 'order' as CrmInteraction['type'],
          content: `Order #${o.invoice_code} — Rp ${(o.final_amount || 0).toLocaleString()} (${o.status})`,
          metadata: { order_id: o.id, invoice_code: o.invoice_code, amount: o.final_amount, status: o.status },
          createdAt: o.created_at,
        })));
      }

      // 3. Wallet transactions as activity
      const { data: walletData } = await supabase
        .from('wallet_transactions')
        .select('id, type, amount, description, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(15);

      if (walletData) {
        const walletTypeMap: Record<string, string> = {
          topup: '💳 Top Up',
          purchase: '🛒 Pembelian',
          refund: '💰 Refund',
          commission: '🤝 Komisi',
          credit: '➕ Credit',
          debit: '➖ Debit',
        };
        results.push(...walletData.map((w: any) => ({
          id: `wallet-${w.id}`,
          userId,
          adminId: null,
          type: 'note' as CrmInteraction['type'],
          content: `${walletTypeMap[w.type] || w.type}: Rp ${Math.abs(w.amount || 0).toLocaleString()} — ${w.description || ''}`,
          metadata: { wallet_tx_id: w.id, tx_type: w.type, amount: w.amount },
          createdAt: w.created_at,
        })));
      }

      // 4. Nokos orders as activity
      const { data: nokosData } = await supabase
        .from('nokos_orders')
        .select('id, service, country, status, price_idr, otp, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(10);

      if (nokosData) {
        results.push(...nokosData.map((n: any) => ({
          id: `nokos-${n.id}`,
          userId,
          adminId: null,
          type: 'order' as CrmInteraction['type'],
          content: `Nokos ${n.service} (${n.country}) — Rp ${(n.price_idr || 0).toLocaleString()} [${n.status}]${n.otp ? ' ✅ OTP received' : ''}`,
          metadata: { nokos_order_id: n.id, service: n.service, country: n.country, status: n.status },
          createdAt: n.created_at,
        })));
      }

      // Sort all by date descending and limit
      results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return results.slice(0, limit);
    } catch (e) {
      console.error('[CRM] getInteractions exception:', e);
      return [];
    }
  },

  /**
   * Add interaction/note
   */
  async addInteraction(
    userId: string,
    type: CrmInteraction['type'],
    content: string,
    metadata?: Record<string, any>
  ): Promise<{ success: boolean }> {
    const admin = (await supabase.auth.getUser()).data.user;
    const { error } = await supabase.from('crm_interactions').insert({
      user_id: userId,
      admin_id: admin?.id,
      type,
      content,
      metadata: metadata || {},
    });

    return { success: !error };
  },

  /**
   * Update customer segment
   */
  async updateSegment(userId: string, segment: CrmSegment): Promise<{ success: boolean }> {
    const admin = (await supabase.auth.getUser()).data.user;

    const { error } = await supabase
      .from('profiles')
      .update({ crm_segment: segment })
      .eq('id', userId);

    if (!error) {
      await supabase.from('crm_interactions').insert({
        user_id: userId,
        admin_id: admin?.id,
        type: 'segment_change',
        content: `Segment changed to ${segment}`,
        metadata: { new_segment: segment },
      });
    }

    return { success: !error };
  },

  /**
   * Update customer tags
   */
  async updateTags(userId: string, tags: string[]): Promise<{ success: boolean }> {
    const admin = (await supabase.auth.getUser()).data.user;

    const { error } = await supabase
      .from('profiles')
      .update({ crm_tags: tags })
      .eq('id', userId);

    if (!error) {
      await supabase.from('crm_interactions').insert({
        user_id: userId,
        admin_id: admin?.id,
        type: 'tag_change',
        content: `Tags updated: ${tags.join(', ')}`,
        metadata: { tags },
      });
    }

    return { success: !error };
  },

  /**
   * Update CRM notes
   */
  async updateNotes(userId: string, notes: string): Promise<{ success: boolean }> {
    const { error } = await supabase
      .from('profiles')
      .update({ crm_notes: notes })
      .eq('id', userId);

    return { success: !error };
  },

  /**
   * Get CRM dashboard stats (with RPC fallback)
   */
  async getStats(): Promise<CrmStats> {
    // Try RPC first (SECURITY DEFINER = bypasses RLS)
    const { data, error } = await supabase.rpc('get_crm_stats');

    if (!error && data) {
      return {
        totalCustomers: data.total_customers || 0,
        vipCount: data.vip_count || 0,
        atRiskCount: data.at_risk_count || 0,
        churnedCount: data.churned_count || 0,
        newThisMonth: data.new_this_month || 0,
        avgLifetimeValue: parseFloat(data.avg_lifetime_value) || 0,
        totalRevenue: parseFloat(data.total_revenue) || 0,
        avgOrdersPerCustomer: parseFloat(data.avg_orders_per_customer) || 0,
        activeLast7Days: data.active_last_7_days || 0,
        activeLast30Days: data.active_last_30_days || 0,
        totalWalletBalance: parseFloat(data.total_wallet_balance) || 0,
        totalAffiliators: data.total_affiliators || 0,
        totalSpending: parseFloat(data.total_spending) || 0,
      };
    }

    console.warn('[CRM] RPC get_crm_stats failed, using fallback:', error?.message);

    // Fallback: manual queries (admin RLS should allow these)
    const results = await Promise.allSettled([
      supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'user'),
      supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('crm_segment', 'vip'),
      supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('crm_segment', 'at_risk'),
      supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('crm_segment', 'churned'),
      supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'user').gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()),
      supabase.from('profiles').select('lifetime_value').eq('role', 'user').gt('lifetime_value', 0).limit(1000),
      supabase.from('wallets').select('balance').limit(5000),
      supabase.from('vouchers').select('affiliate_user_id').not('affiliate_user_id', 'is', null).limit(5000),
      supabase.from('wallet_transactions').select('amount').in('type', ['purchase', 'debit']).limit(5000),
    ]);

    const getVal = (idx: number) => results[idx].status === 'fulfilled' ? (results[idx] as any).value : { data: null, count: 0 };

    const totalRes = getVal(0);
    const vipRes = getVal(1);
    const atRiskRes = getVal(2);
    const churnedRes = getVal(3);
    const newRes = getVal(4);
    const ltvRes = getVal(5);
    const walletRes = getVal(6);
    const affiliateRes = getVal(7);
    const spendingRes = getVal(8);

    const ltvValues = (ltvRes.data || []).map((p: any) => parseFloat(p.lifetime_value) || 0);
    const avgLtv = ltvValues.length > 0 ? ltvValues.reduce((a: number, b: number) => a + b, 0) / ltvValues.length : 0;
    const totalRevenue = ltvValues.reduce((a: number, b: number) => a + b, 0);
    const totalWalletBalance = (walletRes.data || []).reduce((sum: number, w: any) => sum + (parseFloat(w.balance) || 0), 0);
    const uniqueAffiliators = new Set((affiliateRes.data || []).map((v: any) => v.affiliate_user_id)).size;
    const totalSpending = (spendingRes.data || []).reduce((sum: number, t: any) => sum + Math.abs(parseFloat(t.amount) || 0), 0);

    return {
      totalCustomers: totalRes.count || 0,
      vipCount: vipRes.count || 0,
      atRiskCount: atRiskRes.count || 0,
      churnedCount: churnedRes.count || 0,
      newThisMonth: newRes.count || 0,
      avgLifetimeValue: avgLtv,
      totalRevenue,
      avgOrdersPerCustomer: 0,
      activeLast7Days: 0,
      activeLast30Days: 0,
      totalWalletBalance,
      totalAffiliators: uniqueAffiliators,
      totalSpending,
    };
  },

  /**
   * Run auto-segmentation
   */
  async runAutoSegment(): Promise<{ success: boolean; updated: number }> {
    const { data, error } = await supabase.rpc('crm_auto_segment');
    if (error) {
      console.error('[CRM] runAutoSegment error:', error.message);
      return { success: false, updated: 0 };
    }
    return { success: true, updated: data?.updated || 0 };
  },

  /**
   * Calculate RFM scores
   */
  async calculateRfm(): Promise<{ success: boolean }> {
    const { error } = await supabase.rpc('crm_calculate_rfm');
    if (error) console.error('[CRM] calculateRfm error:', error.message);
    return { success: !error };
  },

  /**
   * Recalculate all user stats (lifetime_value, total_orders from orders + nokos)
   */
  async recalculateAllStats(): Promise<{ success: boolean; updated: number }> {
    const { data, error } = await supabase.rpc('crm_recalculate_user_stats');
    if (error) {
      console.error('[CRM] recalculateAllStats error:', error.message);
      return { success: false, updated: 0 };
    }
    return { success: true, updated: data?.updated || 0 };
  },

  /**
   * Get segment distribution for charts
   */
  async getSegmentDistribution(): Promise<SegmentDistribution[]> {
    // Try RPC first
    const { data, error } = await supabase.rpc('crm_segment_distribution');
    if (!error && data) return data;

    // Fallback: manual query
    const segments: CrmSegment[] = ['vip', 'regular', 'at_risk', 'churned', 'new'];
    const results: SegmentDistribution[] = [];
    for (const seg of segments) {
      const { count } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'user')
        .eq('crm_segment', seg);
      if (count && count > 0) {
        results.push({ segment: seg, count });
      }
    }
    return results;
  },

  /**
   * Get revenue by segment
   */
  async getRevenueBySegment(): Promise<RevenueBySegment[]> {
    const { data, error } = await supabase.rpc('crm_revenue_by_segment');
    if (!error && data) return data;

    // Fallback: manual aggregation
    const segments: CrmSegment[] = ['vip', 'regular', 'at_risk', 'churned', 'new'];
    const results: RevenueBySegment[] = [];
    for (const seg of segments) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('lifetime_value')
        .eq('role', 'user')
        .eq('crm_segment', seg);
      if (profiles && profiles.length > 0) {
        const values = profiles.map((p: any) => parseFloat(p.lifetime_value) || 0);
        const total = values.reduce((a: number, b: number) => a + b, 0);
        results.push({
          segment: seg,
          total_revenue: total,
          avg_revenue: total / values.length,
          customer_count: values.length,
        });
      }
    }
    return results;
  },

  /**
   * Get customer growth trend
   */
  async getCustomerGrowth(): Promise<CustomerGrowth[]> {
    const { data, error } = await supabase.rpc('crm_customer_growth');
    if (!error && data) return data;

    // Fallback: manual query last 12 months
    const results: CustomerGrowth[] = [];
    const now = new Date();
    let cumulative = 0;
    for (let i = 11; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const { count } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'user')
        .gte('created_at', start.toISOString())
        .lt('created_at', end.toISOString());
      cumulative += (count || 0);
      results.push({
        month: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`,
        new_customers: count || 0,
        cumulative,
      });
    }
    return results;
  },

  // ============================================
  // TASKS
  // ============================================
  async getTasks(filters?: { status?: string; userId?: string; limit?: number }): Promise<CrmTask[]> {
    try {
      let query = supabase
        .from('crm_tasks')
        .select('*, customer:profiles!crm_tasks_user_id_fkey(name, email)')
        .order('due_date', { ascending: true, nullsFirst: false });

      if (filters?.status && filters.status !== 'all') query = query.eq('status', filters.status);
      if (filters?.userId) query = query.eq('user_id', filters.userId);
      query = query.limit(filters?.limit || 50);

      const { data, error } = await query;
      if (error) {
        console.error('[CRM] getTasks error:', error.message);
        return [];
      }
      return (data || []).map((t: any) => ({
        id: t.id,
        userId: t.user_id,
        assignedTo: t.assigned_to,
        title: t.title,
        description: t.description,
        type: t.type,
        priority: t.priority,
        status: t.status,
        dueDate: t.due_date,
        completedAt: t.completed_at,
        createdAt: t.created_at,
        customerName: t.customer?.name,
        customerEmail: t.customer?.email,
      }));
    } catch (e) {
      console.error('[CRM] getTasks exception:', e);
      return [];
    }
  },

  async createTask(task: {
    userId: string;
    title: string;
    description?: string;
    type?: string;
    priority?: string;
    dueDate?: string;
  }): Promise<{ success: boolean }> {
    try {
      const admin = (await supabase.auth.getUser()).data.user;
      const { error } = await supabase.from('crm_tasks').insert({
        user_id: task.userId,
        assigned_to: admin?.id,
        title: task.title,
        description: task.description || null,
        type: task.type || 'follow_up',
        priority: task.priority || 'medium',
        due_date: task.dueDate || null,
      });
      if (error) console.error('[CRM] createTask error:', error.message);
      return { success: !error };
    } catch (e) {
      console.error('[CRM] createTask exception:', e);
      return { success: false };
    }
  },

  async updateTaskStatus(taskId: string, status: string): Promise<{ success: boolean }> {
    try {
      const update: any = { status };
      if (status === 'completed') update.completed_at = new Date().toISOString();
      const { error } = await supabase.from('crm_tasks').update(update).eq('id', taskId);
      if (error) console.error('[CRM] updateTaskStatus error:', error.message);
      return { success: !error };
    } catch (e) {
      return { success: false };
    }
  },

  // ============================================
  // TEMPLATES
  // ============================================
  async getTemplates(): Promise<CrmTemplate[]> {
    try {
      const { data, error } = await supabase
        .from('crm_templates')
        .select('*')
        .order('category', { ascending: true });

      if (error) {
        console.error('[CRM] getTemplates error:', error.message);
        return [];
      }

      return (data || []).map((t: any) => ({
        id: t.id,
        name: t.name,
        type: t.type,
        subject: t.subject,
        body: t.body,
        variables: t.variables || [],
        category: t.category,
        isActive: t.is_active,
        usageCount: t.usage_count,
        createdAt: t.created_at,
      }));
    } catch (e) {
      console.error('[CRM] getTemplates exception:', e);
      return [];
    }
  },

  async createTemplate(template: {
    name: string;
    type: string;
    subject?: string;
    body: string;
    variables?: string[];
    category?: string;
  }): Promise<{ success: boolean }> {
    try {
      const { error } = await supabase.from('crm_templates').insert({
        name: template.name,
        type: template.type,
        subject: template.subject || null,
        body: template.body,
        variables: template.variables || [],
        category: template.category || 'general',
      });
      if (error) console.error('[CRM] createTemplate error:', error.message);
      return { success: !error };
    } catch (e) {
      return { success: false };
    }
  },

  async updateTemplate(id: string, updates: Partial<CrmTemplate>): Promise<{ success: boolean }> {
    try {
      const { error } = await supabase.from('crm_templates').update({
        name: updates.name,
        type: updates.type,
        subject: updates.subject,
        body: updates.body,
        variables: updates.variables,
        category: updates.category,
        is_active: updates.isActive,
      }).eq('id', id);
      return { success: !error };
    } catch (e) {
      return { success: false };
    }
  },

  async deleteTemplate(id: string): Promise<{ success: boolean }> {
    try {
      const { error } = await supabase.from('crm_templates').delete().eq('id', id);
      return { success: !error };
    } catch (e) {
      return { success: false };
    }
  },

  // ============================================
  // AUTOMATION RULES
  // ============================================
  async getAutomationRules(): Promise<CrmAutomationRule[]> {
    try {
      const { data, error } = await supabase
        .from('crm_automation_rules')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('[CRM] getAutomationRules error:', error.message);
        return [];
      }

      return (data || []).map((r: any) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        triggerType: r.trigger_type,
        conditions: r.conditions || {},
        actionType: r.action_type,
        actionConfig: r.action_config || {},
        isActive: r.is_active,
        lastRunAt: r.last_run_at,
        runCount: r.run_count,
        createdAt: r.created_at,
      }));
    } catch (e) {
      console.error('[CRM] getAutomationRules exception:', e);
      return [];
    }
  },

  async toggleAutomationRule(id: string, isActive: boolean): Promise<{ success: boolean }> {
    try {
      const { error } = await supabase
        .from('crm_automation_rules')
        .update({ is_active: isActive })
        .eq('id', id);
      return { success: !error };
    } catch (e) {
      return { success: false };
    }
  },

  // ============================================
  // BULK ACTIONS
  // ============================================
  async bulkUpdateSegment(userIds: string[], segment: CrmSegment): Promise<{ success: boolean; count: number }> {
    const admin = (await supabase.auth.getUser()).data.user;
    const { error } = await supabase
      .from('profiles')
      .update({ crm_segment: segment })
      .in('id', userIds);

    if (!error) {
      // Log interactions
      const interactions = userIds.map(uid => ({
        user_id: uid,
        admin_id: admin?.id,
        type: 'segment_change' as const,
        content: `Bulk segment change to ${segment}`,
        metadata: { new_segment: segment, bulk: true },
      }));
      await supabase.from('crm_interactions').insert(interactions);
    }

    return { success: !error, count: userIds.length };
  },

  async bulkAddTag(userIds: string[], tag: string): Promise<{ success: boolean; count: number }> {
    // Need to update each individually since we're appending to array
    let successCount = 0;
    for (const uid of userIds) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('crm_tags')
        .eq('id', uid)
        .single();

      const currentTags = profile?.crm_tags || [];
      if (!currentTags.includes(tag)) {
        const { error } = await supabase
          .from('profiles')
          .update({ crm_tags: [...currentTags, tag] })
          .eq('id', uid);
        if (!error) successCount++;
      }
    }
    return { success: true, count: successCount };
  },

  async exportCustomers(filters?: any): Promise<CrmCustomer[]> {
    const { customers } = await this.getCustomers({ ...filters, limit: 10000 });
    return customers;
  },

  // ============================================
  // NOTIFICATIONS
  // ============================================

  /**
   * Send in-app notification to specific user IDs
   */
  async sendNotifications(params: {
    userIds: string[];
    title: string;
    body: string;
    type?: string;
    link?: string;
    metadata?: Record<string, any>;
  }): Promise<{ success: boolean; sent: number; failed: number }> {
    const { userIds, title, body, type = 'admin_broadcast', link = null, metadata = {} } = params;

    if (userIds.length === 0) return { success: true, sent: 0, failed: 0 };

    const rows = userIds.map((uid) => ({
      user_id: uid,
      type,
      title,
      body,
      link,
      metadata,
      is_read: false,
    }));

    // Insert in batches of 500 to avoid payload limits
    const BATCH = 500;
    let sent = 0;
    let failed = 0;
    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH);
      const { error } = await supabase.from('notifications').insert(batch);
      if (error) {
        console.error('[CRM] sendNotifications batch error:', error.message);
        failed += batch.length;
      } else {
        sent += batch.length;
      }
    }

    return { success: failed === 0, sent, failed };
  },

  /**
   * Get all user IDs (for bulk-all send)
   */
  async getAllUserIds(filters?: {
    segment?: CrmSegment;
    search?: string;
  }): Promise<string[]> {
    let query = supabase.from('profiles').select('id').eq('role', 'user');
    if (filters?.segment) query = query.eq('crm_segment', filters.segment);
    if (filters?.search) {
      query = query.or(`name.ilike.%${filters.search}%,email.ilike.%${filters.search}%`);
    }
    const { data, error } = await query;
    if (error) {
      console.error('[CRM] getAllUserIds error:', error.message);
      return [];
    }
    return (data || []).map((p: any) => p.id);
  },

  // ============================================
  // CAMPAIGNS
  // ============================================
  async getCampaigns(): Promise<CrmCampaign[]> {
    try {
      const { data, error } = await supabase
        .from('crm_campaigns')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('[CRM] getCampaigns error:', error.message);
        return [];
      }

      return (data || []).map((c: any) => ({
        id: c.id,
        name: c.name,
        type: c.type,
        templateId: c.template_id,
        segmentFilter: c.segment_filter || {},
        status: c.status,
        scheduledAt: c.scheduled_at,
        sentAt: c.sent_at,
        totalRecipients: c.total_recipients,
        sentCount: c.sent_count,
        openedCount: c.opened_count,
        clickedCount: c.clicked_count,
        createdAt: c.created_at,
      }));
    } catch (e) {
      return [];
    }
  },

  async createCampaign(campaign: {
    name: string;
    type: string;
    templateId?: string;
    segmentFilter?: Record<string, any>;
  }): Promise<{ success: boolean }> {
    try {
      const admin = (await supabase.auth.getUser()).data.user;
      const { error } = await supabase.from('crm_campaigns').insert({
        name: campaign.name,
        type: campaign.type,
        template_id: campaign.templateId || null,
        segment_filter: campaign.segmentFilter || {},
        created_by: admin?.id,
      });
      return { success: !error };
    } catch (e) {
      return { success: false };
    }
  },

  // Helper
  mapCustomer(p: any): CrmCustomer {
    return {
      id: p.id,
      email: p.email,
      name: p.name || p.email?.split('@')[0],
      phone: p.phone,
      avatarUrl: p.avatar_url,
      crmTags: p.crm_tags || [],
      crmNotes: p.crm_notes,
      crmSegment: p.crm_segment || 'regular',
      lifetimeValue: parseFloat(p.lifetime_value) || 0,
      totalOrders: p.total_orders || 0,
      lastOrderAt: p.last_order_at,
      firstOrderAt: p.first_order_at,
      avgOrderValue: parseFloat(p.avg_order_value) || 0,
      loyaltyTier: p.loyalty_tier || 'bronze',
      totalCoinsEarned: p.total_coins_earned || 0,
      currentStreak: p.current_streak || 0,
      createdAt: p.created_at,
      rfmRecencyScore: p.rfm_recency_score || 0,
      rfmFrequencyScore: p.rfm_frequency_score || 0,
      rfmMonetaryScore: p.rfm_monetary_score || 0,
      rfmTotalScore: p.rfm_total_score || 0,
      healthScore: p.health_score || 50,
      lastActiveAt: p.last_active_at,
      totalTickets: p.total_tickets || 0,
      openTickets: p.open_tickets || 0,
    };
  },
};

export default CrmService;
