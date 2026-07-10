import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth';
import { formatPrice } from '@/data/products';
import { getWalletBalance } from '@/hooks/useWallet';
import { generateInvoiceCode } from '@/shared/hooks';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Wallet,
  Loader2,
  QrCode,
  ArrowDownLeft,
  ArrowUpRight,
  Info,
  CreditCard,
  Clock,
  CheckCircle,
  XCircle,
  Coins,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';


interface WalletOrder {
  id: string;
  type: 'debit' | 'credit' | 'payment' | 'refund' | 'topup' | string;
  amount: number;
  description: string;
  reference_type?: string;
  reference_id?: string;
  balance_after?: number;
  status: string;
  created_at: string;
}

interface WalletTopup {
  id: string;
  amount: number;
  method: string;
  status: 'pending' | 'approved' | 'rejected';
  admin_notes: string | null;
  created_at: string;
}

const TOP_UP_AMOUNTS = [50000, 100000, 200000, 500000];

export default function DashboardWallet() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [topUpAmount, setTopUpAmount] = useState('');
  const [customAmount, setCustomAmount] = useState('');
  const [topUpLoading, setTopUpLoading] = useState(false);
  const [historyTab, setHistoryTab] = useState<'transactions' | 'topups' | 'coins'>('topups');

  // ── React Query: wallet balance ──────────────────────────────────────────
  const { data: walletBalance = 0 } = useQuery({
    queryKey: ['wallet-balance', user?.id],
    queryFn:  () => getWalletBalance(user!.id),
    enabled:  !!user?.id,
    staleTime: 30_000,
    refetchInterval: 30_000,          // background sync every 30s
    refetchIntervalInBackground: false,
  });

  // ── React Query: wallet transactions ────────────────────────────────────
  const { data: walletOrders = [] } = useQuery({
    queryKey: ['wallet-transactions', user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('wallet_transactions')
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(20);
      return (data || []).map((tx: any) => ({
        id: tx.id,
        type: tx.type,
        amount: Math.abs(tx.amount),
        description: tx.description || tx.reference_type || 'Transaksi',
        reference_type: tx.reference_type,
        reference_id: tx.reference_id,
        balance_after: tx.balance_after,
        status: tx.status || 'completed',
        created_at: tx.created_at,
      })) as WalletOrder[];
    },
    enabled: !!user?.id,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  // ── React Query: topup history ───────────────────────────────────────────
  const { data: topups = [] } = useQuery({
    queryKey: ['wallet-topups', user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('wallet_topups')
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(20);
      return (data || []) as WalletTopup[];
    },
    enabled: !!user?.id,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  // loading state: show spinner only when wallet balance is not yet fetched
  const loading = walletBalance === 0 && !user?.id;

  const getSelectedAmount = (): number => {
    if (customAmount) {
      return parseInt(customAmount.replace(/\D/g, '')) || 0;
    }
    return parseInt(topUpAmount) || 0;
  };

  const handleTopUpRequest = async (method: 'qris' | 'manual') => {
    const amount = getSelectedAmount();
    if (amount < 10000) {
      toast.error(t('wallet.minTopUp'));
      return;
    }

    setTopUpLoading(true);

    try {
      // Generate invoice code: ZXUP + 4 random alphanumeric chars
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No I/O/0/1 to avoid confusion
      let invoiceCode = 'ZXUP';
      for (let i = 0; i < 4; i++) {
        invoiceCode += chars.charAt(Math.floor(Math.random() * chars.length));
      }

      // Insert top-up request to wallet_topups table
      const { data, error } = await (supabase
        .from('wallet_topups') as any)
        .insert({
          user_id: user?.id,
          amount: amount,
          method: method,
          status: 'pending',
          invoice_code: invoiceCode,
        })
        .select()
        .single();

      if (error) throw error;

      const topupInvoiceCode = data.invoice_code || invoiceCode;
      const methodLabel = method === 'qris' ? 'QRIS' : 'Transfer Manual';
      const formattedAmount = new Intl.NumberFormat('id-ID', {
        style: 'currency', currency: 'IDR', minimumFractionDigits: 0,
      }).format(amount);

      // Notifications are handled by database trigger (trg_notify_topup_request)

      toast.success(t('wallet.topUpSuccess'));
      navigate(`/dashboard/topup-invoice/${topupInvoiceCode}`);
    } catch (error: any) {
      console.error('Error creating top up request:', error);
      toast.error(error.message || t('common.error'));
    } finally {
      setTopUpLoading(false);
    }
  };

  const formatCustomAmount = (value: string) => {
    const num = value.replace(/\D/g, '');
    if (num) {
      return parseInt(num).toLocaleString('id-ID');
    }
    return '';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-heading text-2xl font-bold text-gray-900 dark:text-white">{t('wallet.title', 'Wallet')}</h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm">
          {t('wallet.subtitle', 'Kelola saldo dan top up wallet Anda')}
        </p>
      </div>

      {/* Balance Card */}
      <div className="bg-gradient-to-br from-[#685AFF] to-[#574AE2] rounded-2xl p-6 text-white">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <p className="text-white/80 text-sm font-medium">{t('wallet.yourBalance', 'Saldo Anda')}</p>
            <p className="text-3xl font-bold font-heading">{formatPrice(walletBalance)}</p>
          </div>
        </div>
      </div>

      {/* What is Wallet */}
      <div className="bg-blue-50 dark:bg-blue-900/20 rounded-2xl p-5 border border-blue-200 dark:border-blue-800">
        <div className="flex gap-3">
          <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-1">
              {t('wallet.whatIsWallet', 'Apa itu Wallet?')}
            </h3>
            <p className="text-sm text-blue-700 dark:text-blue-300">
              {t('wallet.walletExplanation', 'Wallet adalah saldo yang dapat digunakan untuk membeli produk secara instan tanpa perlu pembayaran ulang. Anda bisa top up saldo dan langsung gunakan untuk checkout.')}
            </p>
          </div>
        </div>
      </div>

      {/* Top Up Amount Selection */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h3 className="font-heading font-semibold text-gray-900 dark:text-white mb-4">
          {t('wallet.selectTopUpAmount', 'Pilih Jumlah Top Up')}
        </h3>
        
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          {TOP_UP_AMOUNTS.map((amount) => (
            <button
              key={amount}
              onClick={() => {
                setTopUpAmount(amount.toString());
                setCustomAmount('');
              }}
              className={`py-3 px-4 rounded-xl text-sm font-semibold transition-all ${
                topUpAmount === amount.toString() && !customAmount
                  ? 'bg-[#685AFF] text-white shadow-lg shadow-[#685AFF]/25'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              {formatPrice(amount)}
            </button>
          ))}
        </div>

        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">Rp</span>
          <input
            type="text"
            value={customAmount}
            onChange={(e) => {
              setCustomAmount(formatCustomAmount(e.target.value));
              setTopUpAmount('');
            }}
            placeholder={t('wallet.otherAmount', 'Nominal lainnya...')}
            className="w-full pl-12 pr-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#685AFF] focus:border-transparent"
          />
        </div>
      </div>

      {/* Top Up via QRIS */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 rounded-xl flex items-center justify-center">
            <QrCode className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-white">{t('wallet.topUpViaQris', 'Top Up via QRIS')}</h3>
            <p className="text-sm text-slate-500">{t('wallet.payWithQr', 'Bayar dengan scan QR')}</p>
          </div>
        </div>
        
        <button
          onClick={() => handleTopUpRequest('qris')}
          disabled={topUpLoading || getSelectedAmount() < 10000}
          className="w-full bg-[#685AFF] text-white py-3.5 rounded-xl font-heading font-semibold hover:bg-[#574AE2] hover:shadow-lg hover:shadow-[#685AFF]/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {topUpLoading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              {t('wallet.processing')}
            </>
          ) : (
            <>
              <QrCode className="w-5 h-5" />
              {t('wallet.requestTopUp', 'Request Top Up (QRIS)')}
            </>
          )}
        </button>
        {getSelectedAmount() < 10000 && (
           <p className="text-xs text-slate-500 text-center mt-2">
            {t('wallet.minAmount', 'Pilih atau masukkan jumlah minimal Rp 10.000')}
           </p>
        )}
      </div>

      {/* Top Up via Crypto */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-violet-100 dark:bg-violet-900/30 rounded-xl flex items-center justify-center">
            <svg width="22" height="22" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <circle cx="16" cy="16" r="16" fill="#7C3AED" fillOpacity="0.15"/>
              <path d="M22.5 13.5c.3-2-1.2-3.1-3.3-3.8l.7-2.7-1.6-.4-.6 2.6c-.4-.1-.9-.2-1.3-.3l.6-2.6-1.6-.4-.7 2.7c-.3-.1-.7-.2-1-.3v0l-2.2-.6-.4 1.7s1.2.3 1.2.3c.7.2.8.6.8 1l-.8 3.3c0 .1.1.1.1.2l-.1 0 .1 0-1.1 4.5c-.1.2-.3.5-.8.4 0 0-1.2-.3-1.2-.3l-.8 1.8 2.1.5c.4.1.8.2 1.1.3l-.7 2.7 1.6.4.7-2.7c.4.1.9.2 1.3.3l-.7 2.7 1.6.4.7-2.7c2.8.5 4.9.3 5.8-2.2.7-2-.03-3.2-1.5-3.9 1.1-.25 1.9-1 2.1-2.5zm-3.8 5.3c-.5 2-3.9.9-5 .6l.9-3.5c1.1.3 4.6.8 4.1 2.9zm.5-5.3c-.5 1.8-3.3.9-4.2.7l.8-3.2c.9.2 3.9.6 3.4 2.5z" fill="#7C3AED"/>
            </svg>
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-slate-900 dark:text-white">Top Up via Crypto</h3>
              <span className="text-[10px] bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400 px-1.5 py-0.5 rounded-full font-semibold">NEW</span>
            </div>
            <p className="text-sm text-slate-500">USDT · BTC · ETH · USDC</p>
          </div>
        </div>

        {/* Benefits */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          {[
            { icon: '🔒', text: 'Privat & Aman' },
            { icon: '⚡', text: 'Tanpa Bank' },
            { icon: '🌍', text: 'Dari Mana Saja' },
          ].map(b => (
            <div key={b.text} className="text-center p-2 bg-slate-50 dark:bg-slate-800 rounded-xl">
              <span className="text-lg block mb-0.5">{b.icon}</span>
              <p className="text-[10px] text-slate-500 font-medium">{b.text}</p>
            </div>
          ))}
        </div>

        <a
          href={`https://wa.me/6285830277488?text=${encodeURIComponent(
            `Halo Zuxop Store! 👋\n\nSaya ingin melakukan *Top Up Wallet via Crypto* 🪙\n\n` +
            `💰 Jumlah Top Up: ${getSelectedAmount() >= 10000 ? new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(getSelectedAmount()) : 'Belum dipilih'}\n` +
            `📧 Email: ${user?.email || '-'}\n\n` +
            `Saya ingin membayar menggunakan aset kripto (USDT / BTC / ETH / USDC).\n` +
            `Mohon informasikan alamat wallet dan instruksi pembayarannya. Terima kasih! 🙏`
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white py-3.5 rounded-xl font-heading font-semibold transition-all flex items-center justify-center gap-2 shadow-md shadow-violet-500/20 active:scale-[0.98]"
        >
          {/* Bitcoin SVG icon */}
          <svg width="20" height="20" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="white" fillOpacity="0.2"/>
            <path d="M22.5 13.5c.3-2-1.2-3.1-3.3-3.8l.7-2.7-1.6-.4-.6 2.6c-.4-.1-.9-.2-1.3-.3l.6-2.6-1.6-.4-.7 2.7c-.3-.1-.7-.2-1-.3v0l-2.2-.6-.4 1.7s1.2.3 1.2.3c.7.2.8.6.8 1l-.8 3.3c0 .1.1.1.1.2l-.1 0 .1 0-1.1 4.5c-.1.2-.3.5-.8.4 0 0-1.2-.3-1.2-.3l-.8 1.8 2.1.5c.4.1.8.2 1.1.3l-.7 2.7 1.6.4.7-2.7c.4.1.9.2 1.3.3l-.7 2.7 1.6.4.7-2.7c2.8.5 4.9.3 5.8-2.2.7-2-.03-3.2-1.5-3.9 1.1-.25 1.9-1 2.1-2.5zm-3.8 5.3c-.5 2-3.9.9-5 .6l.9-3.5c1.1.3 4.6.8 4.1 2.9zm.5-5.3c-.5 1.8-3.3.9-4.2.7l.8-3.2c.9.2 3.9.6 3.4 2.5z" fill="white"/>
          </svg>
          Pay with Crypto
        </a>
        <p className="text-xs text-slate-500 text-center mt-2">
          Diarahkan ke WhatsApp · USDT · BTC · ETH · USDC
        </p>
      </div>

      {/* History Tabs */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="flex border-b border-slate-200 dark:border-slate-800">
          <button
            onClick={() => setHistoryTab('topups')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              historyTab === 'topups'
                ? 'text-primary border-b-2 border-primary bg-primary/5'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {t('wallet.topUpHistory', 'Riwayat Top Up')}
          </button>
          <button
            onClick={() => setHistoryTab('transactions')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              historyTab === 'transactions'
                ? 'text-primary border-b-2 border-primary bg-primary/5'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {t('wallet.transactionHistory', 'Riwayat Transaksi')}
          </button>
          <button
            onClick={() => setHistoryTab('coins')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              historyTab === 'coins'
                ? 'text-primary border-b-2 border-primary bg-primary/5'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            🪙 ZUX Coin
          </button>
        </div>

        {/* Topups Tab */}
        {historyTab === 'topups' && (
          <>
            {topups.length === 0 ? (
              <div className="p-12 text-center">
                <CreditCard className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">{t('wallet.noTopUpRequests', 'Belum ada request top up')}</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {topups.map((topup) => (
                  <div
                    key={topup.id}
                    onClick={() => navigate(`/dashboard/topup-invoice/${topup.invoice_code || topup.id}`)}
                    className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                        topup.status === 'approved' ? 'bg-green-100 dark:bg-green-900/30' :
                        topup.status === 'rejected' ? 'bg-red-100 dark:bg-red-900/30' :
                        'bg-yellow-100 dark:bg-yellow-900/30'
                      }`}>
                        {topup.status === 'approved' ? (
                          <CheckCircle className="w-5 h-5 text-green-600" />
                        ) : topup.status === 'rejected' ? (
                          <XCircle className="w-5 h-5 text-red-600" />
                        ) : (
                          <Clock className="w-5 h-5 text-yellow-600" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                            topup.status === 'approved' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
                            topup.status === 'rejected' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                            'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                          }`}>
                            {topup.status === 'approved' ? t('wallet.approved', 'Disetujui') : 
                             topup.status === 'rejected' ? t('wallet.rejected', 'Ditolak') : t('wallet.pending', 'Menunggu')}
                          </span>
                          <span className="text-xs text-primary">{t('wallet.viewDetail', 'Lihat Detail')} →</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {topup.method.toUpperCase()} • #{topup.invoice_code || topup.id.slice(0, 8).toUpperCase()}
                          {topup.admin_notes && ` • ${topup.admin_notes}`}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {formatPrice(topup.amount)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {new Date(topup.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* Transactions Tab - Wallet Payment History */}
        {historyTab === 'transactions' && (
          <>
            {walletOrders.length === 0 ? (
              <div className="p-12 text-center">
                <Clock className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">{t('wallet.noTransactions', 'Belum ada riwayat transaksi')}</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {walletOrders.map((tx: any) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                        tx.type === 'debit' || tx.type === 'payment'
                          ? 'bg-red-100 dark:bg-red-900/30'
                          : tx.type === 'credit' || tx.type === 'refund'
                          ? 'bg-green-100 dark:bg-green-900/30'
                          : 'bg-blue-100 dark:bg-blue-900/30'
                      }`}>
                        {tx.type === 'debit' || tx.type === 'payment' ? (
                          <ArrowUpRight className="w-5 h-5 text-red-600" />
                        ) : tx.type === 'credit' || tx.type === 'refund' ? (
                          <ArrowDownLeft className="w-5 h-5 text-green-600" />
                        ) : (
                          <Wallet className="w-5 h-5 text-blue-600" />
                        )}
                      </div>
                      <div>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                          tx.type === 'debit' || tx.type === 'payment'
                            ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                            : tx.type === 'credit' || tx.type === 'refund'
                            ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                            : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                        }`}>
                          {tx.type === 'debit' || tx.type === 'payment'
                            ? t('wallet.expense', 'Pengeluaran')
                            : tx.type === 'credit' || tx.type === 'refund'
                            ? t('wallet.income', 'Pemasukan')
                            : t('wallet.topUp', 'Top Up')}
                        </span>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                          {tx.description}
                          {tx.reference_type === 'nokos_order' && ' (Nokos)'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`font-semibold ${
                        tx.type === 'debit' || tx.type === 'payment'
                          ? 'text-red-600'
                          : tx.type === 'credit' || tx.type === 'refund'
                          ? 'text-green-600'
                          : 'text-blue-600'
                      }`}>
                        {tx.type === 'debit' || tx.type === 'payment' ? '-' : '+'}
                        {formatPrice(tx.amount)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {new Date(tx.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ZUX Coin Tab */}
        {historyTab === 'coins' && (
          <div className="p-6">
            <div className="text-center py-8">
              <Coins className="w-16 h-16 mx-auto text-amber-500 mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-2">{t('wallet.zuxCoinProfitCenter', 'ZUX Coin Profit Center')}</h3>
              <p className="text-sm text-muted-foreground mb-6">
                🪙 1 ZUX Coin = Rp1 • 🔥 Dapatkan cashback dari setiap pembelian
              </p>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl mx-auto mb-6">
                <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 rounded-xl p-4 border border-blue-200 dark:border-blue-800/40">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center">
                      <Wallet className="w-4 h-4 text-white" />
                    </div>
                    <h4 className="font-semibold text-blue-900 dark:text-blue-100">{t('wallet.zuxPayBalance', 'ZUXPay Balance')}</h4>
                  </div>
                  <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">
                    {formatPrice(walletBalance || 0)}
                  </p>
                  <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                    {t('wallet.instantPurchaseBalance', 'Saldo untuk pembelian instan')}
                  </p>
                  {walletBalance === 0 && (
                    <p className="text-xs text-blue-500 mt-2">
                      💰 {t('wallet.topUpToStart', 'Top up untuk mulai berbelanja')}
                    </p>
                  )}
                </div>

                <div className="bg-gradient-to-br from-amber-50 to-amber-100 dark:from-amber-900/20 dark:to-amber-800/20 rounded-xl p-4 border border-amber-200 dark:border-amber-800/40">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 rounded-lg bg-amber-500 flex items-center justify-center">
                      <span className="text-white font-bold text-sm">Rp</span>
                    </div>
                    <h4 className="font-semibold text-amber-900 dark:text-amber-100">{t('wallet.totalCashbackValue', 'Total Nilai Cashback')}</h4>
                  </div>
                  <p className="text-2xl font-bold text-amber-700 dark:text-amber-300">
                    {formatPrice(walletOrders.reduce((sum, order) => sum + ((order as any).coin_earned || 0), 0))}
                  </p>
                  <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                    🪙 1 Coin = Rp1
                  </p>
                </div>
                
                <div className="bg-gradient-to-br from-violet-50 to-violet-100 dark:from-violet-900/20 dark:to-violet-800/20 rounded-xl p-4 border border-violet-200 dark:border-violet-800/40">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 rounded-lg bg-violet-500 flex items-center justify-center">
                      <Coins className="w-4 h-4 text-white" />
                    </div>
                    <h4 className="font-semibold text-violet-900 dark:text-violet-100">{t('wallet.totalCoinsEarned', 'Total Coin Didapat')}</h4>
                  </div>
                  <p className="text-2xl font-bold text-violet-700 dark:text-violet-300">
                    {walletOrders.reduce((sum, order) => sum + ((order as any).coin_earned || 0), 0)}
                  </p>
                  <p className="text-xs text-violet-600 dark:text-violet-400 mt-1">
                    {t('wallet.fromPurchases', 'Dari {{count}} pembelian', { count: walletOrders.length })}
                  </p>
                </div>
              </div>
              
              <div className="p-4 bg-amber-50 dark:bg-amber-900/10 rounded-xl border border-amber-200 dark:border-amber-800/30">
                <h4 className="font-semibold text-amber-900 dark:text-amber-100 mb-2 flex items-center gap-2">
                  <span>🔥</span> {t('wallet.howToEarnCoins', 'Cara Dapatkan ZUX Coin')}
                </h4>
                <ul className="text-sm text-amber-700 dark:text-amber-300 space-y-1 text-left">
                  <li>• {t('wallet.earnCoinTip1', 'Beli produk dengan cashback (lihat 🔥 badge)')}</li>
                  <li>• {t('wallet.earnCoinTip2', 'Semakin besar pembelian, semakin besar cashback')}</li>
                  <li>• {t('wallet.earnCoinTip3', 'Coin berlaku 90 hari sejak diterima')}</li>
                  <li>• {t('wallet.earnCoinTip4', 'Gunakan coin untuk diskon 20% di pembelian berikutnya')}</li>
                </ul>
              </div>
              
              <div className="mt-4">
                <button
                  onClick={() => navigate('/dashboard/coins')}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-500 to-violet-500 text-white rounded-lg font-semibold hover:shadow-lg transition-all"
                >
                  <Coins className="w-4 h-4" />
                  {t('wallet.viewCoinDetail', 'Lihat Detail Coin')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>

    </>
  );
}
