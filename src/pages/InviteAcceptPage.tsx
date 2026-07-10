import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth';
import { Loader2, CheckCircle, XCircle, Shield, Crown, DollarSign, Columns, StickyNote, Key } from 'lucide-react';
import { toast } from 'sonner';

const PERMISSION_LABELS: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  all: { label: 'Semua Akses', icon: Crown, color: 'text-violet-600' },
  finance: { label: 'Keuangan', icon: DollarSign, color: 'text-emerald-600' },
  kanban: { label: 'Kanban & Task', icon: Columns, color: 'text-blue-600' },
  notes: { label: 'Notes', icon: StickyNote, color: 'text-amber-600' },
  accounts: { label: 'Akun Premium', icon: Key, color: 'text-red-600' },
};

interface InviteData {
  id: string;
  email: string;
  name: string | null;
  permissions: string[];
  status: string;
  expires_at: string;
}

export default function InviteAcceptPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { user, profile, loading: authLoading } = useAuth();
  const [invite, setInvite] = useState<InviteData | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState('');
  const [accepted, setAccepted] = useState(false);

  // Fetch invite data
  useEffect(() => {
    if (!token) { setError('Token invite tidak valid'); setLoading(false); return; }

    const fetchInvite = async () => {
      const { data, error } = await supabase
        .from('member_invites')
        .select('id, email, name, permissions, status, expires_at')
        .eq('token', token)
        .single();

      if (error || !data) {
        setError('Invite tidak ditemukan atau sudah tidak berlaku');
      } else if (data.status !== 'pending') {
        setError(
          data.status === 'accepted' ? 'Invite ini sudah diterima sebelumnya' :
          data.status === 'revoked' ? 'Invite ini telah dicabut oleh admin' :
          'Invite ini sudah kadaluarsa'
        );
      } else if (new Date(data.expires_at) < new Date()) {
        setError('Invite ini sudah kadaluarsa (berlaku 7 hari)');
      } else {
        setInvite(data);
      }
      setLoading(false);
    };

    fetchInvite();
  }, [token]);

  const handleAccept = async () => {
    if (!user) {
      // Redirect to login with return URL
      navigate(`/login?redirect=/invite/${token}`);
      return;
    }

    setAccepting(true);
    try {
      const { data, error } = await supabase.rpc('accept_member_invite', { p_token: token });
      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      setAccepted(true);
      toast.success('Akses workspace berhasil diterima!');
    } catch (err: any) {
      toast.error(err.message || 'Gagal menerima invite');
    } finally {
      setAccepting(false);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>Terima Invite Workspace — Zuxop</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-violet-50 dark:from-slate-950 dark:to-violet-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-gradient-to-br from-[#685AFF] to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg shadow-violet-500/30">
              <Shield className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Zuxop Workspace</h1>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {error ? (
              /* Error State */
              <div className="p-8 text-center">
                <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                  <XCircle className="w-8 h-8 text-red-500" />
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Invite Tidak Valid</h2>
                <p className="text-slate-500 text-sm mb-6">{error}</p>
                <Link
                  to="/"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 transition-colors"
                >
                  Kembali ke Beranda
                </Link>
              </div>
            ) : accepted ? (
              /* Success State */
              <div className="p-8 text-center">
                <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle className="w-8 h-8 text-emerald-500" />
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Selamat Datang! 🎉</h2>
                <p className="text-slate-500 text-sm mb-6">
                  Akses workspace berhasil diterima. Kamu sekarang bisa mengakses fitur yang diberikan.
                </p>
                <div className="flex gap-3">
                  <Link
                    to="/admin/kanban"
                    className="flex-1 py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 transition-colors text-center text-sm"
                  >
                    Buka Workspace
                  </Link>
                  <Link
                    to="/"
                    className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-center text-sm"
                  >
                    Beranda
                  </Link>
                </div>
              </div>
            ) : invite ? (
              /* Invite Details */
              <div className="p-6">
                {/* Header */}
                <div className="text-center mb-6">
                  <div className="w-14 h-14 bg-violet-100 dark:bg-violet-900/30 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <Shield className="w-7 h-7 text-violet-600" />
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    Kamu Diundang ke Workspace
                  </h2>
                  <p className="text-slate-500 text-sm mt-1">
                    Invite untuk <strong>{invite.email}</strong>
                  </p>
                </div>

                {/* Permissions */}
                <div className="bg-slate-50 dark:bg-slate-800 rounded-2xl p-4 mb-5">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                    Hak Akses yang Diberikan
                  </p>
                  <div className="space-y-2">
                    {invite.permissions.map(perm => {
                      const cfg = PERMISSION_LABELS[perm];
                      if (!cfg) return null;
                      const Icon = cfg.icon;
                      return (
                        <div key={perm} className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-white dark:bg-slate-700 rounded-lg flex items-center justify-center shadow-sm">
                            <Icon className={`w-4 h-4 ${cfg.color}`} />
                          </div>
                          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{cfg.label}</span>
                          <CheckCircle className="w-4 h-4 text-emerald-500 ml-auto" />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Expiry */}
                <p className="text-xs text-slate-400 text-center mb-5">
                  Invite berlaku hingga {new Date(invite.expires_at).toLocaleDateString('id-ID', {
                    day: 'numeric', month: 'long', year: 'numeric',
                  })}
                </p>

                {/* User check */}
                {user ? (
                  <>
                    {/* Check email match */}
                    {user.email?.toLowerCase() !== invite.email.toLowerCase() ? (
                      <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-3 border border-amber-200 dark:border-amber-800 mb-4">
                        <p className="text-xs text-amber-700 dark:text-amber-400">
                          ⚠️ Kamu login sebagai <strong>{user.email}</strong>, tapi invite ini untuk <strong>{invite.email}</strong>.
                          Pastikan login dengan akun yang benar.
                        </p>
                      </div>
                    ) : null}

                    <button
                      onClick={handleAccept}
                      disabled={accepting || user.email?.toLowerCase() !== invite.email.toLowerCase()}
                      className="w-full py-3.5 bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-violet-500/20"
                    >
                      {accepting ? (
                        <><Loader2 className="w-5 h-5 animate-spin" />Memproses...</>
                      ) : (
                        <><CheckCircle className="w-5 h-5" />Terima & Aktifkan Akses</>
                      )}
                    </button>
                  </>
                ) : (
                  <>
                    <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-3 border border-blue-200 dark:border-blue-800 mb-4">
                      <p className="text-xs text-blue-700 dark:text-blue-400">
                        Login atau daftar dengan email <strong>{invite.email}</strong> untuk menerima invite ini.
                      </p>
                    </div>
                    <div className="flex gap-3">
                      <Link
                        to={`/login?redirect=/invite/${token}`}
                        className="flex-1 py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 transition-colors text-center text-sm"
                      >
                        Login
                      </Link>
                      <Link
                        to={`/register?redirect=/invite/${token}`}
                        className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-center text-sm"
                      >
                        Daftar
                      </Link>
                    </div>
                  </>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}
