import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth';
import { toast } from 'sonner';
import {
  Users, Plus, Trash2, Loader2, Mail, Shield, Copy,
  CheckCircle, XCircle, Clock, RefreshCw, Crown,
  Key, DollarSign, Columns, StickyNote,
} from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Badge } from '@/shared/components/ui/badge';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/shared/components/ui/dialog';

// ─── Types ────────────────────────────────────────────────────────────────────
interface MemberInvite {
  id: string;
  email: string;
  name: string | null;
  permissions: string[];
  token: string;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  invited_by: string | null;
  accepted_user_id: string | null;
  accepted_at: string | null;
  expires_at: string;
  created_at: string;
  inviter?: { name: string | null; email: string };
  accepter?: { name: string | null; email: string };
}

const PERMISSION_OPTIONS = [
  { id: 'all', label: 'Semua Akses', icon: Crown, color: 'text-violet-600', bg: 'bg-violet-100 dark:bg-violet-900/30', desc: 'Akses penuh ke semua fitur' },
  { id: 'finance', label: 'Keuangan', icon: DollarSign, color: 'text-emerald-600', bg: 'bg-emerald-100 dark:bg-emerald-900/30', desc: 'Catatan keuangan & laporan' },
  { id: 'kanban', label: 'Kanban', icon: Columns, color: 'text-blue-600', bg: 'bg-blue-100 dark:bg-blue-900/30', desc: 'Board kanban & task' },
  { id: 'notes', label: 'Notes', icon: StickyNote, color: 'text-amber-600', bg: 'bg-amber-100 dark:bg-amber-900/30', desc: 'Catatan & notes' },
  { id: 'accounts', label: 'Akun Premium', icon: Key, color: 'text-red-600', bg: 'bg-red-100 dark:bg-red-900/30', desc: 'Kelola akun premium' },
];

const STATUS_CONFIG = {
  pending: { label: 'Menunggu', color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400', icon: Clock },
  accepted: { label: 'Aktif', color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400', icon: CheckCircle },
  revoked: { label: 'Dicabut', color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400', icon: XCircle },
  expired: { label: 'Kadaluarsa', color: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400', icon: Clock },
};

// ─── Invite Form Modal ────────────────────────────────────────────────────────
interface InviteFormProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

function InviteFormModal({ open, onClose, onSaved }: InviteFormProps) {
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ email: '', name: '', permissions: ['kanban', 'notes'] as string[] });
  const [inviteLink, setInviteLink] = useState('');

  useEffect(() => {
    if (!open) { setForm({ email: '', name: '', permissions: ['kanban', 'notes'] }); setInviteLink(''); }
  }, [open]);

  const togglePermission = (perm: string) => {
    if (perm === 'all') {
      setForm(f => ({ ...f, permissions: f.permissions.includes('all') ? [] : ['all'] }));
      return;
    }
    setForm(f => ({
      ...f,
      permissions: f.permissions.includes(perm)
        ? f.permissions.filter(p => p !== perm && p !== 'all')
        : [...f.permissions.filter(p => p !== 'all'), perm],
    }));
  };

  const handleSave = async () => {
    if (!form.email.trim()) { toast.error('Email wajib diisi'); return; }
    if (form.permissions.length === 0) { toast.error('Pilih minimal satu akses'); return; }
    setSaving(true);
    try {
      const { data, error } = await supabase
        .from('member_invites')
        .insert({
          email: form.email.trim().toLowerCase(),
          name: form.name.trim() || null,
          permissions: form.permissions,
          invited_by: user?.id,
        })
        .select()
        .single();
      if (error) throw error;

      const link = `${window.location.origin}/invite/${data.token}`;
      setInviteLink(link);
      toast.success('Invite berhasil dibuat');
      onSaved();
    } catch (err: any) {
      toast.error(err.message || 'Gagal membuat invite');
    } finally {
      setSaving(false);
    }
  };

  const copyLink = () => {
    navigator.clipboard.writeText(inviteLink);
    toast.success('Link invite disalin');
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Invite Member Baru</DialogTitle>
          <DialogDescription>Kirim link invite untuk memberikan akses ke workspace admin</DialogDescription>
        </DialogHeader>
        {inviteLink ? (
          <div className="space-y-4 pt-2">
            <div className="text-center py-4">
              <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mx-auto mb-3">
                <CheckCircle className="w-8 h-8 text-emerald-500" />
              </div>
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">Invite Berhasil Dibuat!</h3>
              <p className="text-slate-500 text-sm mt-1">Bagikan link ini ke <strong>{form.email}</strong></p>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-3 border border-slate-200 dark:border-slate-700">
              <p className="text-xs text-slate-500 mb-2 font-medium">Link Invite (berlaku 7 hari)</p>
              <div className="flex items-center gap-2">
                <code className="text-xs font-mono flex-1 break-all text-slate-700 dark:text-slate-300">{inviteLink}</code>
                <button onClick={copyLink} className="p-2 text-primary hover:bg-primary/10 rounded-lg transition-colors flex-shrink-0">
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-3 border border-amber-200 dark:border-amber-800">
              <p className="text-xs text-amber-700 dark:text-amber-400">
                ⚠️ Link ini hanya bisa digunakan oleh <strong>{form.email}</strong>. Jangan bagikan ke orang lain.
              </p>
            </div>
            <Button onClick={onClose} className="w-full">Selesai</Button>
          </div>
        ) : (
          <div className="space-y-4 pt-2">
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Email Member *</label>
              <Input
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                placeholder="email@example.com"
                type="email"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Nama (opsional)</label>
              <Input
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="Nama member"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">Hak Akses *</label>
              <div className="space-y-2">
                {PERMISSION_OPTIONS.map(perm => {
                  const Icon = perm.icon;
                  const isSelected = form.permissions.includes(perm.id);
                  return (
                    <button
                      key={perm.id}
                      onClick={() => togglePermission(perm.id)}
                      className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all text-left ${
                        isSelected
                          ? 'border-primary bg-primary/5'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${perm.bg}`}>
                        <Icon className={`w-5 h-5 ${perm.color}`} />
                      </div>
                      <div className="flex-1">
                        <p className="font-medium text-sm text-slate-900 dark:text-white">{perm.label}</p>
                        <p className="text-xs text-slate-400">{perm.desc}</p>
                      </div>
                      {isSelected && <CheckCircle className="w-5 h-5 text-primary flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" onClick={onClose} className="flex-1">Batal</Button>
              <Button onClick={handleSave} disabled={saving} className="flex-1">
                {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Mail className="w-4 h-4 mr-2" />}
                Buat Invite
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AdminTeam() {
  const [invites, setInvites] = useState<MemberInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);

  const fetchInvites = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('member_invites')
        .select(`
          *,
          inviter:invited_by(name, email),
          accepter:accepted_user_id(name, email)
        `)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setInvites(data || []);
    } catch (err: any) {
      toast.error('Gagal memuat data member');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchInvites(); }, [fetchInvites]);

  const revokeInvite = async (id: string) => {
    setRevoking(id);
    try {
      const { error } = await supabase
        .from('member_invites')
        .update({ status: 'revoked' })
        .eq('id', id);
      if (error) throw error;
      toast.success('Akses dicabut');
      fetchInvites();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setRevoking(null);
    }
  };

  const copyInviteLink = (token: string) => {
    const link = `${window.location.origin}/invite/${token}`;
    navigator.clipboard.writeText(link);
    toast.success('Link invite disalin');
  };

  const activeMembers = invites.filter(i => i.status === 'accepted');
  const pendingInvites = invites.filter(i => i.status === 'pending');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-6 h-6 sm:w-7 sm:h-7 text-blue-500" /> Tim & Akses
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">Kelola member yang bisa mengakses fitur workspace admin</p>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <Button variant="outline" size="sm" onClick={fetchInvites}>
            <RefreshCw className="w-4 h-4 sm:mr-2" /><span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button size="sm" onClick={() => setShowForm(true)}>
            <Plus className="w-4 h-4 sm:mr-2" /><span className="hidden sm:inline">Invite Member</span>
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4">
        {[
          { label: 'Member Aktif', value: activeMembers.length, color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-900/20' },
          { label: 'Invite Pending', value: pendingInvites.length, color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/20' },
          { label: 'Total Invite', value: invites.length, color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-900/20' },
          { label: 'Dicabut/Expired', value: invites.filter(i => i.status === 'revoked' || i.status === 'expired').length, color: 'text-slate-500', bg: 'bg-slate-50 dark:bg-slate-800' },
        ].map(s => (
          <div key={s.label} className={`${s.bg} rounded-xl sm:rounded-2xl p-3 sm:p-4 text-center`}>
            <p className={`text-xl sm:text-2xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 sm:mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Permission Legend */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
        <h3 className="font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-2 text-sm sm:text-base">
          <Shield className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />Hak Akses yang Tersedia
        </h3>
        <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-3">
          {PERMISSION_OPTIONS.map(perm => {
            const Icon = perm.icon;
            return (
              <div key={perm.id} className={`${perm.bg} rounded-xl p-2 sm:p-3 text-center`}>
                <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${perm.color} mx-auto mb-1`} />
                <p className={`text-[10px] sm:text-xs font-semibold ${perm.color} leading-tight`}>{perm.label}</p>
                <p className="text-[9px] sm:text-[10px] text-slate-400 mt-0.5 hidden sm:block">{perm.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Invites List */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-4 sm:px-5 py-3 sm:py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm sm:text-base">Semua Invite</h3>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : invites.length === 0 ? (
          <div className="text-center py-16">
            <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 font-medium">Belum ada member</p>
            <p className="text-slate-400 text-sm mt-1">Klik "Invite Member" untuk menambah anggota tim</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {invites.map(invite => {
              const statusCfg = STATUS_CONFIG[invite.status];
              const StatusIcon = statusCfg.icon;
              const isExpired = new Date(invite.expires_at) < new Date() && invite.status === 'pending';

              return (
                <div key={invite.id} className="p-3 sm:p-4 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                  <div className="flex items-start gap-3">
                    {/* Avatar */}
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center text-white font-semibold flex-shrink-0 text-sm">
                      {(invite.name || invite.email).charAt(0).toUpperCase()}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-medium text-sm text-slate-900 dark:text-white truncate">
                          {invite.name || invite.email}
                        </span>
                        <Badge className={`${statusCfg.color} text-[10px]`}>
                          <StatusIcon className="w-3 h-3 mr-1" />
                          {isExpired ? 'Kadaluarsa' : statusCfg.label}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">{invite.email}</p>
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        {/* Permissions */}
                        <div className="flex gap-1 flex-wrap">
                          {invite.permissions.map(perm => {
                            const p = PERMISSION_OPTIONS.find(o => o.id === perm);
                            return p ? (
                              <span key={perm} className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${p.bg} ${p.color}`}>
                                {p.label}
                              </span>
                            ) : null;
                          })}
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {invite.status === 'accepted' && invite.accepted_at
                            ? `Diterima ${new Date(invite.accepted_at).toLocaleDateString('id-ID')}`
                            : invite.status === 'pending'
                            ? `Berlaku s/d ${new Date(invite.expires_at).toLocaleDateString('id-ID')}`
                            : `Dibuat ${new Date(invite.created_at).toLocaleDateString('id-ID')}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions — full width on mobile */}
                  {(invite.status === 'pending' || invite.status === 'accepted') && (
                    <div className="flex gap-2 mt-2.5 ml-12">
                      {invite.status === 'pending' && !isExpired && (
                        <button
                          onClick={() => copyInviteLink(invite.token)}
                          className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-primary/10 hover:text-primary rounded-lg text-xs font-medium transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />Copy Link
                        </button>
                      )}
                      <button
                        onClick={() => revokeInvite(invite.id)}
                        disabled={revoking === invite.id}
                        className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 bg-red-50 dark:bg-red-900/20 text-red-600 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
                      >
                        {revoking === invite.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                        Cabut
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Info Box */}
      <div className="bg-blue-50 dark:bg-blue-900/20 rounded-2xl p-5 border border-blue-200 dark:border-blue-800">
        <h4 className="font-semibold text-blue-800 dark:text-blue-300 mb-2 flex items-center gap-2">
          <Shield className="w-5 h-5" />Cara Kerja Invite System
        </h4>
        <ul className="space-y-1.5 text-sm text-blue-700 dark:text-blue-400">
          <li>• Admin membuat invite dengan memilih email dan hak akses</li>
          <li>• Link invite dikirim ke email member (berlaku 7 hari)</li>
          <li>• Member klik link → login/register → akses otomatis diberikan</li>
          <li>• Admin bisa mencabut akses kapan saja dari halaman ini</li>
          <li>• Member hanya bisa akses fitur sesuai hak akses yang diberikan</li>
        </ul>
      </div>

      <InviteFormModal open={showForm} onClose={() => setShowForm(false)} onSaved={fetchInvites} />
    </div>
  );
}
