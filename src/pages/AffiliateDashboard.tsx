import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth';
import { formatPrice } from '@/data/products';
import { Header, Footer } from '@/shared/components';
import {
  Wallet,
  TrendingUp,
  ShoppingBag,
  Copy,
  Check,
  Loader2,
  Calendar,
  DollarSign,
  Users,
  Share2,
  Gift,
  AlertCircle,
  ExternalLink,
  ArrowDownToLine,
  X,
  CreditCard,
  Clock,
  CheckCircle,
  XCircle,
  Sparkles,
  Target,
  Zap,
  Crown,
  ArrowRight,
} from 'lucide-react';
import { toast } from 'sonner';

const MIN_WITHDRAWAL = 50000;

// Commission tiers
const COMMISSION_TIERS = [
  { percent: 5, threshold: 0, label: '< Rp 500rb', color: 'from-gray-400 to-gray-500' },
  { percent: 7, threshold: 500000, label: '> Rp 500rb', color: 'from-blue-400 to-blue-500' },
  { percent: 10, threshold: 1000000, label: '> Rp 1jt', color: 'from-violet-400 to-violet-500' },
  { percent: 15, threshold: 2500000, label: '> Rp 2.5jt', color: 'from-amber-400 to-orange-500' },
];

// Benefits
const AFFILIATE_BENEFITS = [
  { icon: Sparkles, text: 'Kode unik pilihan Anda' },
  { icon: Target, text: 'Withdraw kapan saja' },
  { icon: Zap, text: 'Realtime tracking' },
  { icon: Crown, text: 'Bonus tier meningkat' },
];

// Why join reasons
const WHY_JOIN_REASONS = [
  {
    title: 'Penghasilan Passive',
    desc: 'Dapatkan komisi otomatis dari setiap transaksi yang menggunakan kode affiliate Anda.',
  },
  {
    title: 'Tanpa Modal',
    desc: 'Gratis bergabung! Tidak perlu deposit atau biaya pendaftaran.',
  },
  {
    title: 'Produk Digital',
    desc: 'Jual produk digital populer: Netflix, Spotify, ChatGPT, Canva, dan banyak lagi.',
  },
  {
    title: 'Support 24/7',
    desc: 'Tim support siap membantu kapan saja Anda butuhkan.',
  },
];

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

interface Withdrawal {
  id: string;
  amount: number;
  bank_name: string;
  account_number: string;
  account_name: string;
  status: string;
  admin_notes: string | null;
  created_at: string;
}

interface AffiliateVoucher {
  id: string;
  code: string;
  discount_type: string;
  discount_value: number;
  commission_percent: number;
  used_count: number;
  is_active: boolean;
}

interface AffiliateStats {
  totalEarnings: number;
  pendingEarnings: number;
  paidEarnings: number;
  withdrawnAmount: number;
  availableBalance: number;
  totalOrders: number;
  totalClicks: number;
}

export default function AffiliateDashboard() {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [voucher, setVoucher] = useState<AffiliateVoucher | null>(null);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [submittingWithdraw, setSubmittingWithdraw] = useState(false);
  const [activeTab, setActiveTab] = useState<'commissions' | 'withdrawals'>('commissions');
  const [stats, setStats] = useState<AffiliateStats>({
    totalEarnings: 0,
    pendingEarnings: 0,
    paidEarnings: 0,
    withdrawnAmount: 0,
    availableBalance: 0,
    totalOrders: 0,
    totalClicks: 0,
  });
  const [copied, setCopied] = useState(false);
  const [activationCode, setActivationCode] = useState('');
  const [activating, setActivating] = useState(false);

  useEffect(() => {
    if (user) {
      fetchAffiliateData();
    } else if (!authLoading) {
      // Auth is done loading and no user - show public landing page
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading]);

  const fetchAffiliateData = async () => {
    if (!user) return;

    try {
      setLoading(true);

      // Fetch user's affiliate voucher
      const { data: voucherData } = await supabase
        .from('vouchers')
        .select('*')
        .eq('affiliate_user_id', user.id)
        .maybeSingle();

      if (voucherData) {
        setVoucher(voucherData);

        // Fetch commissions for this voucher
        const { data: commissionsData } = await supabase
          .from('commissions')
          .select('*')
          .eq('voucher_code', voucherData.code)
          .order('created_at', { ascending: false });

        if (commissionsData) {
          setCommissions(commissionsData);

          // Fetch withdrawals
          const { data: withdrawalsData } = await supabase
            .from('withdrawals')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

          if (withdrawalsData) {
            setWithdrawals(withdrawalsData);
          }

          // Calculate stats — commissions are auto-approved and credited to wallet
          const totalEarnings = commissionsData
            .filter((c) => c.status === 'approved' || c.status === 'paid')
            .reduce((sum, c) => sum + c.amount, 0);

          const pendingEarnings = commissionsData
            .filter((c) => c.status === 'pending')
            .reduce((sum, c) => sum + c.amount, 0);

          const paidEarnings = commissionsData
            .filter((c) => c.status === 'paid')
            .reduce((sum, c) => sum + c.amount, 0);

          // All approved commissions are auto-credited to wallet
          const availableBalance = totalEarnings;

          setStats({
            totalEarnings,
            pendingEarnings,
            paidEarnings,
            withdrawnAmount: 0,
            availableBalance,
            totalOrders: commissionsData.length,
            totalClicks: voucherData.used_count || 0,
          });
        }
      }
    } catch (error) {
      console.error('Error fetching affiliate data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleActivateAffiliate = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Redirect to login if not authenticated
    if (!user) {
      navigate('/login?redirect=/affiliate');
      return;
    }

    setActivating(true);
    try {
      let finalCode = activationCode.trim().toUpperCase();

      // Auto-generate code if not provided
      if (!finalCode) {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        finalCode = 'ZXP';
        for (let i = 0; i < 4; i++) {
          finalCode += chars.charAt(Math.floor(Math.random() * chars.length));
        }
      }

      // Validate format
      if (finalCode.length < 4 || finalCode.length > 10) {
        toast.error('Kode harus 4-10 karakter');
        setActivating(false);
        return;
      }
      if (!/^[A-Z0-9]+$/.test(finalCode)) {
        toast.error('Kode hanya boleh huruf dan angka');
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
          toast.error('Kode sudah digunakan orang lain, pilih kode lain');
          setActivating(false);
          return;
        }
        // Voucher exists but unowned — claim it
        const { error: updateError } = await supabase
          .from('vouchers')
          .update({ affiliate_user_id: user.id, is_active: true })
          .eq('id', existing.id);
        if (updateError) throw updateError;
      } else {
        // Create new voucher for this user
        const { error: insertError } = await (supabase.from('vouchers') as any).insert({
          code: finalCode,
          discount_type: 'percent',
          discount_value: 3,
          commission_percent: 5,
          affiliate_user_id: user.id,
          min_purchase: 0,
          max_usage: 999999,
          is_active: true,
          used_count: 0,
        });
        if (insertError) {
          if (insertError.code === '23505') {
            toast.error('Kode sudah digunakan orang lain, pilih kode lain');
          } else if (insertError.code === '42501') {
            toast.error('Tidak memiliki izin. Silakan login ulang.');
          } else {
            toast.error(`Gagal membuat voucher: ${insertError.message}`);
          }
          setActivating(false);
          return;
        }
      }

      // Mark profile as affiliate
      await (supabase.from('profiles') as any)
        .update({ is_affiliate: true, affiliate_code: finalCode })
        .eq('id', user.id);

      toast.success(`Selamat! Kode affiliate Anda: ${finalCode}`);
      setActivationCode('');
      fetchAffiliateData();
    } catch (error: any) {
      console.error('Error activating affiliate:', error);
      toast.error(error.message || 'Gagal mengaktifkan affiliate');
    } finally {
      setActivating(false);
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const amount = Number(withdrawAmount);
    
    // Validation
    if (!amount || amount < MIN_WITHDRAWAL) {
      toast.error(`Minimum penarikan adalah ${formatPrice(MIN_WITHDRAWAL)}`);
      return;
    }
    
    if (amount > stats.availableBalance) {
      toast.error('Saldo tidak mencukupi');
      return;
    }
    
    if (!bankName || !accountNumber || !accountName) {
      toast.error('Lengkapi semua data rekening');
      return;
    }

    setSubmittingWithdraw(true);
    try {
      const { error } = await supabase.from('withdrawals').insert({
        user_id: user?.id,
        user_email: profile?.email || '',
        amount,
        bank_name: bankName,
        account_number: accountNumber,
        account_name: accountName,
        status: 'pending',
      });

      if (error) throw error;

      toast.success('Permintaan penarikan berhasil diajukan!');
      setShowWithdrawModal(false);
      setWithdrawAmount('');
      setBankName('');
      setAccountNumber('');
      setAccountName('');
      fetchAffiliateData();
    } catch (error: any) {
      console.error('Error submitting withdrawal:', error);
      toast.error(error.message || 'Gagal mengajukan penarikan');
    } finally {
      setSubmittingWithdraw(false);
    }
  };

  const getWithdrawalStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">
            <Clock className="w-3 h-3" />
            Pending
          </span>
        );
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
            <CheckCircle className="w-3 h-3" />
            Approved
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">
            <XCircle className="w-3 h-3" />
            Rejected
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

  const copyAffiliateCode = () => {
    if (voucher) {
      navigator.clipboard.writeText(voucher.code);
      setCopied(true);
      toast.success('Kode affiliate berhasil disalin!');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const copyAffiliateLink = () => {
    if (voucher) {
      const link = `${window.location.origin}?ref=${voucher.code}`;
      navigator.clipboard.writeText(link);
      toast.success('Link affiliate berhasil disalin!');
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
      case 'cancelled':
        return (
          <span className="px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">
            Cancelled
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

  if (authLoading || loading) {
    return (
      <>
        <Header />
        <main className="min-h-screen bg-background pt-20">
          <div className="flex items-center justify-center h-64">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        </main>
        <Footer />
      </>
    );
  }

  // NOT AFFILIATE YET - Show professional landing page (public)
  if (!voucher) {
    const affiliateSchema = {
      '@context': 'https://schema.org',
      '@type': 'Service',
      '@id': 'https://zuxop.com/affiliate#program',
      name: 'Program Affiliate Zuxop',
      alternateName: 'Zuxop Affiliate Program',
      description: 'Program affiliate Zuxop memberikan komisi 5-15% dari setiap penjualan. Gratis bergabung, tidak ada modal, withdraw kapan saja ke rekening bank. Cocok untuk content creator, seller, dan siapapun yang ingin passive income.',
      url: 'https://zuxop.com/affiliate',
      provider: { '@type': 'Organization', '@id': 'https://zuxop.com/#organization', name: 'Zuxop' },
      serviceType: 'Affiliate Marketing Program',
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: 'Komisi Affiliate Zuxop',
        description: 'Komisi 5-15% per penjualan berhasil',
      },
      offers: {
        '@type': 'Offer',
        price: 0,
        priceCurrency: 'IDR',
        description: 'Gratis bergabung tanpa modal',
        availability: 'https://schema.org/InStock',
      },
    };

    const affiliateFaqSchema = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Berapa komisi program affiliate Zuxop?',
          acceptedAnswer: { '@type': 'Answer', text: 'Komisi affiliate Zuxop berkisar 5-15% tergantung total penjualan bulanan. Komisi dasar 5% untuk <Rp500rb, 7% untuk >Rp500rb, 10% untuk >Rp1jt, 15% untuk >Rp2.5jt.' },
        },
        {
          '@type': 'Question',
          name: 'Apakah affiliate Zuxop gratis?',
          acceptedAnswer: { '@type': 'Answer', text: 'Ya, program affiliate Zuxop 100% gratis. Tidak ada biaya pendaftaran, tidak ada deposit, tidak ada target minimum.' },
        },
        {
          '@type': 'Question',
          name: 'Bagaimana cara withdraw komisi affiliate Zuxop?',
          acceptedAnswer: { '@type': 'Answer', text: 'Withdraw komisi bisa dilakukan kapan saja ke rekening bank. Minimal withdraw Rp50.000. Proses dalam 1-3 hari kerja.' },
        },
      ],
    };

    return (
      <>
        <Helmet>
          <title>Jadi Affiliate - Dapatkan Komisi 10% per Transaksi | Zuxop</title>
          <meta name="description" content="Bergabung sebagai affiliate Zuxop Store. Dapatkan komisi 5-15% dari setiap penjualan. Gratis, tanpa modal, withdraw kapan saja ke rekening bank." />
          <meta name="keywords" content="affiliate zuxop, program afiliasi, komisi referral, passive income digital, daftar affiliate gratis" />
          <link rel="canonical" href="https://zuxop.com/affiliate" />
          <link rel="alternate" hrefLang="id" href="https://zuxop.com/id/affiliate" />
          <link rel="alternate" hrefLang="en" href="https://zuxop.com/en/affiliate" />
          <link rel="alternate" hrefLang="x-default" href="https://zuxop.com/affiliate" />
          <meta property="og:title" content="Program Affiliate Zuxop — Komisi 5-15% per Penjualan" />
          <meta property="og:description" content="Dapatkan passive income dari program affiliate Zuxop. Komisi hingga 15%, gratis, tanpa modal." />
          <meta property="og:type" content="website" />
          <meta property="og:url" content="https://zuxop.com/affiliate" />
          <meta property="og:image" content="https://zuxop.com/og-image.webp" />
          <meta name="twitter:card" content="summary_large_image" />
          <meta name="twitter:site" content="@zuxopstore" />
          <script type="application/ld+json">{JSON.stringify(affiliateSchema)}</script>
          <script type="application/ld+json">{JSON.stringify(affiliateFaqSchema)}</script>
        </Helmet>

        <Header />

        <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-violet-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 pt-20 pb-12">
          <div className="container mx-auto px-4 max-w-6xl">
            {/* Hero Section */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700 p-8 md:p-12 mb-12 shadow-2xl">
              {/* Decorative elements */}
              <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
              <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2 blur-2xl" />
              
              <div className="relative z-10 grid md:grid-cols-2 gap-8 items-center">
                <div>
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/20 text-white text-sm font-medium mb-6">
                    <Sparkles className="w-4 h-4" />
                    Program Affiliate Zuxop
                  </div>
                  <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-4 leading-tight">
                    Jadi Affiliate<br />
                    <span className="text-violet-200">Dapatkan Komisi</span>
                  </h1>
                  <p className="text-violet-100 text-lg mb-6 max-w-md">
                    Dapatkan komisi hingga 15% dari setiap transaksi. Gratis bergabung, tanpa modal, withdraw kapan saja!
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {AFFILIATE_BENEFITS.map((benefit, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-white/90 text-sm">
                        <benefit.icon className="w-4 h-4" />
                        <span>{benefit.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
                
                {/* Activation Card */}
                <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 md:p-8 shadow-xl">
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                    Aktifkan Affiliate
                  </h2>
                  <p className="text-gray-500 dark:text-gray-400 text-sm mb-6">
                    Masukkan kode affiliate Anda atau kosongkan untuk auto-generate
                  </p>
                  
                  <form onSubmit={handleActivateAffiliate} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Kode Affiliate
                      </label>
                      <input
                        type="text"
                        value={activationCode}
                        onChange={(e) => setActivationCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                        placeholder="Contoh: KICAU (opsional)"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 focus:ring-2 focus:ring-violet-500 focus:border-transparent outline-none transition-all uppercase"
                        maxLength={10}
                      />
                      <p className="text-xs text-gray-400 mt-2">
                        4-10 karakter, huruf dan angka. Kosongkan untuk auto-generate.
                      </p>
                    </div>
                    
                    <button
                      type="submit"
                      disabled={activating}
                      className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-xl font-semibold hover:shadow-lg hover:shadow-violet-500/25 transition-all disabled:opacity-50"
                    >
                      {activating ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Sparkles className="w-5 h-5" />
                      )}
                      {activating ? 'Mengaktifkan...' : 'Aktifkan Affiliate'}
                    </button>
                  </form>
                </div>
              </div>
            </div>

            {/* Commission Tiers */}
            <div className="mb-12">
              <div className="text-center mb-8">
                <h2 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-3">
                  Program Komisi Affiliate
                </h2>
                <p className="text-gray-500 dark:text-gray-400 max-w-2xl mx-auto">
                  Sistem komisi meningkat berdasarkan total penjualan Anda. Semakin banyak penjualan, semakin tinggi komisi!
                </p>
              </div>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {COMMISSION_TIERS.map((tier, idx) => (
                  <div
                    key={idx}
                    className={`relative overflow-hidden rounded-2xl p-6 bg-gradient-to-br ${tier.color} text-white shadow-lg`}
                  >
                    <div className="relative z-10">
                      <p className="text-4xl md:text-5xl font-bold mb-1">{tier.percent}%</p>
                      <p className="text-white/90 text-sm font-medium">{tier.label}</p>
                    </div>
                    {idx === 3 && (
                      <Crown className="absolute top-4 right-4 w-8 h-8 text-white/30" />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Benefits Grid */}
            <div className="grid md:grid-cols-3 gap-6 mb-12">
              <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
                <div className="w-12 h-12 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center mb-4">
                  <DollarSign className="w-6 h-6 text-green-600 dark:text-green-400" />
                </div>
                <h3 className="font-bold text-gray-900 dark:text-white mb-2">Komisi Menarik</h3>
                <p className="text-gray-500 dark:text-gray-400 text-sm">
                  Dapatkan komisi hingga 15% dari setiap transaksi yang berhasil.
                </p>
              </div>
              
              <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
                <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center mb-4">
                  <Clock className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="font-bold text-gray-900 dark:text-white mb-2">Withdraw Fleksibel</h3>
                <p className="text-gray-500 dark:text-gray-400 text-sm">
                  Ajukan penarikan kapan saja dengan minimal Rp 50.000.
                </p>
              </div>
              
              <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
                <div className="w-12 h-12 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mb-4">
                  <TrendingUp className="w-6 h-6 text-violet-600 dark:text-violet-400" />
                </div>
                <h3 className="font-bold text-gray-900 dark:text-white mb-2">Real-time Tracking</h3>
                <p className="text-gray-500 dark:text-gray-400 text-sm">
                  Pantau penghasilan dan performa Anda secara real-time.
                </p>
              </div>
            </div>

            {/* How It Works */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 shadow-sm border border-gray-100 dark:border-gray-700 mb-12">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6 text-center">
                Cara Kerja Affiliate
              </h2>
              <div className="grid md:grid-cols-3 gap-6">
                {[
                  { step: '1', title: 'Daftar & Aktivasi', desc: 'Aktifkan affiliate dengan kode unik pilihan Anda.' },
                  { step: '2', title: 'Bagikan Kode', desc: 'Bagikan kode ke teman, followers, atau audience Anda.' },
                  { step: '3', title: 'Dapat Komisi', desc: 'Dapatkan komisi otomatis setiap ada transaksi.' },
                ].map((item, idx) => (
                  <div key={idx} className="text-center">
                    <div className="w-12 h-12 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mx-auto mb-4">
                      <span className="text-lg font-bold text-violet-600 dark:text-violet-400">{item.step}</span>
                    </div>
                    <h3 className="font-semibold text-gray-900 dark:text-white mb-2">{item.title}</h3>
                    <p className="text-gray-500 dark:text-gray-400 text-sm">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Why Join */}
            <div className="grid md:grid-cols-2 gap-8 mb-12">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
                  Kenapa Harus Join?
                </h2>
                <div className="space-y-4">
                  {WHY_JOIN_REASONS.map((reason, idx) => (
                    <div key={idx} className="flex items-start gap-4">
                      <div className="w-8 h-8 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center flex-shrink-0">
                        <Check className="w-4 h-4 text-green-600 dark:text-green-400" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 dark:text-white">{reason.title}</h3>
                        <p className="text-gray-500 dark:text-gray-400 text-sm">{reason.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="bg-gradient-to-br from-violet-600 to-purple-700 rounded-2xl p-8 text-white">
                <h3 className="text-xl font-bold mb-4">Mulai Sekarang!</h3>
                <p className="text-violet-100 mb-6">
                  Jadilah bagian dari program affiliate Zuxop Store dan mulai hasilkan penghasilan tambahan hari ini.
                </p>
                <button
                  onClick={() => document.getElementById('activation-form')?.scrollIntoView({ behavior: 'smooth' })}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-white text-violet-700 rounded-xl font-semibold hover:bg-violet-50 transition-colors"
                >
                  Aktifkan Sekarang
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </main>

        <Footer />
      </>
    );
  }

  // AFFILIATE DASHBOARD - Existing affiliate view
  return (
    <>
      <Helmet>
        <title>Affiliate Dashboard - Zuxop</title>
      </Helmet>

      <Header />

      <main className="min-h-screen bg-background pt-20 pb-12">
        <div className="container mx-auto px-4 max-w-6xl">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground mb-2">Affiliate Dashboard</h1>
            <p className="text-muted-foreground">
              Kelola dan pantau penghasilan affiliate Anda
            </p>
          </div>

          {/* Affiliate Code Card */}
          <div className="bg-gradient-to-br from-primary to-primary/80 rounded-2xl p-6 mb-6 text-white">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <p className="text-white/80 text-sm mb-1">Kode Affiliate Anda</p>
                <div className="flex items-center gap-3">
                  <span className="text-3xl font-bold font-mono tracking-wider">
                    {voucher.code}
                  </span>
                  <button
                    onClick={copyAffiliateCode}
                    className="p-2 rounded-lg bg-white/20 hover:bg-white/30 transition-colors"
                  >
                    {copied ? (
                      <Check className="w-5 h-5" />
                    ) : (
                      <Copy className="w-5 h-5" />
                    )}
                  </button>
                </div>
                <p className="text-white/70 text-sm mt-2">
                  Komisi: {voucher.commission_percent}% per transaksi
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={copyAffiliateLink}
                  className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors text-sm font-medium"
                >
                  <Share2 className="w-4 h-4" />
                  Salin Link
                </button>
              </div>
            </div>
          </div>

          {/* Balance Card with Withdraw Button */}
          <div className="bg-gradient-to-br from-green-600 to-emerald-600 rounded-2xl p-6 mb-6 text-white">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <p className="text-white/80 text-sm mb-1">Saldo Tersedia</p>
                <p className="text-3xl font-bold">{formatPrice(stats.availableBalance)}</p>
                <p className="text-white/70 text-sm mt-1">
                  Total: {formatPrice(stats.totalEarnings)} • Ditarik: {formatPrice(stats.withdrawnAmount)}
                </p>
              </div>
              <button
                onClick={() => setShowWithdrawModal(true)}
                disabled={stats.availableBalance < MIN_WITHDRAWAL}
                className="flex items-center gap-2 px-6 py-3 bg-white text-green-700 rounded-xl font-semibold hover:bg-white/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ArrowDownToLine className="w-5 h-5" />
                Tarik Saldo
              </button>
            </div>
            {stats.availableBalance < MIN_WITHDRAWAL && stats.availableBalance > 0 && (
              <p className="text-white/70 text-sm mt-3">
                Minimum penarikan: {formatPrice(MIN_WITHDRAWAL)}
              </p>
            )}
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-card rounded-xl border border-border p-5">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                  <Wallet className="w-5 h-5 text-green-500" />
                </div>
                <span className="text-sm text-muted-foreground">Total Earnings</span>
              </div>
              <p className="text-2xl font-bold text-foreground">
                {formatPrice(stats.totalEarnings)}
              </p>
            </div>

            <div className="bg-card rounded-xl border border-border p-5">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-lg bg-yellow-500/10 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-yellow-500" />
                </div>
                <span className="text-sm text-muted-foreground">Pending</span>
              </div>
              <p className="text-2xl font-bold text-foreground">
                {formatPrice(stats.pendingEarnings)}
              </p>
            </div>

            <div className="bg-card rounded-xl border border-border p-5">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                  <ShoppingBag className="w-5 h-5 text-blue-500" />
                </div>
                <span className="text-sm text-muted-foreground">Total Orders</span>
              </div>
              <p className="text-2xl font-bold text-foreground">{stats.totalOrders}</p>
            </div>

            <div className="bg-card rounded-xl border border-border p-5">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
                  <Users className="w-5 h-5 text-purple-500" />
                </div>
                <span className="text-sm text-muted-foreground">Voucher Used</span>
              </div>
              <p className="text-2xl font-bold text-foreground">{stats.totalClicks}</p>
            </div>
          </div>

          {/* Commission Tiers Reference */}
          <div className="bg-card rounded-xl border border-border p-6 mb-6">
            <h3 className="font-semibold text-foreground mb-4">Tier Komisi Anda</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {COMMISSION_TIERS.map((tier, idx) => {
                const isCurrentTier = stats.totalEarnings >= tier.threshold && 
                  (idx === 3 || stats.totalEarnings < COMMISSION_TIERS[idx + 1].threshold);
                return (
                  <div
                    key={idx}
                    className={`relative overflow-hidden rounded-xl p-4 ${
                      isCurrentTier 
                        ? `bg-gradient-to-br ${tier.color} text-white` 
                        : 'bg-muted/50 text-muted-foreground'
                    }`}
                  >
                    <p className={`text-2xl font-bold ${isCurrentTier ? '' : 'text-foreground'}`}>
                      {tier.percent}%
                    </p>
                    <p className={`text-xs ${isCurrentTier ? 'text-white/80' : ''}`}>{tier.label}</p>
                    {isCurrentTier && <Crown className="absolute top-2 right-2 w-4 h-4 text-white/40" />}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => setActiveTab('commissions')}
              className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors ${
                activeTab === 'commissions'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card border border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              Riwayat Komisi
            </button>
            <button
              onClick={() => setActiveTab('withdrawals')}
              className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors ${
                activeTab === 'withdrawals'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card border border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              Riwayat Penarikan
            </button>
          </div>

          {/* Commission History */}
          {activeTab === 'commissions' && (
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="p-5 border-b border-border">
              <h3 className="font-semibold text-foreground">Riwayat Komisi</h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase">
                      Tanggal
                    </th>
                    <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase">
                      Order ID
                    </th>
                    <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase">
                      Nilai Order
                    </th>
                    <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase">
                      Komisi
                    </th>
                    <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {commissions.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-12 text-center">
                        <DollarSign className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                        <p className="text-muted-foreground">Belum ada komisi</p>
                        <p className="text-sm text-muted-foreground/70">
                          Bagikan kode affiliate Anda untuk mulai menghasilkan
                        </p>
                      </td>
                    </tr>
                  ) : (
                    commissions.map((commission) => (
                      <tr key={commission.id} className="hover:bg-muted/30">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2 text-sm text-foreground">
                            <Calendar className="w-4 h-4 text-muted-foreground" />
                            {new Date(commission.created_at).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className="font-mono text-sm text-muted-foreground">
                            {commission.order_id.slice(0, 8)}...
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span className="text-sm text-foreground">
                            {formatPrice(commission.order_amount)}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span className="font-semibold text-green-600">
                            +{formatPrice(commission.amount)}
                          </span>
                          <span className="text-xs text-muted-foreground ml-1">
                            ({commission.commission_percent}%)
                          </span>
                        </td>
                        <td className="px-5 py-4">{getStatusBadge(commission.status)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          )}

          {/* Withdrawals History */}
          {activeTab === 'withdrawals' && (
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="p-5 border-b border-border">
              <h3 className="font-semibold text-foreground">Riwayat Penarikan</h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase">
                      Tanggal
                    </th>
                    <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase">
                      Jumlah
                    </th>
                    <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase">
                      Bank
                    </th>
                    <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {withdrawals.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-12 text-center">
                        <ArrowDownToLine className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                        <p className="text-muted-foreground">Belum ada penarikan</p>
                      </td>
                    </tr>
                  ) : (
                    withdrawals.map((withdrawal) => (
                      <tr key={withdrawal.id} className="hover:bg-muted/30">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2 text-sm text-foreground">
                            <Calendar className="w-4 h-4 text-muted-foreground" />
                            {new Date(withdrawal.created_at).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className="font-semibold text-foreground">
                            {formatPrice(withdrawal.amount)}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div>
                            <p className="text-sm font-medium text-foreground">{withdrawal.bank_name}</p>
                            <p className="text-xs text-muted-foreground">{withdrawal.account_number}</p>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          {getWithdrawalStatusBadge(withdrawal.status)}
                          {withdrawal.admin_notes && withdrawal.status === 'rejected' && (
                            <p className="text-xs text-red-500 mt-1">{withdrawal.admin_notes}</p>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          )}
        </div>
      </main>

      {/* Withdraw Modal */}
      {showWithdrawModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-card rounded-2xl w-full max-w-md border border-border">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <h2 className="text-lg font-semibold text-foreground">Tarik Saldo</h2>
              <button
                onClick={() => setShowWithdrawModal(false)}
                className="p-2 rounded-lg hover:bg-muted transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleWithdrawSubmit} className="p-5 space-y-4">
              <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-xl">
                <p className="text-sm text-green-700 dark:text-green-400">Saldo Tersedia</p>
                <p className="text-2xl font-bold text-green-700 dark:text-green-400">
                  {formatPrice(stats.availableBalance)}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Jumlah Penarikan *
                </label>
                <input
                  type="number"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder={`Min. ${formatPrice(MIN_WITHDRAWAL)}`}
                  min={MIN_WITHDRAWAL}
                  max={stats.availableBalance}
                  className="w-full px-4 py-2.5 rounded-lg border border-border bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Nama Bank *
                </label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g., BCA, BNI, Mandiri"
                  className="w-full px-4 py-2.5 rounded-lg border border-border bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Nomor Rekening *
                </label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="1234567890"
                  className="w-full px-4 py-2.5 rounded-lg border border-border bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Nama Pemilik Rekening *
                </label>
                <input
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="Nama sesuai rekening"
                  className="w-full px-4 py-2.5 rounded-lg border border-border bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                  required
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowWithdrawModal(false)}
                  className="flex-1 px-4 py-2.5 rounded-lg border border-border text-foreground hover:bg-muted transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingWithdraw}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-green-600 text-white font-medium hover:bg-green-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                >
                  {submittingWithdraw ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4" />
                      Ajukan Penarikan
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </>
  );
}
