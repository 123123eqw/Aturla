import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth';
import { formatPrice } from '@/data/products';
import {
  ArrowDownToLine,
  Loader2,
  Clock,
  CheckCircle,
  XCircle,
  X,
  TrendingUp,
  Banknote,
  AlertCircle,
  Info,
} from 'lucide-react';
import { toast } from 'sonner';

const MIN_WITHDRAWAL = 50000;

const BANKS = [
  'BCA', 'BNI', 'BRI', 'Mandiri', 'CIMB Niaga', 'Danamon',
  'Permata', 'BTN', 'BSI', 'Jenius', 'OVO', 'GoPay', 'Dana', 'ShopeePay',
];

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

interface AffiliateStats {
  approvedBalance: number;   // bisa ditarik
  pendingBalance: number;    // menunggu approval komisi
  paidOut: number;           // sudah pernah ditarik
}

export default function DashboardWithdraw() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [stats, setStats] = useState<AffiliateStats>({
    approvedBalance: 0,
    pendingBalance: 0,
    paidOut: 0,
  });
  const [pendingWithdrawals, setPendingWithdrawals] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [hasAffiliate, setHasAffiliate] = useState(false);

  // Form state
  const [amount, setAmount] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');

  useEffect(() => {
    if (user) {
      fetchData();

      // Poll every 30s instead of realtime (withdrawals removed from publication)
      const interval = setInterval(() => {
        if (document.visibilityState === 'visible') {
          fetchData();
        }
      }, 30_000);

      return () => { clearInterval(interval); };
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const fetchData = async () => {
    if (!user) return;
    try {
      setLoading(true);

      // 1. Cek apakah user punya voucher affiliate
      const { data: voucherData } = await (supabase.from('vouchers') as any)
        .select('code')
        .eq('affiliate_user_id', user.id)
        .maybeSingle();

      setHasAffiliate(!!voucherData);

      if (voucherData) {
        // 2. Ambil semua komisi affiliate user
        const { data: commissionsData } = await (supabase.from('commissions') as any)
          .select('amount, status')
          .eq('voucher_code', voucherData.code);

        const commissions = commissionsData || [];

        const approvedBalance = commissions
          .filter((c: any) => c.status === 'approved')
          .reduce((sum: number, c: any) => sum + c.amount, 0);

        const pendingBalance = commissions
          .filter((c: any) => c.status === 'pending')
          .reduce((sum: number, c: any) => sum + c.amount, 0);

        const paidOut = commissions
          .filter((c: any) => c.status === 'paid')
          .reduce((sum: number, c: any) => sum + c.amount, 0);

        setStats({ approvedBalance, pendingBalance, paidOut });
      }

      // 3. Ambil riwayat withdrawal
      const { data: withdrawalsData } = await supabase
        .from('withdrawals')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      const withdrawalList = withdrawalsData || [];
      setWithdrawals(withdrawalList);

      const pendingAmt = withdrawalList
        .filter((w: Withdrawal) => w.status === 'pending')
        .reduce((sum: number, w: Withdrawal) => sum + w.amount, 0);
      setPendingWithdrawals(pendingAmt);

    } catch (error) {
      console.error('Error fetching withdraw data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Saldo yang benar-benar bisa ditarik = approved - pending withdrawals
  const withdrawableBalance = Math.max(0, stats.approvedBalance - pendingWithdrawals);

  const handleSubmit = async () => {
    const withdrawAmount = Number(amount);

    if (!withdrawAmount || withdrawAmount < MIN_WITHDRAWAL) {
      toast.error(`Minimum withdrawal ${formatPrice(MIN_WITHDRAWAL)}`);
      return;
    }
    if (withdrawAmount > withdrawableBalance) {
      toast.error('Jumlah melebihi saldo komisi yang tersedia');
      return;
    }
    if (!bankName.trim() || !accountNumber.trim() || !accountName.trim()) {
      toast.error('Lengkapi semua informasi bank');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.rpc('secure_create_withdrawal', {
        p_amount: withdrawAmount,
        p_bank_name: bankName.trim(),
        p_account_number: accountNumber.trim(),
        p_account_name: accountName.trim(),
      });

      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Failed to create withdrawal');

      toast.success('Permintaan withdrawal berhasil dikirim! Admin akan memproses dalam 1x24 jam.');
      setShowModal(false);
      setAmount('');
      setBankName('');
      setAccountNumber('');
      setAccountName('');
      fetchData();
    } catch (error: any) {
      console.error('Withdraw error:', error);
      toast.error(error.message || 'Gagal mengirim permintaan');
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">
            <Clock className="w-3 h-3" /> Pending
          </span>
        );
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
            <CheckCircle className="w-3 h-3" /> Approved
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">
            <XCircle className="w-3 h-3" /> Rejected
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300">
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

  // User belum jadi affiliate
  if (!hasAffiliate) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Withdraw Komisi</h1>
          <p className="text-slate-600 dark:text-slate-400">Tarik penghasilan affiliate Anda</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <AlertCircle className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
            Belum Terdaftar Affiliate
          </h3>
          <p className="text-slate-500 mb-4">
            Daftarkan diri Anda sebagai affiliate terlebih dahulu untuk bisa melakukan withdrawal komisi.
          </p>
          <a
            href="/dashboard/affiliate"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 transition-colors"
          >
            Daftar Affiliate
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Withdraw Komisi</h1>
        <p className="text-slate-600 dark:text-slate-400">
          Tarik penghasilan komisi affiliate Anda
        </p>
      </div>

      {/* Info Banner */}
      <div className="flex items-start gap-3 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
        <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
        <p className="text-sm text-blue-700 dark:text-blue-300">
          Halaman ini khusus untuk menarik <strong>komisi affiliate</strong>. Hanya komisi dengan status <strong>Approved</strong> yang bisa ditarik.
        </p>
      </div>

      {/* Balance Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Bisa Ditarik */}
        <div className="bg-gradient-to-br from-green-600 to-green-500 rounded-2xl p-5 text-white">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <Banknote className="w-5 h-5" />
            </div>
            <p className="text-white/80 text-sm font-medium">Bisa Ditarik</p>
          </div>
          <p className="text-2xl font-bold">{formatPrice(withdrawableBalance)}</p>
          {pendingWithdrawals > 0 && (
            <p className="text-white/70 text-xs mt-1">
              Pending withdrawal: {formatPrice(pendingWithdrawals)}
            </p>
          )}
        </div>

        {/* Pending Komisi */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
              <Clock className="w-5 h-5 text-yellow-600" />
            </div>
            <p className="text-slate-500 text-sm font-medium">Komisi Pending</p>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">
            {formatPrice(stats.pendingBalance)}
          </p>
          <p className="text-xs text-slate-400 mt-1">Menunggu approval admin</p>
        </div>

        {/* Total Sudah Dibayar */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-purple-600" />
            </div>
            <p className="text-slate-500 text-sm font-medium">Total Dibayar</p>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">
            {formatPrice(stats.paidOut)}
          </p>
          <p className="text-xs text-slate-400 mt-1">Sudah berhasil ditarik</p>
        </div>
      </div>

      {/* Withdraw Button */}
      <div className="flex justify-end">
        <button
          onClick={() => setShowModal(true)}
          disabled={withdrawableBalance < MIN_WITHDRAWAL}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <ArrowDownToLine className="w-5 h-5" />
          Tarik Komisi
        </button>
      </div>
      {withdrawableBalance < MIN_WITHDRAWAL && withdrawableBalance > 0 && (
        <p className="text-xs text-slate-400 text-right -mt-4">
          Minimum withdrawal {formatPrice(MIN_WITHDRAWAL)}
        </p>
      )}

      {/* Withdrawal History */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-semibold text-slate-900 dark:text-white">Riwayat Withdrawal</h2>
        </div>

        {withdrawals.length === 0 ? (
          <div className="p-12 text-center">
            <ArrowDownToLine className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">Belum ada riwayat withdrawal</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                  <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">Jumlah</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">Bank</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">Status</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">Tanggal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {withdrawals.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-6 py-4">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {formatPrice(w.amount)}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-sm font-medium text-slate-900 dark:text-white">{w.bank_name}</p>
                      <p className="text-xs text-slate-500">{w.account_number} · {w.account_name}</p>
                    </td>
                    <td className="px-6 py-4">
                      {getStatusBadge(w.status)}
                      {w.admin_notes && w.status === 'rejected' && (
                        <p className="text-xs text-red-500 mt-1">{w.admin_notes}</p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-500">
                      {new Date(w.created_at).toLocaleDateString('id-ID', {
                        day: 'numeric', month: 'short', year: 'numeric',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Withdrawal Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Tarik Komisi Affiliate</h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Available Balance */}
              <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-xl">
                <p className="text-sm text-green-600 dark:text-green-400">Komisi Tersedia</p>
                <p className="text-2xl font-bold text-green-700 dark:text-green-300">
                  {formatPrice(withdrawableBalance)}
                </p>
                <p className="text-xs text-green-600/70 dark:text-green-400/70 mt-1">
                  Dari komisi affiliate yang sudah diapprove
                </p>
              </div>

              {/* Amount */}
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Jumlah Withdrawal
                </label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={`Min. ${formatPrice(MIN_WITHDRAWAL)}`}
                  max={withdrawableBalance}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                />
                <button
                  type="button"
                  onClick={() => setAmount(String(withdrawableBalance))}
                  className="mt-1 text-xs text-primary hover:underline"
                >
                  Tarik semua ({formatPrice(withdrawableBalance)})
                </button>
              </div>

              {/* Bank Name */}
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nama Bank / E-Wallet
                </label>
                <select
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                >
                  <option value="">Pilih bank / e-wallet</option>
                  {BANKS.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>

              {/* Account Number */}
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nomor Rekening / Akun
                </label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="1234567890"
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                />
              </div>

              {/* Account Name */}
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nama Pemilik Rekening
                </label>
                <input
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="Nama sesuai rekening"
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                />
              </div>

              {/* Submit */}
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {submitting ? (
                  <><Loader2 className="w-5 h-5 animate-spin" /> Memproses...</>
                ) : (
                  <><ArrowDownToLine className="w-5 h-5" /> Ajukan Withdrawal</>
                )}
              </button>

              <p className="text-xs text-slate-400 text-center">
                Proses 1×24 jam kerja. Pastikan data rekening benar.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
