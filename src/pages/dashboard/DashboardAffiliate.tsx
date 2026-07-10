import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth';
import { formatPrice } from '@/data/products';
import { useTranslation } from 'react-i18next';
import {
  Wallet,
  TrendingUp,
  ShoppingBag,
  Copy,
  Check,
  Loader2,
  Share2,
  Gift,
  ExternalLink,
  Sparkles,
  Zap,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';
import { toast } from 'sonner';

interface Commission {
  id: string;
  voucher_code: string;
  order_id: string;
  order_amount: number;
  commission_percent: number;
  amount: number;
  status: string;
  created_at: string;
}

interface AffiliateVoucher {
  id: string;
  code: string;
  discount_value: number;
  commission_percent: number;
  used_count: number;
  is_active: boolean;
}

interface AffiliateStats {
  totalEarnings: number;
  pendingEarnings: number;
  paidEarnings: number;
  totalOrders: number;
}

const CODE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export default function DashboardAffiliate() {
  const { user, profile } = useAuth();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [voucher, setVoucher] = useState<AffiliateVoucher | null>(null);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [stats, setStats] = useState<AffiliateStats>({
    totalEarnings: 0,
    pendingEarnings: 0,
    paidEarnings: 0,
    totalOrders: 0,
  });
  const [copied, setCopied] = useState(false);
  
  // Activation state
  const [customCode, setCustomCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [activating, setActivating] = useState(false);

  useEffect(() => {
    if (user) {
      fetchAffiliateData();

      // Poll every 60s but skip when tab is hidden (commissions rarely change)
      const interval = setInterval(() => {
        if (document.visibilityState !== 'visible') return;
        fetchAffiliateData();
      }, 60_000);

      return () => clearInterval(interval);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const fetchAffiliateData = async () => {
    if (!user) return;

    try {
      setLoading(true);

      // Fetch user's affiliate voucher
      const { data: voucherData } = await (supabase
        .from('vouchers') as any)
        .select('*')
        .eq('affiliate_user_id', user.id)
        .maybeSingle();

      if (voucherData) {
        setVoucher(voucherData);

        // Fetch commissions
        const { data: commissionsData } = await (supabase
          .from('commissions') as any)
          .select('*')
          .eq('voucher_code', voucherData.code)
          .order('created_at', { ascending: false });

        const commissionList = commissionsData || [];
        setCommissions(commissionList);

        // Calculate stats
        const totalEarnings = commissionList
          .filter(c => c.status === 'approved' || c.status === 'paid')
          .reduce((sum, c) => sum + c.amount, 0);
        const pendingEarnings = commissionList
          .filter(c => c.status === 'pending')
          .reduce((sum, c) => sum + c.amount, 0);
        const paidEarnings = commissionList
          .filter(c => c.status === 'paid')
          .reduce((sum, c) => sum + c.amount, 0);

        setStats({
          totalEarnings,
          pendingEarnings,
          paidEarnings,
          totalOrders: commissionList.length,
        });
      }
    } catch (error) {
      console.error('Error fetching affiliate data:', error);
    } finally {
      setLoading(false);
    }
  };

  const copyAffiliateCode = () => {
    if (voucher) {
      navigator.clipboard.writeText(voucher.code);
      setCopied(true);
      toast.success(t('dashboardAffiliate.codeCopied'));
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const copyAffiliateLink = () => {
    if (voucher) {
      const link = `${window.location.origin}?ref=${voucher.code}`;
      navigator.clipboard.writeText(link);
      toast.success(t('dashboardAffiliate.linkCopied'));
    }
  };

  const validateCode = (code: string): { valid: boolean; error?: string } => {
    if (!code) return { valid: true };
    if (code.length < 4) return { valid: false, error: t('dashboardAffiliate.codeMinLength') };
    if (code.length > 10) return { valid: false, error: t('dashboardAffiliate.codeMaxLength') };
    if (!/^[A-Z0-9]+$/.test(code)) return { valid: false, error: t('dashboardAffiliate.codeAlphanumeric') };
    return { valid: true };
  };

  const handleCodeChange = (value: string) => {
    const upperValue = value.toUpperCase().replace(/\s/g, '');
    setCustomCode(upperValue);
    const validation = validateCode(upperValue);
    setCodeError(validation.valid ? '' : validation.error || '');
  };

  const generateCode = (): string => {
    let result = 'ZXP';
    for (let i = 0; i < 4; i++) {
      result += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
    }
    return result;
  };

  const handleActivate = async () => {
    if (!user) return;

    setActivating(true);
    setCodeError('');

    try {
      let finalCode = customCode.trim().toUpperCase();

      // Generate code if not provided
      if (!finalCode) {
        finalCode = generateCode();
      }

      // Validate
      const validation = validateCode(finalCode);
      if (!validation.valid) {
        setCodeError(validation.error || t('validation.invalidFormat'));
        setActivating(false);
        return;
      }

      // Check if code already taken by another user
      const { data: existing } = await supabase
        .from('vouchers')
        .select('id, affiliate_user_id')
        .eq('code', finalCode)
        .maybeSingle();

      if (existing) {
        if (existing.affiliate_user_id && existing.affiliate_user_id !== user.id) {
          setCodeError(t('dashboardAffiliate.codeAlreadyUsed'));
          setActivating(false);
          return;
        }
        // Voucher exists but unowned — claim it
        const { error: updateError } = await (supabase
          .from('vouchers') as any)
          .update({ affiliate_user_id: user.id, is_active: true })
          .eq('id', existing.id);
        if (updateError) {
          console.error('Voucher claim error:', updateError);
          setCodeError(`${t('dashboardAffiliate.createFailed')}: ${updateError.message}`);
          setActivating(false);
          return;
        }
      } else {
        // Create new voucher with all required fields
        // User gets 3% discount, Affiliator gets 5% commission
        const { error: voucherError } = await (supabase
          .from('vouchers') as any)
          .insert({
            code: finalCode,
            discount_type: 'percent',
            discount_value: 3, // 3% discount for user
            commission_percent: 5, // 5% commission for affiliator
            affiliate_user_id: user.id,
            min_purchase: 0,
            max_usage: 999999,
            is_active: true,
            used_count: 0,
          });

        if (voucherError) {
          console.error('Voucher creation error:', voucherError);
          // Show specific error message
          if (voucherError.code === '23505') {
            setCodeError(t('dashboardAffiliate.codeAlreadyUsed'));
          } else if (voucherError.code === '42501') {
            setCodeError(t('dashboardAffiliate.noPermission'));
          } else {
            setCodeError(`${t('dashboardAffiliate.createFailed')}: ${voucherError.message}`);
          }
          setActivating(false);
          return;
        }
      }

      // Update user profile to mark as affiliate
      const { error: profileError } = await (supabase
        .from('profiles') as any)
        .update({
          is_affiliate: true,
          affiliate_code: finalCode,
        })
        .eq('id', user.id);

      if (profileError) {
        console.error('Profile update error:', profileError);
        // Voucher created but profile not updated - still show success
      }

      toast.success(t('dashboardAffiliate.activationSuccess', { code: finalCode }));
      setCustomCode('');
      fetchAffiliateData();
    } catch (error) {
      console.error('Activation error:', error);
      toast.error(t('common.error'));
    } finally {
      setActivating(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">
            Pending
          </span>
        );
      case 'approved':
        return (
          <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400">
            Approved
          </span>
        );
      case 'paid':
        return (
          <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
            Paid
          </span>
        );
      default:
        return (
          <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
            {status}
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t('affiliate.title')}</h1>
        <p className="text-slate-600 dark:text-slate-400">
          {t('dashboardAffiliate.earnCommission')}
        </p>
      </div>

      {!voucher ? (
        /* Activation Form */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="bg-gradient-to-r from-primary to-primary/80 p-6 text-white">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold">{t('dashboardAffiliate.becomeAffiliate')}</h2>
                <p className="text-white/80 text-sm">{t('dashboardAffiliate.earnPerTransaction')}</p>
              </div>
            </div>
          </div>

          <div className="p-6">
            <div className="max-w-lg mx-auto">
              {/* Commission Tiers */}
              <div className="mb-6">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                  {t('dashboardAffiliate.commissionProgram')}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                  {t('dashboardAffiliate.commissionTierDesc')}
                </p>
                
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {/* Tier 1 */}
                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-200 dark:border-slate-700 text-center">
                    <div className="text-2xl font-bold text-primary mb-1">5%</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      &lt; Rp 500rb
                    </div>
                  </div>
                  
                  {/* Tier 2 */}
                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-200 dark:border-slate-700 text-center">
                    <div className="text-2xl font-bold text-primary mb-1">7%</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      ≥ Rp 500rb
                    </div>
                  </div>
                  
                  {/* Tier 3 */}
                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-200 dark:border-slate-700 text-center">
                    <div className="text-2xl font-bold text-primary mb-1">10%</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      ≥ Rp 1jt
                    </div>
                  </div>
                  
                  {/* Tier 4 */}
                  <div className="bg-gradient-to-br from-yellow-400 to-orange-500 rounded-xl p-4 text-center">
                    <div className="text-2xl font-bold text-white mb-1">15%</div>
                    <div className="text-xs text-white/80">
                      ≥ Rp 2.5jt
                    </div>
                  </div>
                </div>
              </div>

              {/* Benefits */}
              <div className="mb-6 flex flex-wrap gap-3">
                <div className="flex items-center gap-2 px-3 py-1.5 bg-green-50 dark:bg-green-900/20 rounded-full">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                  <span className="text-xs text-green-700 dark:text-green-400">{t('dashboardAffiliate.uniqueCode')}</span>
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 bg-green-50 dark:bg-green-900/20 rounded-full">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                  <span className="text-xs text-green-700 dark:text-green-400">{t('dashboardAffiliate.withdrawAnytime')}</span>
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 bg-green-50 dark:bg-green-900/20 rounded-full">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                  <span className="text-xs text-green-700 dark:text-green-400">{t('dashboardAffiliate.realtimeTracking')}</span>
                </div>
              </div>

              {/* Input */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  {t('dashboardAffiliate.affiliateCode')}
                </label>
                <input
                  type="text"
                  value={customCode}
                  onChange={(e) => handleCodeChange(e.target.value)}
                  placeholder={t('dashboardAffiliate.codePlaceholder')}
                  maxLength={10}
                  className={`w-full px-4 py-3 rounded-xl border ${
                    codeError
                      ? 'border-red-500 focus:ring-red-500/20'
                      : 'border-slate-200 dark:border-slate-700 focus:ring-primary/20'
                  } bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:border-primary outline-none font-mono uppercase text-lg`}
                />
                {codeError && (
                  <p className="mt-2 text-sm text-red-500 flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" />
                    {codeError}
                  </p>
                )}
                <p className="mt-2 text-xs text-slate-500">
                  {t('dashboardAffiliate.codeHint')}
                </p>
              </div>

              {/* Button */}
              <button
                onClick={handleActivate}
                disabled={activating || (customCode.length > 0 && !!codeError)}
                className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {activating ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    {t('dashboardAffiliate.activating')}
                  </>
                ) : (
                  <>
                    <Zap className="w-5 h-5" />
                    {t('dashboardAffiliate.activateAffiliate')}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Affiliate Code Card */}
          <div className="bg-gradient-to-br from-primary to-primary/80 rounded-2xl p-6 text-white">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <p className="text-white/80 text-sm mb-1">{t('dashboardAffiliate.yourCode')}</p>
                <div className="flex items-center gap-3">
                  <span className="text-3xl font-bold font-mono tracking-wider">
                    {voucher.code}
                  </span>
                  <button
                    onClick={copyAffiliateCode}
                    className="p-2 rounded-lg bg-white/20 hover:bg-white/30 transition-colors"
                  >
                    {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                  </button>
                </div>
                <p className="text-white/70 text-sm mt-2">
                  {t('affiliate.commission')}: {voucher.commission_percent}%
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={copyAffiliateLink}
                  className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors text-sm font-medium"
                >
                  <Share2 className="w-4 h-4" />
                  {t('affiliate.copyLink')}
                </button>
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                  <Wallet className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">
                    {formatPrice(stats.totalEarnings)}
                  </p>
                  <p className="text-sm text-slate-500">{t('affiliate.totalEarnings')}</p>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">
                    {stats.totalOrders}
                  </p>
                  <p className="text-sm text-slate-500">{t('dashboardAffiliate.totalOrders')}</p>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                  <ShoppingBag className="w-6 h-6 text-purple-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">
                    {voucher.used_count || 0}
                  </p>
                  <p className="text-sm text-slate-500">{t('dashboardAffiliate.codeUsed')}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Commission History */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800">
              <h2 className="font-semibold text-slate-900 dark:text-white">{t('affiliate.earningsHistory')}</h2>
            </div>

            {commissions.length === 0 ? (
              <div className="p-8 text-center">
                <Gift className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">{t('dashboardAffiliate.noCommissions')}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                      <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">
                        Order
                      </th>
                      <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">
                        Amount
                      </th>
                      <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">
                        Commission
                      </th>
                      <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">
                        Status
                      </th>
                      <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">
                        Date
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {commissions.map((commission) => (
                      <tr key={commission.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="px-6 py-4 text-sm font-mono text-slate-900 dark:text-white">
                          {commission.order_id.slice(0, 8)}...
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                          {formatPrice(commission.order_amount)}
                        </td>
                        <td className="px-6 py-4">
                          <span className="font-semibold text-green-600">
                            +{formatPrice(commission.amount)}
                          </span>
                        </td>
                        <td className="px-6 py-4">{getStatusBadge(commission.status)}</td>
                        <td className="px-6 py-4 text-sm text-slate-500">
                          {new Date(commission.created_at).toLocaleDateString('id-ID')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
