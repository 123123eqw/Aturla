import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth';
import { formatPrice } from '@/data/products';
import {
  Loader2,
  MessageCircle,
  Clock,
  CheckCircle,
  XCircle,
  ArrowLeft,
  Shield,
  Zap,
  Upload,
  ImageIcon,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';

interface TopupData {
  id: string;
  invoice_code: string;
  amount: number;
  method: string;
  status: 'pending' | 'awaiting_confirmation' | 'approved' | 'rejected';
  payment_proof_url?: string | null;
  confirmed_at?: string | null;
  created_at: string;
}

export default function TopUpInvoice() {
  const { id } = useParams<{ id: string }>(); // This is now invoice_code from URL
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [topup, setTopup] = useState<TopupData | null>(null);
  const [timeLeft, setTimeLeft] = useState(15 * 60); // 15 minutes
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [markingPaid, setMarkingPaid] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [proofPreview, setProofPreview] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      fetchTopup();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Set document title immediately
  useEffect(() => {
    const shortId = id ? id.slice(0, 8).toUpperCase() : '';
    document.title = `Invoice Top Up ${shortId} - Zuxop Store`;
  }, [id]);

  // Poll for topup status changes.
  // wallet_topups is excluded from Supabase Realtime publication to save DB load,
  // so we poll instead. 15s is fast enough for a human waiting on a payment screen;
  // 5s was generating 12 req/min per user — 3× more than necessary.
  useEffect(() => {
    if (!topup?.id || !user) return;

    const interval = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;

      const { data } = await supabase
        .from('wallet_topups')
        .select('id, status, amount, invoice_code, method, payment_proof_url, confirmed_at, created_at')
        .eq('id', topup.id)
        .single();

      if (data && data.status !== topup.status) {
        const newData = data as TopupData;
        setTopup(newData);

        if (topup.status === 'pending' && newData.status === 'approved') {
          toast.success(`Top up ${formatPrice(newData.amount)} berhasil!`, {
            description: 'Saldo telah ditambahkan ke wallet Anda.',
            duration: 5000,
          });
          if ('Audio' in window) {
            const audio = new Audio('/sounds/notification.mp3');
            audio.play().catch(() => { });
          }
        } else if (topup.status === 'pending' && newData.status === 'rejected') {
          toast.error(`Top up ${formatPrice(newData.amount)} ditolak`, {
            description: 'Silakan hubungi admin untuk informasi lebih lanjut.',
            duration: 5000,
          });
        }
      }
    }, 15_000); // 15s — was 5s (3× reduction in Supabase read ops)

    return () => clearInterval(interval);
  }, [topup?.id, topup?.status, user]);

  // Countdown timer
  useEffect(() => {
    if (topup?.status !== 'pending') return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [topup?.status]);

  const fetchTopup = async () => {
    try {
      setLoading(true);

      // Try fetching by invoice_code first (new format: ZXUPXXXX)
      // Fallback to id for backward compatibility with old UUID-based URLs
      let query = (supabase.from('wallet_topups') as any).select('*');

      if (id && id.length <= 8 && id.startsWith('ZXUP')) {
        // New format: invoice_code
        query = query.eq('invoice_code', id);
      } else if (id && id.length === 36) {
        // Old format: UUID
        query = query.eq('id', id);
      } else {
        // Try invoice_code first, fallback to id
        query = query.or(`invoice_code.eq.${id},id.eq.${id}`);
      }

      const { data, error } = await query.single();

      if (error) throw error;
      setTopup(data);
      if (data.payment_proof_url) {
        setProofPreview(data.payment_proof_url);
      }
    } catch (error) {
      console.error('Error fetching topup:', error);
      toast.error('Gagal memuat data top up');
      navigate('/dashboard/wallet');
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleMarkPaid = async () => {
    if (!topup) return;
    try {
      setMarkingPaid(true);

      // Update status to 'awaiting_confirmation' in database
      const { error: updateError } = await (supabase
        .from('wallet_topups') as any)
        .update({ status: 'awaiting_confirmation', confirmed_at: new Date().toISOString() })
        .eq('id', topup.id);

      if (updateError) {
        console.error('Error updating topup status:', updateError);
        toast.error('Gagal mengupdate status. Silakan coba lagi.');
        return;
      }

      // Update local state immediately
      setTopup(prev => prev ? { ...prev, status: 'awaiting_confirmation' as any } : null);

      // Send notification to all admin users
      const formattedAmount = new Intl.NumberFormat('id-ID', {
        style: 'currency', currency: 'IDR', minimumFractionDigits: 0,
      }).format(topup.amount);

      // Fetch all admin user IDs
      const { data: admins } = await supabase
        .from('profiles')
        .select('id')
        .eq('role', 'admin');

      if (admins && admins.length > 0) {
        const adminNotifications = admins.map((admin: any) => ({
          user_id: admin.id,
          type: 'admin_alert',
          title: '💰 User Sudah Transfer Top Up',
          body: `${profile?.name || user?.email || 'User'} sudah transfer top up ${formattedAmount} via ${topup.method === 'qris' ? 'QRIS' : 'Transfer Manual'}. Harap segera konfirmasi.`,
          link: `/admin/topups`,
          is_read: false,
          metadata: {
            topup_id: topup.id,
            invoice_code: topup.invoice_code,
            user_id: user?.id,
            user_email: user?.email,
            user_name: profile?.name,
            amount: topup.amount,
            method: topup.method,
            action: 'awaiting_confirmation',
          },
        }));

        await supabase.from('notifications').insert(adminNotifications as any);
      }

      toast.success('Konfirmasi terkirim! Admin akan memproses top up Anda.');
    } catch (error) {
      toast.error('Gagal mengirim konfirmasi');
    } finally {
      setMarkingPaid(false);
    }
  };

  const handleUploadProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !topup) return;

    // Validate file
    if (!file.type.startsWith('image/')) {
      toast.error('Hanya file gambar yang diperbolehkan');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ukuran file maksimal 5MB');
      return;
    }

    setUploading(true);

    try {
      // Create a preview
      const reader = new FileReader();
      reader.onload = (ev) => setProofPreview(ev.target?.result as string);
      reader.readAsDataURL(file);

      // Upload to Supabase Storage
      const fileExt = file.name.split('.').pop();
      const fileName = `topup_${topup.id.slice(0, 8)}_${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('zuxop-payment')
        .upload(fileName, file, { cacheControl: '3600', upsert: true });

      if (uploadError) {
        toast.error(`Gagal upload: ${uploadError.message}`);
        setUploading(false);
        return;
      }

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('zuxop-payment')
        .getPublicUrl(fileName);

      const publicUrl = urlData.publicUrl;

      // Save URL to wallet_topups
      await (supabase
        .from('wallet_topups') as any)
        .update({ payment_proof_url: publicUrl })
        .eq('id', topup.id);

      setTopup(prev => prev ? { ...prev, payment_proof_url: publicUrl } : null);
      setProofPreview(publicUrl);
      toast.success('Bukti transfer berhasil diupload!');
    } catch (err) {
      toast.error('Gagal mengupload bukti transfer. Silakan coba lagi.');
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Helmet><title>Invoice Top Up {id ? id.slice(0, 8).toUpperCase() : ''} - Zuxop Store</title></Helmet>
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-sm text-slate-500">Memuat invoice...</p>
        </div>
      </div>
    );
  }

  if (!topup) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
            Invoice Tidak Ditemukan
          </h2>
          <Link
            to="/dashboard/wallet"
            className="text-primary hover:underline"
          >
            Kembali ke Wallet
          </Link>
        </div>
      </div>
    );
  }

  // If already approved or rejected - show detailed receipt
  if (topup.status === 'approved' || topup.status === 'rejected') {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 px-4">
        <Helmet><title>Invoice Top Up {topup.invoice_code} - Zuxop Store</title></Helmet>
        <div className="max-w-md mx-auto">
          {/* Back Button */}
          <Link
            to="/dashboard/wallet"
            className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400 hover:text-primary mb-6 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Wallet
          </Link>

          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl overflow-hidden">
            {/* Header */}
            <div className={`p-8 text-center ${topup.status === 'approved'
                ? 'bg-gradient-to-r from-green-500 to-emerald-500'
                : 'bg-gradient-to-r from-red-500 to-rose-500'
              } text-white`}>
              {topup.status === 'approved' ? (
                <CheckCircle className="w-16 h-16 mx-auto mb-4" />
              ) : (
                <XCircle className="w-16 h-16 mx-auto mb-4" />
              )}
              <h2 className="text-2xl font-bold mb-2">
                {topup.status === 'approved' ? 'Top Up Berhasil!' : 'Top Up Ditolak'}
              </h2>
              <p className="text-4xl font-bold">{formatPrice(topup.amount)}</p>
            </div>

            {/* Details */}
            <div className="p-6 space-y-4">
              <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-500">Invoice ID</span>
                  <span className="font-mono font-medium text-slate-900 dark:text-white">
                    #{topup.invoice_code}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-500">Metode</span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    {topup.method === 'qris' ? 'QRIS' : 'Transfer Manual'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-500">Tanggal Request</span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    {new Date(topup.created_at).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-500">Status</span>
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${topup.status === 'approved'
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                      : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                    }`}>
                    {topup.status === 'approved' ? (
                      <>
                        <CheckCircle className="w-3 h-3" />
                        Disetujui
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3 h-3" />
                        Ditolak
                      </>
                    )}
                  </span>
                </div>
              </div>

              {/* Success Message */}
              {topup.status === 'approved' && (
                <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-green-800 dark:text-green-200">
                      <p className="font-semibold mb-1">Saldo telah ditambahkan!</p>
                      <p>Saldo sebesar {formatPrice(topup.amount)} telah berhasil ditambahkan ke wallet Anda.</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Rejected Message */}
              {topup.status === 'rejected' && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    <XCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-red-800 dark:text-red-200">
                      <p className="font-semibold mb-1">Top up ditolak</p>
                      <p>Silakan hubungi admin jika ada pertanyaan atau coba lakukan top up ulang.</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Riwayat Timeline */}
              <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
                <h4 className="font-bold text-slate-900 dark:text-white text-sm mb-4 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-primary" />
                  Riwayat Transaksi
                </h4>
                <div className="space-y-0">
                  {/* Step: Request dibuat */}
                  <div className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center">
                        <CheckCircle className="w-4 h-4 text-white" />
                      </div>
                      <div className="w-0.5 flex-1 bg-blue-500"></div>
                    </div>
                    <div className="pb-6">
                      <p className="font-semibold text-slate-900 dark:text-white text-sm">Top Up Dibuat</p>
                      <p className="text-xs text-slate-500">
                        {new Date(topup.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>

                  {/* Step: Pembayaran */}
                  <div className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div className="w-8 h-8 rounded-full bg-amber-500 flex items-center justify-center">
                        <CheckCircle className="w-4 h-4 text-white" />
                      </div>
                      <div className={`w-0.5 flex-1 ${topup.status === 'approved' ? 'bg-emerald-500' : 'bg-red-500'}`}></div>
                    </div>
                    <div className="pb-6">
                      <p className="font-semibold text-slate-900 dark:text-white text-sm">Pembayaran Diterima</p>
                      <p className="text-xs text-slate-500">Bukti pembayaran telah diterima</p>
                    </div>
                  </div>

                  {/* Step: Konfirmasi */}
                  <div className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${topup.status === 'approved' ? 'bg-emerald-500' : 'bg-red-500'
                        }`}>
                        {topup.status === 'approved' ? (
                          <CheckCircle className="w-4 h-4 text-white" />
                        ) : (
                          <XCircle className="w-4 h-4 text-white" />
                        )}
                      </div>
                    </div>
                    <div className="pb-2">
                      <p className={`font-semibold text-sm ${topup.status === 'approved' ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300'
                        }`}>
                        {topup.status === 'approved' ? 'Saldo Ditambahkan ✅' : 'Ditolak ❌'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {topup.status === 'approved'
                          ? `Saldo ${formatPrice(topup.amount)} telah masuk ke wallet`
                          : 'Hubungi admin untuk info lebih lanjut'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* WhatsApp Confirmation Button */}
              <a
                href={`https://wa.me/6285830277488?text=${encodeURIComponent(
                  `Halo Admin Zuxop 👋\n\nSaya ingin konfirmasi top up wallet:\n\n📋 Invoice: #${topup.invoice_code}\n👤 Nama: ${profile?.name || 'User'}\n📧 Email: ${user?.email || '-'}\n💰 Jumlah: ${formatPrice(topup.amount)}\n💳 Metode: ${topup.method === 'qris' ? 'QRIS' : 'Transfer Manual'}\n📊 Status: ${topup.status === 'approved' ? 'Disetujui ✅' : 'Ditolak ❌'}\n📅 Tanggal: ${new Date(topup.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-3 w-full py-3 bg-gradient-to-r from-green-500 to-emerald-500 text-white font-semibold rounded-xl hover:shadow-lg hover:shadow-green-500/25 transition-all duration-300 hover:-translate-y-0.5"
              >
                <MessageCircle className="w-5 h-5" />
                Konfirmasi via WhatsApp
              </a>

              <Link
                to="/dashboard/wallet"
                className="flex items-center justify-center gap-2 w-full py-3 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
                Kembali ke Wallet
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Awaiting confirmation - user has clicked "Sudah Transfer"
  if (topup.status === 'awaiting_confirmation') {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 px-4">
        <Helmet><title>Menunggu Konfirmasi - #{topup.invoice_code} | Zuxop Store</title></Helmet>
        <div className="max-w-md mx-auto">
          <Link
            to="/dashboard/wallet"
            className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400 hover:text-primary mb-6 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Wallet
          </Link>

          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl overflow-hidden">
            {/* Header - Waiting */}
            <div className="bg-gradient-to-r from-amber-500 to-orange-500 p-8 text-center text-white">
              <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-white/20 flex items-center justify-center">
                <Clock className="w-10 h-10 text-white animate-pulse" />
              </div>
              <h2 className="text-2xl font-bold mb-2">Menunggu Konfirmasi</h2>
              <p className="text-lg opacity-90">Top Up {formatPrice(topup.amount)}</p>
            </div>

            {/* Details */}
            <div className="p-6 space-y-4">
              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <Shield className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-800 dark:text-amber-200">
                    <p className="font-semibold mb-1">Pembayaran sedang diverifikasi</p>
                    <p>Admin akan memproses top up Anda dalam 1-15 menit. Anda akan mendapat notifikasi saat saldo ditambahkan.</p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-500">Invoice</span>
                  <span className="font-mono font-medium text-slate-900 dark:text-white">#{topup.invoice_code}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-500">Jumlah</span>
                  <span className="font-bold text-slate-900 dark:text-white">{formatPrice(topup.amount)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-500">Metode</span>
                  <span className="font-medium text-slate-900 dark:text-white">{topup.method === 'qris' ? 'QRIS' : 'Transfer Manual'}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-500">Status</span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                    <Clock className="w-3 h-3" />
                    Menunggu Konfirmasi
                  </span>
                </div>
              </div>

              {/* WhatsApp follow-up */}
              <a
                href={`https://wa.me/6285830277488?text=${encodeURIComponent(
                  `Halo Admin Zuxop 👋\n\nSaya sudah transfer top up wallet:\n\n📋 Invoice: #${topup.invoice_code}\n👤 Nama: ${profile?.name || 'User'}\n💰 Jumlah: ${formatPrice(topup.amount)}\n\n✅ Mohon segera diproses. Terima kasih!`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-3 w-full py-3 bg-[#25D366] hover:bg-[#20BD5A] text-white font-semibold rounded-xl transition-all"
              >
                <MessageCircle className="w-5 h-5" />
                Follow Up via WhatsApp
              </a>

              <Link
                to="/dashboard/wallet"
                className="flex items-center justify-center gap-2 w-full py-3 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
                Kembali ke Wallet
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 px-4">
      <Helmet><title>Invoice Top Up {topup.invoice_code} - Zuxop Store</title></Helmet>
      <div className="max-w-lg mx-auto">
        {/* Back Button */}
        <Link
          to="/dashboard/wallet"
          className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400 hover:text-primary mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Wallet
        </Link>

        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl overflow-hidden">
          {/* Header with Timer */}
          <div className="bg-gradient-to-r from-violet-600 to-indigo-600 p-6 text-white">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-sm opacity-80">Invoice Top Up</p>
                <p className="text-xs opacity-60 font-mono">
                  #{topup.invoice_code}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs opacity-80">Selesaikan dalam</p>
                <p className={`text-2xl font-bold font-mono ${timeLeft < 300 ? 'text-yellow-300' : ''}`}>
                  {formatTime(timeLeft)}
                </p>
              </div>
            </div>
            <div className="border-t border-white/20 pt-4">
              <p className="text-sm opacity-80">Total Pembayaran</p>
              <p className="text-4xl font-bold">{formatPrice(topup.amount)}</p>
            </div>
          </div>

          {/* Payment Content */}
          <div className="p-4 space-y-4">

            {/* Cara Pembayaran Title */}
            <div className="text-center">
              <h3 className="font-bold text-slate-900 dark:text-white text-lg">Cara Pembayaran</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Ikuti 4 langkah di bawah ini</p>
            </div>

            {/* Step 1: Bayar - QRIS */}
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-sm">1</div>
                <div>
                  <h4 className="font-semibold text-slate-900 dark:text-white text-sm">Bayar</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Scan QRIS untuk membayar</p>
                </div>
              </div>

              {/* QR Code - Clickable to download */}
              <div
                className="bg-white p-3 rounded-xl mx-auto w-fit cursor-pointer hover:shadow-lg transition-shadow group"
                onClick={() => {
                  const link = document.createElement('a');
                  link.href = '/images/qris-code.png';
                  link.download = `QRIS-TopUp-${topup.invoice_code}.png`;
                  link.click();
                  toast.success('QR Code berhasil didownload!');
                }}
              >
                <img
                  src="/images/qris-code.png"
                  alt="QRIS Code"
                  className="w-56 h-56 sm:w-64 sm:h-64 mx-auto"
                  onError={(e) => {
                    e.currentTarget.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="288" height="288"%3E%3Crect fill="%23f0f0f0" width="288" height="288"/%3E%3Ctext x="50%25" y="50%25" dominant-baseline="middle" text-anchor="middle" font-family="monospace" font-size="16" fill="%23999"%3EQRIS%3C/text%3E%3C/svg%3E';
                  }}
                />
              </div>
              <p className="text-center text-xs text-slate-500 dark:text-slate-400 mt-2">Klik gambar untuk download QR Payment</p>
            </div>

            {/* Steps 2-4: Step 2 & 3 side by side, Step 4 full width below */}
            <div className="space-y-3">
              {/* Row: Step 2 + Step 3 side by side */}
              <div className="grid grid-cols-2 gap-3">
                {/* Step 2: Upload Bukti */}
                <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-7 h-7 rounded-full bg-purple-500 text-white flex items-center justify-center font-bold text-xs">2</div>
                    <div>
                      <h4 className="font-semibold text-slate-900 dark:text-white text-sm">Upload Bukti</h4>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">Screenshot transfer</p>
                    </div>
                  </div>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-purple-500 hover:bg-purple-600 disabled:bg-purple-400 text-white rounded-xl font-semibold transition-all text-sm active:scale-[0.98]"
                  >
                    {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    {proofPreview ? 'Ganti' : 'Upload'}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadProof}
                    className="hidden"
                  />
                  {proofPreview && (
                    <div className="mt-2 p-1.5 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg flex items-center gap-1.5">
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span className="text-[10px] text-emerald-700 dark:text-emerald-300">Uploaded ✓</span>
                    </div>
                  )}
                </div>

                {/* Step 3: Konfirmasi WhatsApp */}
                <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-7 h-7 rounded-full bg-[#25D366] text-white flex items-center justify-center font-bold text-xs">3</div>
                    <div>
                      <h4 className="font-semibold text-slate-900 dark:text-white text-sm">Konfirmasi WA</h4>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">Kirim ke admin</p>
                    </div>
                  </div>
                  <a
                    href={`https://wa.me/6285830277488?text=${encodeURIComponent(
                      `Halo Admin Zuxop 👋\n\nSaya ingin konfirmasi top up wallet:\n\n📋 Invoice: #${topup.invoice_code}\n👤 Nama: ${profile?.name || 'User'}\n📧 Email: ${user?.email || '-'}\n💰 Jumlah: ${formatPrice(topup.amount)}\n💳 Metode: QRIS\n\nBerikut bukti pembayaran saya:`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-[#25D366] hover:bg-[#20BD5A] text-white rounded-xl font-semibold transition-all text-sm active:scale-[0.98]"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Konfirmasi
                  </a>
                </div>
              </div>

              {/* Step 4: Sudah Bayar - Full width below */}
              <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 rounded-2xl p-4 border-2 border-emerald-200 dark:border-emerald-800">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-sm">4</div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-emerald-800 dark:text-emerald-200 text-sm">WAJIB: Klik Sudah Bayar</h4>
                    <p className="text-xs text-emerald-600 dark:text-emerald-400">Langkah terakhir agar top up diproses</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowConfirmDialog(true)}
                  disabled={markingPaid}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3.5 bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-400 text-white rounded-xl font-bold text-base transition-all active:scale-[0.98] shadow-lg shadow-emerald-200 dark:shadow-emerald-900/50"
                >
                  {markingPaid ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
                  Sudah Transfer
                </button>
              </div>
            </div>

            {/* Payment Proof Preview */}
            {proofPreview && (
              <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center">
                    <ImageIcon className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex-1">
                    <span className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">Bukti Transfer</span>
                    <p className="text-xs text-emerald-600 dark:text-emerald-400">Berhasil diupload</p>
                  </div>
                </div>
                <img
                  src={proofPreview}
                  alt="Bukti Transfer"
                  className="w-full max-h-48 object-contain rounded-lg bg-white"
                />
              </div>
            )}

            {/* Riwayat / History Timeline */}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
              <h4 className="font-bold text-slate-900 dark:text-white text-sm mb-4 flex items-center gap-2">
                <Clock className="w-4 h-4 text-primary" />
                Riwayat Transaksi
              </h4>
              <div className="space-y-0">
                {/* Step: Request dibuat */}
                <div className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center">
                      <CheckCircle className="w-4 h-4 text-white" />
                    </div>
                    <div className="w-0.5 flex-1 bg-slate-200 dark:bg-slate-700"></div>
                  </div>
                  <div className="pb-6">
                    <p className="font-semibold text-slate-900 dark:text-white text-sm">Top Up Dibuat</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {new Date(topup.created_at).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Nominal: {formatPrice(topup.amount)}
                    </p>
                  </div>
                </div>

                {/* Step: Menunggu Pembayaran */}
                <div className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div className="w-8 h-8 rounded-full bg-amber-500 animate-pulse flex items-center justify-center">
                      <Clock className="w-4 h-4 text-white" />
                    </div>
                    <div className="w-0.5 flex-1 bg-slate-200 dark:bg-slate-700"></div>
                  </div>
                  <div className="pb-6">
                    <p className="font-semibold text-slate-900 dark:text-white text-sm">Menunggu Pembayaran</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Silakan lakukan pembayaran sesuai instruksi di atas</p>
                  </div>
                </div>

                {/* Step: Konfirmasi Admin */}
                <div className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center">
                      <Clock className="w-4 h-4 text-slate-400" />
                    </div>
                  </div>
                  <div className="pb-2">
                    <p className="font-semibold text-sm text-slate-500 dark:text-slate-400">Menunggu Konfirmasi Admin</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Admin akan memverifikasi pembayaran Anda</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Trust Badges */}
            <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="text-center">
                <div className="w-10 h-10 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center mb-2">
                  <Shield className="w-5 h-5 text-emerald-600" />
                </div>
                <p className="text-xs text-slate-500">Aman</p>
              </div>
              <div className="text-center">
                <div className="w-10 h-10 mx-auto rounded-full bg-blue-100 dark:bg-blue-950/50 flex items-center justify-center mb-2">
                  <Clock className="w-5 h-5 text-blue-600" />
                </div>
                <p className="text-xs text-slate-500">24 Jam</p>
              </div>
              <div className="text-center">
                <div className="w-10 h-10 mx-auto rounded-full bg-purple-100 dark:bg-purple-950/50 flex items-center justify-center mb-2">
                  <Zap className="w-5 h-5 text-purple-600" />
                </div>
                <p className="text-xs text-slate-500">Instan</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Custom Confirmation Dialog */}
      {showConfirmDialog && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-start gap-4 mb-4">
              <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                  Konfirmasi Pembayaran
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Apakah Anda sudah transfer dan siap mengirim bukti pembayaran?
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowConfirmDialog(false)}
                className="flex-1 px-4 py-3 rounded-xl font-semibold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
              >
                Belum
              </button>
              <button
                onClick={() => {
                  setShowConfirmDialog(false);
                  handleMarkPaid();
                }}
                className="flex-1 px-4 py-3 rounded-xl font-semibold bg-gradient-to-r from-green-600 to-green-700 text-white hover:from-green-700 hover:to-green-800 transition-all shadow-lg"
              >
                Sudah
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
