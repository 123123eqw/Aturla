import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatPrice } from '@/data/products';
import {
  Search,
  Loader2,
  Clock,
  CheckCircle,
  XCircle,
  Eye,
  X,
  Filter,
  CreditCard,
  User,
  Calendar,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';

interface WalletTopup {
  id: string;
  user_id: string;
  amount: number;
  method: string;
  status: 'pending' | 'awaiting_confirmation' | 'approved' | 'rejected';
  admin_notes: string | null;
  payment_proof_url: string | null;
  invoice_code: string | null;
  processed_at: string | null;
  created_at: string;
  profiles?: {
    name: string;
    email: string;
  };
}

export default function AdminTopups() {
  const [topups, setTopups] = useState<WalletTopup[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedTopup, setSelectedTopup] = useState<WalletTopup | null>(null);
  const [updating, setUpdating] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState('');

  useEffect(() => {
    fetchTopups();

    // Poll every 15s instead of realtime (wallet_topups removed from publication)
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchTopups();
      }
    }, 15_000);

    return () => {
      clearInterval(interval);
    };
  }, []);

  const fetchTopups = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('wallet_topups')
        .select(`
          *,
          profiles:user_id (
            name,
            email
          )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTopups(data || []);
    } catch (error) {
      console.error('Error fetching topups:', error);
      toast.error('Gagal memuat data topup');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (topup: WalletTopup) => {
    setUpdating(topup.id);
    try {
      // Use secure RPC function that handles wallet credit atomically
      const { data, error } = await supabase.rpc('secure_approve_topup', {
        p_topup_id: topup.id,
        p_admin_notes: adminNotes || null,
      });

      if (error) throw error;

      if (data?.success) {
        toast.success(`Topup berhasil disetujui! Saldo user telah ditambahkan. (Balance: ${formatPrice(data.new_balance || 0)})`);

        // Update local state immediately (optimistic)
        setTopups(prev => prev.map(t => t.id === topup.id ? { ...t, status: 'approved' as const } : t));
        setSelectedTopup(null);
        setAdminNotes('');

        // Notification is handled by database trigger (trg_notify_topup_status)
      } else {
        throw new Error(data?.error || 'Gagal menyetujui topup');
      }

      fetchTopups();
    } catch (error: any) {
      console.error('Error approving topup:', error);
      toast.error(error.message || 'Gagal menyetujui topup');
    } finally {
      setUpdating(null);
    }
  };

  const handleReject = async (topup: WalletTopup) => {
    setUpdating(topup.id);
    try {
      // Use secure RPC function for reliable rejection
      const { data, error } = await supabase.rpc('secure_reject_topup', {
        p_topup_id: topup.id,
        p_admin_notes: adminNotes || null,
      });

      if (error) throw error;

      if (data?.success) {
        toast.success('Topup ditolak');

        // Notification is handled by database trigger (trg_notify_topup_status)
      } else {
        throw new Error(data?.error || 'Gagal menolak topup');
      }

      setSelectedTopup(null);
      setAdminNotes('');
      fetchTopups();
    } catch (error: any) {
      console.error('Error rejecting topup:', error);
      toast.error(error.message || 'Gagal menolak topup');
    } finally {
      setUpdating(null);
    }
  };

  const filteredTopups = topups.filter((topup) => {
    const matchesSearch =
      topup.profiles?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      topup.profiles?.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      topup.id.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'all' || topup.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">
            <Clock className="w-3 h-3" />
            Menunggu
          </span>
        );
      case 'awaiting_confirmation':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400">
            <Clock className="w-3 h-3" />
            Sudah Bayar
          </span>
        );
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
            <CheckCircle className="w-3 h-3" />
            Disetujui
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
            <XCircle className="w-3 h-3" />
            Ditolak
          </span>
        );
      default:
        return null;
    }
  };

  const pendingCount = topups.filter((t) => t.status === 'pending' || t.status === 'awaiting_confirmation').length;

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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Request Top Up
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            Kelola permintaan top up wallet dari user
          </p>
        </div>
        {pendingCount > 0 && (
          <div className="flex items-center gap-2 px-4 py-2 bg-yellow-100 dark:bg-yellow-900/30 rounded-xl">
            <Clock className="w-5 h-5 text-yellow-600" />
            <span className="font-semibold text-yellow-700 dark:text-yellow-400">
              {pendingCount} menunggu persetujuan
            </span>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Cari nama, email, atau ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-slate-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary"
          >
            <option value="all">Semua Status</option>
            <option value="pending">Menunggu</option>
            <option value="awaiting_confirmation">Sudah Bayar</option>
            <option value="approved">Disetujui</option>
            <option value="rejected">Ditolak</option>
          </select>
        </div>
      </div>

      {/* Topups List */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        {filteredTopups.length === 0 ? (
          <div className="p-12 text-center">
            <CreditCard className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">Tidak ada request top up</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 dark:bg-slate-800/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    User
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Jumlah
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Metode
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Tanggal
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredTopups.map((topup) => (
                  <tr
                    key={topup.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white font-semibold">
                          {topup.profiles?.name?.charAt(0).toUpperCase() || 'U'}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900 dark:text-white">
                            {topup.profiles?.name || 'Unknown'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {topup.profiles?.email || '-'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {formatPrice(topup.amount)}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-300">
                          {topup.method.toUpperCase()}
                        </span>
                        {topup.payment_proof_url && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/30 text-[10px] font-medium text-emerald-700 dark:text-emerald-400" title="Bukti transfer tersedia">
                            📸
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">{getStatusBadge(topup.status)}</td>
                    <td className="px-4 py-4">
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        {new Date(topup.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {(topup.status === 'pending' || topup.status === 'awaiting_confirmation') && (
                          <>
                            <button
                              onClick={() => {
                                setSelectedTopup(topup);
                                setAdminNotes('');
                              }}
                              className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30 text-blue-600 hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors"
                              title="Lihat Detail"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleApprove(topup)}
                              disabled={updating === topup.id}
                              className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30 text-green-600 hover:bg-green-200 dark:hover:bg-green-900/50 transition-colors disabled:opacity-50"
                              title="Setujui"
                            >
                              {updating === topup.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <CheckCircle className="w-4 h-4" />
                              )}
                            </button>
                            <button
                              onClick={() => handleReject(topup)}
                              disabled={updating === topup.id}
                              className="p-2 rounded-lg bg-red-100 dark:bg-red-900/30 text-red-600 hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors disabled:opacity-50"
                              title="Tolak"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {topup.status !== 'pending' && topup.status !== 'awaiting_confirmation' && (
                          <button
                            onClick={() => {
                              setSelectedTopup(topup);
                              setAdminNotes(topup.admin_notes || '');
                            }}
                            className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                            title="Lihat Detail"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedTopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md shadow-2xl max-h-[90vh] flex flex-col my-auto">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Detail Top Up
              </h3>
              <button
                onClick={() => {
                  setSelectedTopup(null);
                  setAdminNotes('');
                }}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto flex-1">
              {/* User Info */}
              <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg">
                  {selectedTopup.profiles?.name?.charAt(0).toUpperCase() || 'U'}
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {selectedTopup.profiles?.name || 'Unknown'}
                  </p>
                  <p className="text-sm text-slate-500">
                    {selectedTopup.profiles?.email || '-'}
                  </p>
                </div>
              </div>

              {/* Amount */}
              <div className="flex items-center justify-between p-3 bg-violet-50 dark:bg-violet-900/20 rounded-xl">
                <div className="flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-violet-600" />
                  <span className="text-sm text-violet-700 dark:text-violet-300">
                    Jumlah Top Up
                  </span>
                </div>
                <span className="text-xl font-bold text-violet-600">
                  {formatPrice(selectedTopup.amount)}
                </span>
              </div>

              {/* Details */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">Metode</span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    {selectedTopup.method.toUpperCase()}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">Status</span>
                  {getStatusBadge(selectedTopup.status)}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">Tanggal Request</span>
                  <span className="text-sm text-slate-900 dark:text-white">
                    {new Date(selectedTopup.created_at).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                {selectedTopup.processed_at && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-500">Tanggal Proses</span>
                    <span className="text-sm text-slate-900 dark:text-white">
                      {new Date(selectedTopup.processed_at).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                )}
              </div>

              {/* Payment Proof */}
              {selectedTopup.payment_proof_url && (
                <div className="p-2 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">📸 Bukti Transfer</p>
                    <a
                      href={selectedTopup.payment_proof_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] px-2 py-1 rounded-md bg-emerald-200 dark:bg-emerald-800 text-emerald-700 dark:text-emerald-300 font-medium hover:bg-emerald-300 transition-colors"
                    >
                      Buka Full ↗
                    </a>
                  </div>
                  <a href={selectedTopup.payment_proof_url} target="_blank" rel="noopener noreferrer">
                    <img
                      src={selectedTopup.payment_proof_url}
                      alt="Bukti Transfer"
                      className="w-full max-h-32 object-contain rounded-lg bg-white mt-2 cursor-pointer hover:opacity-90 transition-opacity"
                    />
                  </a>
                </div>
              )}

              {/* Admin Notes */}
              {(selectedTopup.status === 'pending' || selectedTopup.status === 'awaiting_confirmation') ? (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Catatan Admin (opsional)
                  </label>
                  <textarea
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Tambahkan catatan..."
                    rows={3}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary"
                  />
                </div>
              ) : selectedTopup.admin_notes ? (
                <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                  <p className="text-xs text-slate-500 mb-1">Catatan Admin</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    {selectedTopup.admin_notes}
                  </p>
                </div>
              ) : null}
            </div>

            {/* Actions */}
            {(selectedTopup.status === 'pending' || selectedTopup.status === 'awaiting_confirmation') && (
              <div className="flex gap-3 p-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  onClick={() => handleReject(selectedTopup)}
                  disabled={updating === selectedTopup.id}
                  className="flex-1 py-2.5 rounded-xl border border-red-200 dark:border-red-800 text-red-600 font-semibold hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50"
                >
                  Tolak
                </button>
                <button
                  onClick={() => handleApprove(selectedTopup)}
                  disabled={updating === selectedTopup.id}
                  className="flex-1 py-2.5 rounded-xl bg-green-600 text-white font-semibold hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {updating === selectedTopup.id ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Memproses...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      Setujui
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
