import { useEffect, useState, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth';
import { formatPrice } from '@/data/products';
import { toast } from 'sonner';
import {
  Key, Plus, Edit2, Trash2, Loader2, Eye, EyeOff, Search,
  Filter, ChevronDown, ChevronRight, Shield, Calendar, User,
  Phone, Mail, Clock, CheckCircle, XCircle, AlertTriangle,
  Archive, RotateCcw, MoreHorizontal, Copy, ExternalLink,
  Smartphone, Package, Tag, Star,
} from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Badge } from '@/shared/components/ui/badge';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/shared/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/shared/components/ui/select';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';

// ─── Types ────────────────────────────────────────────────────────────────────
interface PremiumApp {
  id: string; name: string; icon_url: string | null;
  category: string; color: string; is_active: boolean;
}
interface PremiumAccount {
  id: string; email: string; password_encrypted: string;
  app_id: string; email_status: 'active' | 'inactive' | 'login_with_number';
  created_date: string; warranty_until: string | null; warranty_notes: string | null;
  notes: string | null; is_archived: boolean; created_at: string; updated_at: string;
  app?: PremiumApp;
  slots?: PremiumSlot[];
}
interface PremiumSlot {
  id: string; account_id: string; app_id: string | null; slot_name: string | null;
  user_name: string | null; user_phone: string | null; user_email: string | null;
  premium_start: string | null; premium_end: string | null;
  status: 'active' | 'expired' | 'available' | 'suspended';
  price: number; notes: string | null; created_at: string; updated_at: string;
  order_id: string | null; order_invoice: string | null;
  app?: PremiumApp;
}

const EMAIL_STATUS_CONFIG = {
  active: { label: 'Aktif', color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400', icon: CheckCircle },
  inactive: { label: 'Tidak Aktif', color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400', icon: XCircle },
  login_with_number: { label: 'Login with Number', color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400', icon: Smartphone },
};
const SLOT_STATUS_CONFIG = {
  active: { label: 'Aktif', color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
  expired: { label: 'Expired', color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
  available: { label: 'Tersedia', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' },
  suspended: { label: 'Suspended', color: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400' },
};

// ─── Account Form Modal ───────────────────────────────────────────────────────
interface AccountFormProps {
  open: boolean; onClose: () => void; onSaved: () => void;
  apps: PremiumApp[]; editAccount?: PremiumAccount | null;
}

function AccountFormModal({ open, onClose, onSaved, apps, editAccount }: AccountFormProps) {
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [showNewApp, setShowNewApp] = useState(false);
  const [newAppName, setNewAppName] = useState('');
  const [form, setForm] = useState({
    email: '', password: '', app_id: '', email_status: 'active' as PremiumAccount['email_status'],
    created_date: new Date().toISOString().split('T')[0],
    warranty_until: '', warranty_notes: '', notes: '',
  });

  useEffect(() => {
    if (editAccount) {
      setForm({
        email: editAccount.email, password: editAccount.password_encrypted,
        app_id: editAccount.app_id, email_status: editAccount.email_status,
        created_date: editAccount.created_date, warranty_until: editAccount.warranty_until || '',
        warranty_notes: editAccount.warranty_notes || '', notes: editAccount.notes || '',
      });
    } else {
      setForm({ email: '', password: '', app_id: '', email_status: 'active', created_date: new Date().toISOString().split('T')[0], warranty_until: '', warranty_notes: '', notes: '' });
    }
  }, [editAccount, open]);

  const addNewApp = async () => {
    if (!newAppName.trim()) return;
    // Auto-resolve icon dari tabel products
    let iconUrl: string | null = null;
    const { data: productMatch } = await supabase
      .from('products')
      .select('logo')
      .or(`name.ilike.%${newAppName.trim()}%`)
      .not('logo', 'is', null)
      .limit(1)
      .single();
    if (productMatch?.logo) iconUrl = productMatch.logo;

    const { data, error } = await supabase.from('premium_apps').insert({
      name: newAppName.trim(), icon_url: iconUrl, category: 'other', color: '#685AFF'
    }).select().single();
    if (error) { toast.error(error.message); return; }
    toast.success('App ditambahkan');
    setForm(f => ({ ...f, app_id: data.id }));
    setNewAppName(''); setShowNewApp(false);
    onSaved(); // refresh apps list
  };

  const handleSave = async () => {
    if (!form.email || !form.password || !form.app_id) { toast.error('Email, password, dan app wajib diisi'); return; }
    setSaving(true);
    try {
      const payload = {
        email: form.email.trim(), password_encrypted: form.password,
        app_id: form.app_id, email_status: form.email_status,
        created_date: form.created_date, warranty_until: form.warranty_until || null,
        warranty_notes: form.warranty_notes.trim() || null, notes: form.notes.trim() || null,
        updated_at: new Date().toISOString(),
      };
      if (editAccount) {
        const { error } = await supabase.from('premium_accounts').update(payload).eq('id', editAccount.id);
        if (error) throw error;
        // Log update — ignore errors silently
        try { await supabase.rpc('log_password_view', { p_account_id: editAccount.id }); } catch { /* ignore */ }
        toast.success('Akun diperbarui');
      } else {
        const { error } = await supabase.from('premium_accounts').insert({ ...payload, created_by: user?.id });
        if (error) throw error;
        toast.success('Akun ditambahkan');
      }
      onSaved(); onClose();
    } catch (err: any) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editAccount ? 'Edit Akun Premium' : 'Tambah Akun Premium'}</DialogTitle>
          <DialogDescription>Data akun tersimpan aman di database</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          {/* App Selection */}
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Aplikasi *</label>
            {showNewApp ? (
              <div className="flex gap-2">
                <Input value={newAppName} onChange={e => setNewAppName(e.target.value)} placeholder="Nama app baru..." autoFocus onKeyDown={e => e.key === 'Enter' && addNewApp()} />
                <Button size="sm" onClick={addNewApp}>Tambah</Button>
                <Button size="sm" variant="outline" onClick={() => setShowNewApp(false)}>Batal</Button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Select value={form.app_id} onValueChange={v => setForm(f => ({ ...f, app_id: v }))}>
                  <SelectTrigger className="flex-1"><SelectValue placeholder="Pilih aplikasi..." /></SelectTrigger>
                  <SelectContent>
                    {apps.filter(a => a.is_active).map(a => (
                      <SelectItem key={a.id} value={a.id}>
                        <span className="flex items-center gap-2">
                          {a.icon_url ? (
                            <img src={a.icon_url} alt={a.name} className="w-5 h-5 rounded object-cover" />
                          ) : (
                            <span className="w-5 h-5 rounded flex items-center justify-center text-[10px] text-white font-bold" style={{ background: a.color }}>{a.name.charAt(0)}</span>
                          )}
                          {a.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button size="sm" variant="outline" onClick={() => setShowNewApp(true)}><Plus className="w-4 h-4" /></Button>
              </div>
            )}
          </div>
          {/* Email */}
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Email Akun *</label>
            <Input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="email@example.com" type="email" />
          </div>
          {/* Password */}
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Password *</label>
            <Input value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} placeholder="Password akun" />
            <p className="text-xs text-slate-400 mt-1">⚠️ Pastikan tidak ada yang melihat layar saat input password</p>
          </div>
          {/* Email Status */}
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Status Email</label>
            <Select value={form.email_status} onValueChange={v => setForm(f => ({ ...f, email_status: v as any }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">✅ Aktif</SelectItem>
                <SelectItem value="inactive">❌ Tidak Aktif</SelectItem>
                <SelectItem value="login_with_number">📱 Login with Number</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Tanggal Dibuat</label>
              <Input type="date" value={form.created_date} onChange={e => setForm(f => ({ ...f, created_date: e.target.value }))} />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Garansi Sampai</label>
              <Input type="date" value={form.warranty_until} onChange={e => setForm(f => ({ ...f, warranty_until: e.target.value }))} />
            </div>
          </div>
          {/* Warranty Notes */}
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Catatan Garansi</label>
            <Input value={form.warranty_notes} onChange={e => setForm(f => ({ ...f, warranty_notes: e.target.value }))} placeholder="Contoh: Garansi replace jika banned" />
          </div>
          {/* Notes */}
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Catatan Tambahan</label>
            <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2}
              placeholder="Catatan internal..." className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm resize-none focus:ring-2 focus:ring-primary outline-none" />
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" onClick={onClose} className="flex-1">Batal</Button>
            <Button onClick={handleSave} disabled={saving} className="flex-1">
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Key className="w-4 h-4 mr-2" />}
              {editAccount ? 'Simpan' : 'Tambah Akun'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Slot Form Modal ──────────────────────────────────────────────────────────
interface SlotFormProps {
  open: boolean; onClose: () => void; onSaved: () => void;
  accountId: string; apps: PremiumApp[]; editSlot?: PremiumSlot | null;
}

function SlotFormModal({ open, onClose, onSaved, accountId, apps, editSlot }: SlotFormProps) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    slot_name: '', app_id: '', user_name: '', user_phone: '', user_email: '',
    premium_start: '', premium_end: '', status: 'active' as PremiumSlot['status'],
    price: '', notes: '',
  });

  useEffect(() => {
    if (editSlot) {
      setForm({
        slot_name: editSlot.slot_name || '', app_id: editSlot.app_id || '',
        user_name: editSlot.user_name || '', user_phone: editSlot.user_phone || '',
        user_email: editSlot.user_email || '', premium_start: editSlot.premium_start || '',
        premium_end: editSlot.premium_end || '', status: editSlot.status,
        price: editSlot.price?.toString() || '', notes: editSlot.notes || '',
      });
    } else {
      setForm({ slot_name: '', app_id: '', user_name: '', user_phone: '', user_email: '', premium_start: new Date().toISOString().split('T')[0], premium_end: '', status: 'active', price: '', notes: '' });
    }
  }, [editSlot, open]);

  /** Hitung tanggal berakhir dari jumlah hari */
  const calcEnd = (start: string, days: string): string => {
    const d = parseInt(days);
    if (!start || !d || d <= 0) return '';
    const date = new Date(start);
    date.setDate(date.getDate() + d);
    return date.toISOString().split('T')[0];
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        account_id: accountId, slot_name: form.slot_name.trim() || null,
        app_id: form.app_id || null, user_name: form.user_name.trim() || null,
        user_phone: form.user_phone.trim() || null, user_email: form.user_email.trim() || null,
        premium_start: form.premium_start || null, premium_end: form.premium_end || null,
        status: form.status, price: parseInt(form.price.replace(/\D/g, '')) || 0,
        notes: form.notes.trim() || null, updated_at: new Date().toISOString(),
      };
      if (editSlot) {
        const { error } = await supabase.from('premium_account_slots').update(payload).eq('id', editSlot.id);
        if (error) throw error;
        toast.success('Slot diperbarui');
      } else {
        const { error } = await supabase.from('premium_account_slots').insert(payload);
        if (error) throw error;
        toast.success('Slot ditambahkan');
      }
      onSaved(); onClose();
    } catch (err: any) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  // Hitung sisa hari
  const daysLeft = form.premium_end
    ? Math.ceil((new Date(form.premium_end).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editSlot ? 'Edit Slot' : 'Tambah Slot Pengguna'}</DialogTitle>
          <DialogDescription>Catat siapa yang menggunakan slot akun ini</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          {/* Dari Order — read only info */}
          {editSlot?.order_invoice && (
            <div className="flex items-center gap-2 px-3 py-2 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-800 rounded-lg">
              <Package className="w-4 h-4 text-violet-500 flex-shrink-0" />
              <span className="text-xs text-violet-700 dark:text-violet-300">
                Slot ini dibuat otomatis dari order <strong>#{editSlot.order_invoice}</strong>
              </span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Nama Slot</label>
              <Input value={form.slot_name} onChange={e => setForm(f => ({ ...f, slot_name: e.target.value }))} placeholder="Slot 1, Profile A..." />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">App (opsional)</label>
              <Select
                value={form.app_id || '__none__'}
                onValueChange={v => setForm(f => ({ ...f, app_id: v === '__none__' ? '' : v }))}
              >
                <SelectTrigger><SelectValue placeholder="Pilih app" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— Tidak ada —</SelectItem>
                  {apps.map(a => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 space-y-3">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Info Pengguna</p>
            <Input value={form.user_name} onChange={e => setForm(f => ({ ...f, user_name: e.target.value }))} placeholder="Nama pengguna/pembeli" />
            <div className="grid grid-cols-2 gap-3">
              <Input value={form.user_phone} onChange={e => setForm(f => ({ ...f, user_phone: e.target.value }))} placeholder="No. WhatsApp" />
              <Input value={form.user_email} onChange={e => setForm(f => ({ ...f, user_email: e.target.value }))} placeholder="Email pengguna" type="email" />
            </div>
          </div>
          {/* Masa Aktif */}
          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 space-y-3">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />Masa Aktif
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-500 mb-1 block">Tanggal Mulai</label>
                <Input type="date" value={form.premium_start} onChange={e => setForm(f => ({ ...f, premium_start: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 mb-1 block">Tanggal Berakhir</label>
                <Input type="date" value={form.premium_end} onChange={e => setForm(f => ({ ...f, premium_end: e.target.value }))} />
              </div>
            </div>
            {/* Quick duration buttons */}
            <div>
              <p className="text-xs text-slate-400 mb-1.5">Durasi cepat (dari tanggal mulai):</p>
              <div className="flex flex-wrap gap-1.5">
                {[7, 14, 30, 60, 90, 180, 365].map(d => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setForm(f => ({ ...f, premium_end: calcEnd(f.premium_start || new Date().toISOString().split('T')[0], String(d)) }))}
                    className="px-2.5 py-1 text-xs rounded-full border border-slate-200 dark:border-slate-700 hover:border-primary hover:text-primary hover:bg-primary/5 transition-colors"
                  >
                    {d < 30 ? `${d}h` : d < 365 ? `${d / 30}bln` : '1thn'}
                  </button>
                ))}
              </div>
            </div>
            {/* Status masa aktif */}
            {form.premium_end && (
              <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium ${daysLeft !== null && daysLeft <= 0
                ? 'bg-red-50 dark:bg-red-900/20 text-red-600 border border-red-200 dark:border-red-800'
                : daysLeft !== null && daysLeft <= 7
                  ? 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 border border-amber-200 dark:border-amber-800'
                  : 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 border border-emerald-200 dark:border-emerald-800'
                }`}>
                <Clock className="w-3.5 h-3.5 flex-shrink-0" />
                {daysLeft !== null && daysLeft <= 0
                  ? 'Tanggal berakhir sudah lewat — status akan jadi Expired'
                  : daysLeft === 0
                    ? 'Berakhir hari ini'
                    : `Aktif ${daysLeft} hari lagi`
                }
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Status</label>
              <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v as any }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">✅ Aktif</SelectItem>
                  <SelectItem value="available">🔵 Tersedia</SelectItem>
                  <SelectItem value="expired">❌ Expired</SelectItem>
                  <SelectItem value="suspended">⏸️ Suspended</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Harga Jual</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">Rp</span>
                <Input value={form.price} onChange={e => setForm(f => ({ ...f, price: parseInt(e.target.value.replace(/\D/g, '') || '0').toLocaleString('id-ID') }))} placeholder="0" className="pl-10" />
              </div>
            </div>
          </div>
          <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Catatan slot..." />
          <div className="flex gap-3 pt-2">
            <Button variant="outline" onClick={onClose} className="flex-1">Batal</Button>
            <Button onClick={handleSave} disabled={saving} className="flex-1">
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}Simpan
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Account Row ──────────────────────────────────────────────────────────────
interface AccountRowProps {
  account: PremiumAccount; apps: PremiumApp[];
  onEdit: () => void; onDelete: () => void; onRefresh: () => void;
}

function AccountRow({ account, apps, onEdit, onDelete, onRefresh }: AccountRowProps) {
  const [expanded, setExpanded] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [addSlot, setAddSlot] = useState(false);
  const [editSlot, setEditSlot] = useState<PremiumSlot | null>(null);
  const [slots, setSlots] = useState<PremiumSlot[]>(account.slots || []);
  const [loadingSlots, setLoadingSlots] = useState(false);
  // Track apakah sudah pernah fetch dari DB (bukan hanya dari props awal)
  const [slotsFetched, setSlotsFetched] = useState((account.slots?.length ?? 0) > 0);

  const fetchSlots = useCallback(async () => {
    setLoadingSlots(true);
    const { data } = await supabase.from('premium_account_slots').select('*, app:premium_apps(*)').eq('account_id', account.id).order('created_at');
    setSlots(data || []);
    setSlotsFetched(true);
    setLoadingSlots(false);
  }, [account.id]);

  // Fetch dari DB hanya saat pertama kali expand DAN belum pernah fetch
  useEffect(() => {
    if (expanded && !slotsFetched) fetchSlots();
  }, [expanded, slotsFetched, fetchSlots]);

  // Sync slots jika props berubah (misal setelah fetchAll di parent)
  useEffect(() => {
    if (account.slots) setSlots(account.slots);
  }, [account.slots]);

  const handleShowPassword = async () => {
    if (!showPassword) {
      try {
        await supabase.rpc('log_password_view', { p_account_id: account.id });
      } catch {
        // silently ignore audit log errors
      }
    }
    setShowPassword(!showPassword);
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} disalin`);
  };

  const deleteSlot = async (id: string) => {
    const { error } = await supabase.from('premium_account_slots').delete().eq('id', id);
    if (error) { toast.error(error.message); return; }
    toast.success('Slot dihapus');
    setSlotsFetched(false);
    fetchSlots();
  };

  const statusCfg = EMAIL_STATUS_CONFIG[account.email_status];
  const StatusIcon = statusCfg.icon;
  const isWarrantyExpired = account.warranty_until && new Date(account.warranty_until) < new Date();
  const isWarrantyExpiringSoon = account.warranty_until && !isWarrantyExpired && new Date(account.warranty_until) < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const activeSlots = slots.filter(s => s.status === 'active').length;

  return (
    <>
      <div className={`bg-white dark:bg-slate-900 rounded-2xl border transition-all ${expanded ? 'border-primary/40 shadow-md' : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'}`}>
        {/* Main Row */}
        <div className="p-3 sm:p-4 flex items-start sm:items-center gap-3">
          {/* App Icon */}
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center text-white font-bold text-base sm:text-lg flex-shrink-0 overflow-hidden"
            style={{ background: account.app?.color || '#685AFF' }}>
            {account.app?.icon_url ? (
              <img
                src={account.app.icon_url}
                alt={account.app.name}
                className="w-full h-full object-cover rounded-xl"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                  (e.currentTarget.parentElement as HTMLElement).innerText = account.app?.name?.charAt(0) || '?';
                }}
              />
            ) : (
              account.app?.name?.charAt(0) || '?'
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-sm sm:text-base text-slate-900 dark:text-white">{account.app?.name || 'Unknown App'}</span>
              <Badge className={`${statusCfg.color} text-[10px] sm:text-xs`}>
                <StatusIcon className="w-3 h-3 mr-1" />{statusCfg.label}
              </Badge>
              {isWarrantyExpired && <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 text-[10px]">⚠️ Garansi Expired</Badge>}
              {isWarrantyExpiringSoon && <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 text-[10px]">⏰ Segera Habis</Badge>}
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-mono truncate max-w-[160px] sm:max-w-none">{account.email}</span>
              <button onClick={() => copyToClipboard(account.email, 'Email')} className="text-slate-400 hover:text-primary transition-colors flex-shrink-0">
                <Copy className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 mt-1 text-[10px] sm:text-xs text-slate-400 flex-wrap">
              <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(account.created_date).toLocaleDateString('id-ID')}</span>
              {account.warranty_until && <span className="flex items-center gap-1"><Shield className="w-3 h-3" />{new Date(account.warranty_until).toLocaleDateString('id-ID')}</span>}
              <span className="flex items-center gap-1"><User className="w-3 h-3" />{activeSlots} slot aktif</span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
            <button onClick={handleShowPassword}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-primary/10 hover:text-primary rounded-lg text-xs font-medium transition-colors">
              {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showPassword ? 'Sembunyikan' : 'Lihat Password'}
            </button>
            <button onClick={handleShowPassword}
              className="sm:hidden p-2 text-slate-400 hover:text-primary hover:bg-primary/10 rounded-lg transition-colors">
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors">
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={onEdit}><Edit2 className="w-4 h-4 mr-2" />Edit Akun</DropdownMenuItem>
                <DropdownMenuItem onClick={() => copyToClipboard(account.password_encrypted, 'Password')}><Copy className="w-4 h-4 mr-2" />Copy Password</DropdownMenuItem>
                <DropdownMenuItem onClick={onDelete} className="text-red-600"><Trash2 className="w-4 h-4 mr-2" />Hapus Akun</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <button onClick={() => setExpanded(!expanded)}
              className="p-2 text-slate-400 hover:text-primary hover:bg-primary/10 rounded-lg transition-colors">
              <ChevronRight className={`w-4 h-4 transition-transform ${expanded ? 'rotate-90' : ''}`} />
            </button>
          </div>
        </div>

        {/* Password reveal */}
        {showPassword && (
          <div className="mx-4 mb-3 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-amber-600 dark:text-amber-400 font-medium mb-1">🔐 Password (akses dicatat)</p>
                <p className="font-mono text-sm text-slate-900 dark:text-white">{account.password_encrypted}</p>
              </div>
              <button onClick={() => copyToClipboard(account.password_encrypted, 'Password')}
                className="p-2 text-amber-600 hover:bg-amber-100 dark:hover:bg-amber-900/30 rounded-lg transition-colors">
                <Copy className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Expanded: Slots */}
        {expanded && (
          <div className="border-t border-slate-100 dark:border-slate-800 p-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-semibold text-sm text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <User className="w-4 h-4" />Slot Pengguna ({slots.length})
              </h4>
              <Button size="sm" variant="outline" onClick={() => setAddSlot(true)}>
                <Plus className="w-3.5 h-3.5 mr-1" />Tambah Slot
              </Button>
            </div>

            {loadingSlots ? (
              <div className="flex items-center justify-center h-16"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
            ) : slots.length === 0 ? (
              <div className="text-center py-6 text-slate-400 text-sm">
                <User className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                Belum ada slot. Tambah slot untuk mencatat pengguna akun ini.
              </div>
            ) : (
              <div className="space-y-2">
                {slots.map(slot => {
                  const slotCfg = SLOT_STATUS_CONFIG[slot.status];
                  const now = new Date();
                  const endDate = slot.premium_end ? new Date(slot.premium_end) : null;
                  const isExpiringSoon = endDate && endDate < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) && slot.status === 'active';
                  const daysLeft = endDate && slot.status === 'active'
                    ? Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
                    : null;
                  const isFromOrder = !!slot.order_invoice;

                  return (
                    <div key={slot.id} className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm text-slate-800 dark:text-slate-200">{slot.slot_name || 'Slot'}</span>
                          <Badge className={slotCfg.color}>{slotCfg.label}</Badge>
                          {isExpiringSoon && <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">⏰ Segera Habis</Badge>}
                          {isFromOrder && (
                            <Badge className="bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400 flex items-center gap-1">
                              <Package className="w-3 h-3" />#{slot.order_invoice}
                            </Badge>
                          )}
                          {slot.app && <span className="text-xs text-slate-400">{slot.app.name}</span>}
                        </div>
                        <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-400 flex-wrap">
                          {slot.user_name && <span className="flex items-center gap-1"><User className="w-3 h-3" />{slot.user_name}</span>}
                          {slot.user_phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{slot.user_phone}</span>}
                          {slot.user_email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{slot.user_email}</span>}
                        </div>
                        {/* Masa aktif bar */}
                        {slot.premium_start && slot.premium_end && (
                          <div className="mt-2">
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="text-slate-400 flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {new Date(slot.premium_start).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                                {' → '}
                                {new Date(slot.premium_end).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                              </span>
                              {slot.status === 'active' && daysLeft !== null && (
                                <span className={`font-medium ${daysLeft <= 0 ? 'text-red-500' :
                                  daysLeft <= 7 ? 'text-amber-500' : 'text-emerald-600'
                                  }`}>
                                  {daysLeft <= 0 ? 'Berakhir hari ini' : `${daysLeft} hari lagi`}
                                </span>
                              )}
                              {slot.status === 'expired' && (
                                <span className="text-red-500 font-medium">Expired</span>
                              )}
                            </div>
                            {/* Progress bar masa aktif */}
                            {(() => {
                              const start = new Date(slot.premium_start).getTime();
                              const end = new Date(slot.premium_end).getTime();
                              const total = end - start;
                              const elapsed = now.getTime() - start;
                              const pct = total > 0 ? Math.min(Math.max((elapsed / total) * 100, 0), 100) : 0;
                              return (
                                <div className="h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all ${slot.status === 'expired' ? 'bg-red-400' :
                                      pct >= 85 ? 'bg-amber-400' : 'bg-emerald-400'
                                      }`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              );
                            })()}
                          </div>
                        )}
                        {/* Harga */}
                        {slot.price > 0 && (
                          <span className="inline-block mt-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                            {formatPrice(slot.price)}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-1 flex-shrink-0">
                        <button onClick={() => setEditSlot(slot)} className="p-1.5 text-slate-400 hover:text-primary hover:bg-primary/10 rounded-lg transition-colors" title="Edit slot"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => deleteSlot(slot.id)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors" title="Hapus slot"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <SlotFormModal open={addSlot} onClose={() => setAddSlot(false)} onSaved={() => { setSlotsFetched(false); fetchSlots(); }} accountId={account.id} apps={apps} />
      <SlotFormModal open={!!editSlot} onClose={() => setEditSlot(null)} onSaved={() => { setSlotsFetched(false); fetchSlots(); }} accountId={account.id} apps={apps} editSlot={editSlot} />
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AdminPremiumAccounts() {
  const [accounts, setAccounts] = useState<PremiumAccount[]>([]);
  const [apps, setApps] = useState<PremiumApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editAccount, setEditAccount] = useState<PremiumAccount | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [appFilter, setAppFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [appRes, accRes] = await Promise.all([
        supabase.from('premium_apps').select('*').eq('is_active', true).order('name'),
        // NOTE: slots intentionally excluded from initial fetch — they are lazy-loaded
        // per-row when the user expands an account card. This keeps initial page load
        // lightweight regardless of how many accounts / slots exist.
        supabase.from('premium_accounts')
          .select('*, app:premium_apps(*)')
          .eq('is_archived', showArchived)
          .order('created_at', { ascending: false }),
      ]);
      // 409 = table doesn't exist yet (migration not run) — show empty state gracefully
      if (appRes.error && appRes.error.code !== '42P01') throw appRes.error;
      if (accRes.error && accRes.error.code !== '42P01') throw accRes.error;
      setApps(appRes.data || []);
      // Initialise each account with an empty slots array — slots are lazy-loaded
      // per-row when the user expands the account card (see AccountRow).
      setAccounts((accRes.data || []).map((a: any) => ({ ...a, slots: a.slots ?? [] })));
    } catch (err: any) {
      if (!err?.message?.includes('does not exist')) {
        toast.error('Gagal memuat data akun premium');
      }
    } finally { setLoading(false); }
  }, [showArchived]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('premium_accounts').delete().eq('id', id);
    if (error) { toast.error(error.message); return; }
    toast.success('Akun dihapus'); setDeleteId(null); fetchAll();
  };

  const filtered = useMemo(() => accounts.filter(a => {
    if (appFilter !== 'all' && a.app_id !== appFilter) return false;
    if (statusFilter !== 'all' && a.email_status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return a.email.toLowerCase().includes(q) || (a.app?.name || '').toLowerCase().includes(q) || (a.notes || '').toLowerCase().includes(q);
    }
    return true;
  }), [accounts, appFilter, statusFilter, search]);

  // Stats
  const stats = useMemo(() => ({
    total: accounts.length,
    active: accounts.filter(a => a.email_status === 'active').length,
    warrantyExpiring: accounts.filter(a => a.warranty_until && new Date(a.warranty_until) < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) && new Date(a.warranty_until) > new Date()).length,
  }), [accounts]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Key className="w-6 h-6 sm:w-7 sm:h-7 text-violet-500" /> Akun Premium
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">Kelola akun premium yang dijual dan penggunanya</p>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <button onClick={() => setShowArchived(!showArchived)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors border ${showArchived ? 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:border-orange-800' : 'bg-white dark:bg-slate-900 text-slate-600 border-slate-200 dark:border-slate-700'}`}>
            <Archive className="w-4 h-4" /><span className="hidden xs:inline">{showArchived ? 'Lihat Aktif' : 'Arsip'}</span>
          </button>
          <Button onClick={() => { setEditAccount(null); setShowForm(true); }} size="sm" className="sm:size-auto">
            <Plus className="w-4 h-4 sm:mr-2" /><span className="hidden sm:inline">Tambah Akun</span>
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {[
          { label: 'Total Akun', value: stats.total, color: 'text-violet-600', bg: 'bg-violet-50 dark:bg-violet-900/20' },
          { label: 'Email Aktif', value: stats.active, color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-900/20' },
          { label: 'Garansi Habis', value: stats.warrantyExpiring, color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/20' },
        ].map(s => (
          <div key={s.label} className={`${s.bg} rounded-xl sm:rounded-2xl p-3 sm:p-4 text-center`}>
            <p className={`text-xl sm:text-2xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 sm:mt-1 leading-tight">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari email, app..." className="pl-9" />
        </div>
        <div className="flex gap-2">
          <Select value={appFilter} onValueChange={setAppFilter}>
            <SelectTrigger className="flex-1 sm:w-40"><SelectValue placeholder="Semua App" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua App</SelectItem>
              {apps.map(a => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="flex-1 sm:w-44"><SelectValue placeholder="Semua Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Status</SelectItem>
              <SelectItem value="active">✅ Aktif</SelectItem>
              <SelectItem value="inactive">❌ Tidak Aktif</SelectItem>
              <SelectItem value="login_with_number">📱 Login with Number</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Accounts List */}
      {loading ? (
        <div className="flex items-center justify-center h-48"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          <Key className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 font-medium">Belum ada akun premium</p>
          <p className="text-slate-400 text-sm mt-1">Klik "Tambah Akun" untuk mulai mengelola akun premium</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(account => (
            <AccountRow key={account.id} account={account} apps={apps}
              onEdit={() => { setEditAccount(account); setShowForm(true); }}
              onDelete={() => setDeleteId(account.id)}
              onRefresh={fetchAll} />
          ))}
        </div>
      )}

      {/* Form Modal */}
      <AccountFormModal open={showForm} onClose={() => { setShowForm(false); setEditAccount(null); }} onSaved={fetchAll} apps={apps} editAccount={editAccount} />

      {/* Delete Confirm */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="text-center">
              <div className="w-14 h-14 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-7 h-7 text-red-500" />
              </div>
              <h3 className="font-bold text-lg mb-2">Hapus Akun Premium?</h3>
              <p className="text-slate-500 text-sm mb-6">Semua slot dan data akun ini akan dihapus permanen.</p>
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setDeleteId(null)} className="flex-1">Batal</Button>
                <Button variant="destructive" onClick={() => handleDelete(deleteId)} className="flex-1">Hapus</Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
