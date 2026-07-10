import { supabase } from '@/lib/supabase';

// ============================================
// TYPES
// ============================================
export interface AffiliateStats {
  total_referrals: number;
  converted_referrals: number;
  conversion_rate: number;
  total_earnings: number;
  pending_earnings: number;
  paid_earnings: number;
  available_balance: number;
  referral_code: string;
}

export interface AffiliateEarning {
  id: string;
  order_id: string;
  amount: number;
  commission_rate: number;
  status: 'pending' | 'approved' | 'rejected' | 'paid';
  paid_at: string | null;
  created_at: string;
}

export interface Referral {
  id: string;
  referred_id: string | null;
  status: 'pending' | 'registered' | 'converted' | 'expired';
  referrer_earnings: number;
  converted_at: string | null;
  created_at: string;
  referred_email?: string;
  referred_name?: string;
}

export interface ReferralVisitRequest {
  referral_code: string;
  device_fingerprint: string;
  user_agent?: string;
  source_ip?: string;
}

export interface ConversionResult {
  success: boolean;
  referral_id?: string;
  error?: string;
}

// ============================================
// AFFILIATE SERVICE
// ============================================
export const AffiliateService = {
  /**
   * Get affiliate stats for user
   */
  async getStats(userId: string): Promise<AffiliateStats | null> {
    try {
      const { data, error } = await supabase.rpc('get_affiliate_stats', {
        p_user_id: userId,
      });

      if (error) {
        return null;
      }

      return data as AffiliateStats;
    } catch (err) {
      return null;
    }
  },

  /**
   * Get affiliate earnings history.
   *
   * Single batch query for invoice codes — replaces the previous N+1 pattern
   * (one orders.select per earning) called out in the database audit (DB-2).
   */
  async getEarnings(
    userId: string,
    limit = 20,
    offset = 0
  ): Promise<{ earnings: AffiliateEarning[]; total: number } | null> {
    try {
      const { data, error, count } = await supabase
        .from('affiliate_earnings')
        .select('*', { count: 'exact' })
        .eq('referrer_id', userId)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) return null;

      const earnings = (data || []) as Array<AffiliateEarning & { invoice_code?: string }>;

      // Single batch lookup of invoice_codes for all related orders.
      const orderIds = Array.from(
        new Set(earnings.map((e) => e.order_id).filter(Boolean) as string[])
      );

      let invoiceMap = new Map<string, string>();
      if (orderIds.length > 0) {
        const { data: orders } = await supabase
          .from('orders')
          .select('id, invoice_code')
          .in('id', orderIds);
        invoiceMap = new Map(
          (orders || []).map((o: any) => [o.id, o.invoice_code as string])
        );
      }

      const earningsWithDetails = earnings.map((earning) => ({
        ...earning,
        invoice_code: earning.order_id ? invoiceMap.get(earning.order_id) : undefined,
      }));

      return {
        earnings: earningsWithDetails as AffiliateEarning[],
        total: count ?? earnings.length,
      };
    } catch (err) {
      return null;
    }
  },

  /**
   * Get user's referrals
   */
  async getReferrals(userId: string): Promise<Referral[]> {
    try {
      const { data, error } = await supabase
        .from('referrals')
        .select(`
          *,
          referred:referred_id (
            email,
            name
          )
        `)
        .eq('referrer_id', userId)
        .order('created_at', { ascending: false });

      if (error) {
        return [];
      }

      return (data || []).map((r) => ({
        ...r,
        referred_email: r.referred?.email,
        referred_name: r.referred?.name,
      }));
    } catch (err) {
      return [];
    }
  },

  /**
   * Generate referral code for user
   */
  async generateReferralCode(userId: string): Promise<string | null> {
    try {
      const { data, error } = await supabase.rpc('generate_referral_code', {
        p_user_id: userId,
      });

      if (error) {
        return null;
      }

      return data;
    } catch (err) {
      return null;
    }
  },

  /**
   * Track referral visit
   */
  async trackVisit(referralCode: string, deviceFingerprint: string): Promise<boolean> {
    try {
      // Get IP and user agent from client
      const userAgent = navigator.userAgent;
      
      const { data, error } = await supabase.rpc('track_referral_visit', {
        p_referral_code: referralCode,
        p_device_fingerprint: deviceFingerprint,
        p_user_agent: userAgent,
      });

      if (error) {
        return false;
      }

      return data?.success || false;
    } catch (err) {
      return false;
    }
  },

  /**
   * Convert referral when user registers
   */
  async convertReferral(
    userId: string,
    referralCode: string,
    deviceFingerprint: string
  ): Promise<ConversionResult> {
    try {
      const { data, error } = await supabase.rpc('convert_referral', {
        p_referred_id: userId,
        p_referral_code: referralCode,
        p_device_fingerprint: deviceFingerprint,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return data as ConversionResult;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMessage };
    }
  },

  /**
   * Calculate commission for an order (admin use)
   */
  async calculateCommission(orderId: string): Promise<{ success: boolean; commission?: number; error?: string }> {
    try {
      const { data, error } = await supabase.rpc('calculate_affiliate_commission', {
        p_order_id: orderId,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return {
        success: data?.success || false,
        commission: data?.commission_amount,
        error: data?.error,
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMessage };
    }
  },

  /**
   * Approve pending commission (admin only)
   */
  async approveCommission(
    earningId: string,
    adminId: string,
    notes?: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { data, error } = await supabase.rpc('approve_affiliate_commission', {
        p_earning_id: earningId,
        p_admin_id: adminId,
        p_notes: notes,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return data as { success: boolean; error?: string };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMessage };
    }
  },

  /**
   * Get all affiliate earnings (admin view)
   */
  async getAllEarnings(
    status?: string,
    limit = 50,
    offset = 0
  ): Promise<{ earnings: Record<string, unknown>[]; total: number } | null> {
    try {
      let query = supabase
        .from('affiliate_earnings')
        .select(`
          *,
          referrer:referrer_id (id, email, name),
          order:order_id (invoice_code, final_amount)
        `, { count: 'exact' });

      if (status) {
        query = query.eq('status', status);
      }

      const { data, error, count } = await query
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) {
        return null;
      }

      return {
        earnings: data || [],
        total: count || 0,
      };
    } catch (err) {
      return null;
    }
  },

  /**
   * Request withdrawal (convert earnings to wallet)
   */
  async requestWithdrawal(userId: string, amount: number): Promise<{ success: boolean; error?: string }> {
    try {
      // Check minimum payout from settings
      const { data: minPayout } = await supabase.rpc('get_setting_number', {
        p_key: 'affiliate_min_payout',
      });

      if (amount < (minPayout || 50000)) {
        return {
          success: false,
          error: `Minimum withdrawal is ${new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0,
          }).format(minPayout || 50000)}`,
        };
      }

      // Check available earnings
      const stats = await this.getStats(userId);
      if (!stats || stats.available_balance < amount) {
        return { success: false, error: 'Insufficient balance' };
      }

      // Credit wallet
      const { error: creditError } = await supabase.rpc('credit_wallet', {
        p_user_id: userId,
        p_amount: amount,
        p_description: 'Affiliate commission withdrawal',
        p_reference_type: 'withdrawal',
      });

      if (creditError) {
        return { success: false, error: 'Failed to credit wallet' };
      }

      return { success: true };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMessage };
    }
  },

  /**
   * Get referral link
   */
  getReferralLink(referralCode: string): string {
    const baseUrl = window.location.origin;
    return `${baseUrl}?ref=${referralCode}`;
  },

  /**
   * Share referral link
   */
  async shareReferral(referralCode: string, method: 'copy' | 'whatsapp' | 'telegram'): Promise<boolean> {
    const link = this.getReferralLink(referralCode);
    const text = `Daftar di Zuxop Store dan dapatkan bonus! Gunakan link referral saya: ${link}`;

    try {
      switch (method) {
        case 'copy':
          await navigator.clipboard.writeText(text);
          return true;
        
        case 'whatsapp':
          window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
          return true;
        
        case 'telegram':
          window.open(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`, '_blank');
          return true;
        
        default:
          return false;
      }
    } catch (err) {
      return false;
    }
  },
};

export default AffiliateService;
