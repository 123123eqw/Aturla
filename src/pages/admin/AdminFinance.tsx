import { useEffect, useState, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth';
import { formatPrice } from '@/data/products';
import { toast } from 'sonner';
import {
  TrendingUp, TrendingDown, DollarSign, Plus, Edit2, Trash2,
  Filter, Search, Download, Calendar, Tag, Loader2, X,
  ChevronDown, BarChart3, PieChart, FileText, RefreshCw,
  ArrowUpRight, ArrowDownLeft, Wallet, CheckCircle,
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

// ─── Types ───────────────────────────────────────────────────────────────────
interface FinanceCategory {
  id: string;
  name: string;
  type: 'income' | 'expense';
  color: string;
  icon: string;
  is_default: boolean;
}

interface FinanceRecord {
  id: string;
  type: 'income' | 'expense';
  category_id: string | null;
  amount: number;
  description: string;
  notes: string | null;
  date: string;
  reference_type: string | null;
  reference_id: string | null;
  attachment_url: string | null;
  tags: string[];
  metadata: {
    product_name?: string;
    variant_name?: string;
    qty?: number;
    unit_price?: number;
    cost_price?: number;
    cost_total?: number;
    profit?: number;
    invoice_code?: string;
    order_id?: string;
    customer_name?: string;
    payment_method?: string;
  } | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  category?: FinanceCategory;
}

interface FinanceSummary {
  total_income: number;
  total_expense: number;
  net_profit: number;
  by_category: Array<{
    category_id: string;
    category_name: string;
    type: string;
    color: string;
    total: number;
    count: number;
  }>;
}

const MONTHS = [
  'Januari','Februari','Maret','April','Mei','Juni',
  'Juli','Agustus','September','Oktober','November','Desember',
];

interface ProfitDetail {
  product_name: string;
  qty_sold: number;
  revenue: number;
  cost_total: number;
  profit: number;
  margin_pct: number;
}

// ─── Record Form Modal ────────────────────────────────────────────────────────
interface RecordFormProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  categories: FinanceCategory[];
  editRecord?: FinanceRecord | null;
}

function RecordFormModal({ open, onClose, onSaved, categories, editRecord }: RecordFormProps) {
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#685AFF');
  const [savingCat, setSavingCat] = useState(false);
  const [localCategories, setLocalCategories] = useState<FinanceCategory[]>(categories);
  const [form, setForm] = useState({
    type: 'income' as 'income' | 'expense',
    category_id: '',
    amount: '',
    description: '',
    notes: '',
    date: new Date().toISOString().split('T')[0],
    tags: '',
  });

  // Sync categories from parent
  useEffect(() => { setLocalCategories(categories); }, [categories]);

  const addCategory = async () => {
    if (!newCatName.trim()) return;
    setSavingCat(true);
    try {
      const { data, error } = await supabase
        .from('finance_categories')
        .insert({ name: newCatName.trim(), type: form.type, color: newCatColor, icon: 'circle', created_by: user?.id })
        .select()
        .single();
      if (error) throw error;
      setLocalCategories(prev => [...prev, data]);
      setForm(f => ({ ...f, category_id: data.id }));
      setNewCatName('');
      setAddingCategory(false);
      toast.success('Kategori ditambahkan');
      onSaved(); // refresh parent categories
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSavingCat(false);
    }
  };

  useEffect(() => {
    if (editRecord) {
      setForm({
        type: editRecord.type,
        category_id: editRecord.category_id || '',
        amount: editRecord.amount.toString(),
        description: editRecord.description,
        notes: editRecord.notes || '',
        date: editRecord.date,
        tags: (editRecord.tags || []).join(', '),
      });
    } else {
      setForm({
        type: 'income',
        category_id: '',
        amount: '',
        description: '',
        notes: '',
        date: new Date().toISOString().split('T')[0],
        tags: '',
      });
    }
  }, [editRecord, open]);

  const filteredCategories = localCategories.filter(c => c.type === form.type);

  const handleSave = async () => {
    if (!form.amount || !form.description || !form.date) {
      toast.error('Lengkapi semua field yang wajib diisi');
      return;
    }
    const amount = parseInt(form.amount.replace(/\D/g, ''));
    if (!amount || amount <= 0) {
      toast.error('Jumlah harus lebih dari 0');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        type: form.type,
        category_id: form.category_id || null,
        amount,
        description: form.description.trim(),
        notes: form.notes.trim() || null,
        date: form.date,
        tags: form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        created_by: user?.id,
      };
      if (editRecord) {
        const { error } = await supabase.from('finance_records').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', editRecord.id);
        if (error) throw error;
        toast.success('Catatan berhasil diperbarui');
      } else {
        const { error } = await supabase.from('finance_records').insert(payload);
        if (error) throw error;
        toast.success('Catatan berhasil ditambahkan');
      }
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Gagal menyimpan catatan');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{editRecord ? 'Edit Catatan' : 'Tambah Catatan Keuangan'}</DialogTitle>
          <DialogDescription>Catat pemasukan atau pengeluaran bisnis</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          {/* Type Toggle */}
          <div className="grid grid-cols-2 gap-2">
            {(['income', 'expense'] as const).map(t => (
              <button key={t} onClick={() => setForm(f => ({ ...f, type: t, category_id: '' }))}
                className={`py-2.5 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                  form.type === t
                    ? t === 'income' ? 'bg-emerald-500 text-white shadow-lg' : 'bg-red-500 text-white shadow-lg'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}>
                {t === 'income' ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                {t === 'income' ? 'Pemasukan' : 'Pengeluaran'}
              </button>
            ))}
          </div>
          {/* Amount */}
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Jumlah *</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">Rp</span>
              <Input value={form.amount} onChange={e => setForm(f => ({ ...f, amount: parseInt(e.target.value.replace(/\D/g,'') || '0').toLocaleString('id-ID') }))}
                placeholder="0" className="pl-10" />
            </div>
          </div>
          {/* Description */}
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Deskripsi *</label>
            <Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Contoh: Penjualan Netflix 10 akun" />
          </div>
          {/* Category + Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Kategori</label>
                <button
                  type="button"
                  onClick={() => setAddingCategory(!addingCategory)}
                  className="text-xs text-primary hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />Tambah
                </button>
              </div>
              {addingCategory ? (
                <div className="space-y-2 p-2 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                  <Input
                    value={newCatName}
                    onChange={e => setNewCatName(e.target.value)}
                    placeholder="Nama kategori baru..."
                    className="h-8 text-sm"
                    onKeyDown={e => e.key === 'Enter' && addCategory()}
                    autoFocus
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={newCatColor}
                      onChange={e => setNewCatColor(e.target.value)}
                      className="w-7 h-7 rounded cursor-pointer border-0"
                    />
                    <Button size="sm" onClick={addCategory} disabled={savingCat} className="h-7 text-xs flex-1">
                      {savingCat ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Simpan'}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setAddingCategory(false)} className="h-7 text-xs">
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              ) : (
                <Select
                  value={form.category_id || '__none__'}
                  onValueChange={v => setForm(f => ({ ...f, category_id: v === '__none__' ? '' : v }))}
                >
                  <SelectTrigger><SelectValue placeholder="Pilih kategori" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">— Tanpa kategori —</SelectItem>
                    {filteredCategories.map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        <span className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full inline-block" style={{ background: c.color }} />
                          {c.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Tanggal *</label>
              <Input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
            </div>
          </div>
          {/* Notes */}
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Catatan</label>
            <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Catatan tambahan..." rows={2}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm resize-none focus:ring-2 focus:ring-primary focus:border-transparent outline-none" />
          </div>
          {/* Tags */}
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Tags (pisah dengan koma)</label>
            <Input value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} placeholder="netflix, bulanan, langganan" />
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" onClick={onClose} className="flex-1">Batal</Button>
            <Button onClick={handleSave} disabled={saving} className="flex-1">
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle className="w-4 h-4 mr-2" />}
              {editRecord ? 'Simpan Perubahan' : 'Tambah Catatan'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function AdminFinance() {
  const { user } = useAuth();
  const [records, setRecords] = useState<FinanceRecord[]>([]);
  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [profitDetail, setProfitDetail] = useState<ProfitDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editRecord, setEditRecord] = useState<FinanceRecord | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [activeTab, setActiveTab] = useState<'records' | 'products' | 'summary'>('records');

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, recRes] = await Promise.all([
        supabase.from('finance_categories').select('*').order('type').order('name'),
        supabase.from('finance_records').select('*, category:finance_categories(*)').order('date', { ascending: false }).order('created_at', { ascending: false }).limit(200),
      ]);
      // Graceful: table may not exist yet if migration hasn't run
      if (catRes.error && catRes.error.code !== '42P01') throw catRes.error;
      if (recRes.error && recRes.error.code !== '42P01') throw recRes.error;
      setCategories(catRes.data || []);
      setRecords(recRes.data || []);

      // Fetch summary + profit detail via RPC
      const startDate = new Date(selectedYear, selectedMonth, 1).toISOString().split('T')[0];
      const endDate = new Date(selectedYear, selectedMonth + 1, 0).toISOString().split('T')[0];

      try {
        const [sumRes, profitRes] = await Promise.all([
          supabase.rpc('get_finance_summary', { p_start_date: startDate, p_end_date: endDate }),
          supabase.rpc('get_finance_profit_detail', { p_start_date: startDate, p_end_date: endDate }),
        ]);
        if (!sumRes.error && sumRes.data?.success) setSummary(sumRes.data);
        if (!profitRes.error && profitRes.data) setProfitDetail(profitRes.data || []);
      } catch {
        // RPC not yet available — compute client-side
      }
    } catch (err: any) {
      if (!err?.message?.includes('does not exist')) {
        toast.error('Gagal memuat data keuangan');
      }
    } finally { setLoading(false); }
  }, [selectedMonth, selectedYear]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from('finance_records').delete().eq('id', id);
      if (error) throw error;
      toast.success('Catatan dihapus');
      setDeleteId(null);
      fetchAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const filtered = useMemo(() => {
    return records.filter(r => {
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && r.category_id !== categoryFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        return r.description.toLowerCase().includes(q) || (r.notes || '').toLowerCase().includes(q) || (r.tags || []).some(t => t.toLowerCase().includes(q));
      }
      return true;
    });
  }, [records, typeFilter, categoryFilter, search]);

  const exportCSV = () => {
    const rows = [['Tanggal','Tipe','Kategori','Deskripsi','Jumlah','Modal','Profit','Catatan','Tags']];
    filtered.forEach(r => {
      rows.push([
        r.date,
        r.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        r.category?.name || '',
        r.description,
        r.amount.toString(),
        (r.metadata?.cost_total || 0).toString(),
        (r.metadata?.profit || 0).toString(),
        r.notes || '',
        (r.tags || []).join(';'),
      ]);
    });
    const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `keuangan-${selectedYear}-${selectedMonth+1}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const totalIncome = filtered.filter(r => r.type === 'income').reduce((s, r) => s + r.amount, 0);
  const totalExpense = filtered.filter(r => r.type === 'expense').reduce((s, r) => s + r.amount, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <DollarSign className="w-6 h-6 sm:w-7 sm:h-7 text-emerald-500" /> Catatan Keuangan
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">Kelola pemasukan, pengeluaran, dan laporan keuangan bisnis. Catatan otomatis masuk saat order paid.</p>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <Button variant="outline" size="sm" onClick={exportCSV}>
            <Download className="w-4 h-4 sm:mr-2" /><span className="hidden sm:inline">Export CSV</span>
          </Button>
          <Button size="sm" onClick={() => { setEditRecord(null); setShowForm(true); }}>
            <Plus className="w-4 h-4 sm:mr-2" /><span className="hidden sm:inline">Tambah Catatan</span>
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {[
          { label: 'Total Pemasukan', value: summary?.total_income ?? totalIncome, icon: ArrowDownLeft, color: 'emerald', bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-600', border: 'border-emerald-200 dark:border-emerald-800' },
          { label: 'Total Pengeluaran', value: summary?.total_expense ?? totalExpense, icon: ArrowUpRight, color: 'red', bg: 'bg-red-50 dark:bg-red-900/20', text: 'text-red-600', border: 'border-red-200 dark:border-red-800' },
          { label: 'Laba Bersih', value: (summary?.total_income ?? totalIncome) - (summary?.total_expense ?? totalExpense), icon: TrendingUp, color: 'violet', bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-600', border: 'border-violet-200 dark:border-violet-800' },
        ].map(card => (
          <div key={card.label} className={`${card.bg} ${card.border} border rounded-xl sm:rounded-2xl p-4 sm:p-5`}>
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">{card.label}</span>
              <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl ${card.bg} flex items-center justify-center`}>
                <card.icon className={`w-4 h-4 sm:w-5 sm:h-5 ${card.text}`} />
              </div>
            </div>
            <p className={`text-xl sm:text-2xl font-bold ${card.text}`}>{formatPrice(Math.abs(card.value))}</p>
            {card.label === 'Laba Bersih' && card.value < 0 && (
              <p className="text-xs text-red-500 mt-1">⚠️ Pengeluaran melebihi pemasukan</p>
            )}
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-full sm:w-fit">
        {[{ id: 'records', label: 'Catatan', icon: FileText }, { id: 'products', label: 'Per Produk', icon: BarChart3 }, { id: 'summary', label: 'Ringkasan', icon: PieChart }].map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all flex-1 sm:flex-none justify-center ${activeTab === tab.id ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
            <tab.icon className="w-4 h-4" />{tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'records' && (
        <>
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari catatan..." className="pl-9" />
            </div>
            <div className="flex gap-2">
              <Select value={typeFilter} onValueChange={v => setTypeFilter(v as any)}>
                <SelectTrigger className="flex-1 sm:w-36"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Tipe</SelectItem>
                  <SelectItem value="income">Pemasukan</SelectItem>
                  <SelectItem value="expense">Pengeluaran</SelectItem>
                </SelectContent>
              </Select>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="flex-1 sm:w-44"><SelectValue placeholder="Semua Kategori" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Kategori</SelectItem>
                  {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Records — Table on desktop, Cards on mobile */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {loading ? (
              <div className="flex items-center justify-center h-48"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-16">
                <DollarSign className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500 font-medium">Belum ada catatan keuangan</p>
                <p className="text-slate-400 text-sm mt-1">Klik "Tambah Catatan" untuk mulai mencatat</p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-slate-50 dark:bg-slate-800/50">
                      <tr>
                        {['Tanggal','Tipe','Kategori','Deskripsi','Harga Jual','Modal','Profit','Aksi'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filtered.map(r => (
                        <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {new Date(r.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </td>
                          <td className="px-4 py-3">
                            <Badge className={r.type === 'income' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}>
                              {r.type === 'income' ? '↓ Masuk' : '↑ Keluar'}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            {r.category ? (
                              <span className="flex items-center gap-1.5 text-sm">
                                <span className="w-2 h-2 rounded-full" style={{ background: r.category.color }} />
                                {r.category.name}
                              </span>
                            ) : <span className="text-slate-400 text-sm">—</span>}
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-sm font-medium text-slate-900 dark:text-white">{r.description}</p>
                            {r.metadata?.customer_name && (
                              <p className="text-xs text-slate-400 mt-0.5">{r.metadata.customer_name} • {r.metadata.payment_method?.toUpperCase()}</p>
                            )}
                            {r.notes && !r.metadata?.customer_name && <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{r.notes}</p>}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`font-bold text-sm ${r.type === 'income' ? 'text-emerald-600' : 'text-red-600'}`}>
                              {r.type === 'income' ? '+' : '-'}{formatPrice(r.amount)}
                            </span>
                            {r.metadata?.qty && r.metadata.qty > 1 && (
                              <p className="text-[10px] text-slate-400">{formatPrice(r.metadata.unit_price || 0)} × {r.metadata.qty}</p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-500">
                            {r.metadata?.cost_total ? formatPrice(r.metadata.cost_total) : '—'}
                          </td>
                          <td className="px-4 py-3">
                            {r.metadata?.profit != null ? (
                              <span className={`font-bold text-sm ${r.metadata.profit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                                {formatPrice(r.metadata.profit)}
                              </span>
                            ) : <span className="text-slate-400 text-sm">—</span>}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex gap-1">
                              <button onClick={() => { setEditRecord(r); setShowForm(true); }}
                                className="p-1.5 text-slate-400 hover:text-primary hover:bg-primary/10 rounded-lg transition-colors">
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button onClick={() => setDeleteId(r.id)}
                                className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map(r => (
                    <div key={r.id} className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                            <Badge className={`text-[10px] ${r.type === 'income' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                              {r.type === 'income' ? '↓ Masuk' : '↑ Keluar'}
                            </Badge>
                            {r.category && (
                              <span className="flex items-center gap-1 text-[10px] text-slate-500">
                                <span className="w-1.5 h-1.5 rounded-full" style={{ background: r.category.color }} />
                                {r.category.name}
                              </span>
                            )}
                            <span className="text-[10px] text-slate-400">{new Date(r.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</span>
                          </div>
                          <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{r.description}</p>
                          {r.notes && <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{r.notes}</p>}
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <span className={`font-bold text-sm ${r.type === 'income' ? 'text-emerald-600' : 'text-red-600'}`}>
                            {r.type === 'income' ? '+' : '-'}{formatPrice(r.amount)}
                          </span>
                          <button onClick={() => { setEditRecord(r); setShowForm(true); }}
                            className="p-1.5 text-slate-400 hover:text-primary rounded-lg transition-colors">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => setDeleteId(r.id)}
                            className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg transition-colors">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      )}

      {activeTab === 'products' && (
        <div className="space-y-4">
          {/* Month Selector */}
          <div className="flex gap-3 items-center">
            <Select value={selectedMonth.toString()} onValueChange={v => setSelectedMonth(parseInt(v))}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>{MONTHS.map((m, i) => <SelectItem key={i} value={i.toString()}>{m}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={selectedYear.toString()} onValueChange={v => setSelectedYear(parseInt(v))}>
              <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
              <SelectContent>{[2024,2025,2026,2027].map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}</SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={fetchAll}><RefreshCw className="w-4 h-4" /></Button>
          </div>

          {/* Profit per Produk Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {profitDetail.length === 0 ? (
              <div className="text-center py-16">
                <BarChart3 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500 font-medium">Belum ada data penjualan bulan ini</p>
                <p className="text-slate-400 text-sm mt-1">Data akan muncul otomatis saat order masuk</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50 dark:bg-slate-800/50">
                    <tr>
                      {['Nama Produk','Qty Terjual','Revenue','Modal','Profit','Margin'].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {profitDetail.map((p, i) => (
                      <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="px-4 py-3">
                          <p className="text-sm font-medium text-slate-900 dark:text-white">{p.product_name}</p>
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400 font-medium">
                          {p.qty_sold}×
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-sm font-bold text-emerald-600">{formatPrice(p.revenue)}</span>
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-500">
                          {formatPrice(p.cost_total)}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`text-sm font-bold ${p.profit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                            {formatPrice(p.profit)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden max-w-16">
                              <div
                                className={`h-full rounded-full ${p.margin_pct >= 50 ? 'bg-emerald-400' : p.margin_pct >= 20 ? 'bg-amber-400' : 'bg-red-400'}`}
                                style={{ width: `${Math.min(Math.max(p.margin_pct, 0), 100)}%` }}
                              />
                            </div>
                            <span className={`text-xs font-medium ${p.margin_pct >= 50 ? 'text-emerald-600' : p.margin_pct >= 20 ? 'text-amber-600' : 'text-red-600'}`}>
                              {p.margin_pct}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700">
                    <tr>
                      <td className="px-4 py-3 text-sm font-bold text-slate-900 dark:text-white">TOTAL</td>
                      <td className="px-4 py-3 text-sm font-bold text-slate-600">{profitDetail.reduce((s, p) => s + p.qty_sold, 0)}×</td>
                      <td className="px-4 py-3 text-sm font-bold text-emerald-600">{formatPrice(profitDetail.reduce((s, p) => s + p.revenue, 0))}</td>
                      <td className="px-4 py-3 text-sm font-bold text-slate-500">{formatPrice(profitDetail.reduce((s, p) => s + p.cost_total, 0))}</td>
                      <td className="px-4 py-3 text-sm font-bold text-emerald-600">{formatPrice(profitDetail.reduce((s, p) => s + p.profit, 0))}</td>
                      <td className="px-4 py-3"></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'summary' && (
        <div className="space-y-4">
          {/* Month Selector */}
          <div className="flex gap-3 items-center">
            <Select value={selectedMonth.toString()} onValueChange={v => setSelectedMonth(parseInt(v))}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>{MONTHS.map((m, i) => <SelectItem key={i} value={i.toString()}>{m}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={selectedYear.toString()} onValueChange={v => setSelectedYear(parseInt(v))}>
              <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
              <SelectContent>{[2024,2025,2026,2027].map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}</SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={fetchAll}><RefreshCw className="w-4 h-4" /></Button>
          </div>
          {!summary ? (
            <div className="text-center py-16">
              <PieChart className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500 font-medium">Belum ada data ringkasan bulan ini</p>
              <p className="text-slate-400 text-sm mt-1">Data akan muncul setelah order masuk ke catatan keuangan</p>
            </div>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {['income','expense'].map(type => (
              <div key={type} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                <h3 className={`font-semibold mb-4 flex items-center gap-2 ${type === 'income' ? 'text-emerald-600' : 'text-red-600'}`}>
                  {type === 'income' ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
                  {type === 'income' ? 'Pemasukan per Kategori' : 'Pengeluaran per Kategori'}
                </h3>
                <div className="space-y-3">
                  {(summary.by_category || []).filter(c => c.type === type && c.total > 0).sort((a,b) => b.total - a.total).map(c => {
                    const total = type === 'income' ? summary.total_income : summary.total_expense;
                    const pct = total > 0 ? Math.round(c.total / total * 100) : 0;
                    return (
                      <div key={c.category_id}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: c.color }} />{c.category_name}</span>
                          <span className="font-medium">{formatPrice(c.total)} <span className="text-slate-400">({pct}%)</span></span>
                        </div>
                        <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: c.color }} />
                        </div>
                      </div>
                    );
                  })}
                  {(summary.by_category || []).filter(c => c.type === type && c.total > 0).length === 0 && (
                    <p className="text-slate-400 text-sm text-center py-4">Tidak ada data bulan ini</p>
                  )}
                </div>
              </div>
            ))}
          </div>
          )}
        </div>
      )}

      {/* Form Modal */}
      <RecordFormModal open={showForm} onClose={() => { setShowForm(false); setEditRecord(null); }} onSaved={fetchAll} categories={categories} editRecord={editRecord} />

      {/* Delete Confirm */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="text-center">
              <div className="w-14 h-14 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-7 h-7 text-red-500" />
              </div>
              <h3 className="font-bold text-lg mb-2">Hapus Catatan?</h3>
              <p className="text-slate-500 text-sm mb-6">Catatan ini akan dihapus permanen dan tidak bisa dikembalikan.</p>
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
