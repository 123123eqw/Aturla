import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Badge } from '@/shared/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { toast } from 'sonner';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Eye,
  EyeOff,
  Star,
  BookOpen,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';

interface KBEntry {
  id: string;
  slug: string;
  title: string;
  category: string;
  question: string | null;
  answer: string | null;
  content: string | null;
  excerpt: string | null;
  tags: string[];
  related_slugs: string[];
  product_slugs: string[];
  is_active: boolean;
  is_featured: boolean;
  view_count: number;
  helpful_count: number;
  sort_order: number;
  schema_type: string;
  created_at: string;
  updated_at: string;
}

const CATEGORIES = [
  { value: 'general', label: 'General' },
  { value: 'nokos', label: 'Nokos' },
  { value: 'apps-premium', label: 'Apps Premium' },
  { value: 'top-up-game', label: 'Top Up Game' },
  { value: 'affiliate', label: 'Affiliate' },
  { value: 'pricing', label: 'Pricing' },
  { value: 'security', label: 'Security' },
];

const SCHEMA_TYPES = [
  { value: 'FAQPage', label: 'FAQ (FAQPage)' },
  { value: 'HowTo', label: 'How To (HowTo)' },
  { value: 'Article', label: 'Article' },
];

const CATEGORY_COLORS: Record<string, string> = {
  'general': 'bg-gray-100 text-gray-700',
  'nokos': 'bg-violet-100 text-violet-700',
  'apps-premium': 'bg-blue-100 text-blue-700',
  'top-up-game': 'bg-orange-100 text-orange-700',
  'affiliate': 'bg-pink-100 text-pink-700',
  'pricing': 'bg-yellow-100 text-yellow-700',
  'security': 'bg-red-100 text-red-700',
};

const emptyEntry: Omit<KBEntry, 'id' | 'view_count' | 'helpful_count' | 'created_at' | 'updated_at'> = {
  slug: '',
  title: '',
  category: 'general',
  question: '',
  answer: '',
  content: '',
  excerpt: '',
  tags: [],
  related_slugs: [],
  product_slugs: [],
  is_active: true,
  is_featured: false,
  sort_order: 0,
  schema_type: 'FAQPage',
};

export default function AdminKnowledgeBase() {
  const [entries, setEntries] = useState<KBEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<typeof emptyEntry & { id?: string }>(emptyEntry);
  const [saving, setSaving] = useState(false);
  const [tagInput, setTagInput] = useState('');

  const fetchEntries = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('knowledge_base')
        .select('*')
        .order('sort_order', { ascending: true });

      if (error) throw error;
      setEntries(data || []);
    } catch (err: any) {
      toast.error('Gagal memuat knowledge base: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEntries();
  }, []);

  const filtered = entries.filter(e => {
    const matchSearch = search === '' ||
      e.title.toLowerCase().includes(search.toLowerCase()) ||
      (e.question || '').toLowerCase().includes(search.toLowerCase()) ||
      (e.answer || '').toLowerCase().includes(search.toLowerCase());
    const matchCat = categoryFilter === 'all' || e.category === categoryFilter;
    return matchSearch && matchCat;
  });

  const openCreate = () => {
    setEditEntry(emptyEntry);
    setTagInput('');
    setDialogOpen(true);
  };

  const openEdit = (entry: KBEntry) => {
    setEditEntry({
      id: entry.id,
      slug: entry.slug,
      title: entry.title,
      category: entry.category,
      question: entry.question || '',
      answer: entry.answer || '',
      content: entry.content || '',
      excerpt: entry.excerpt || '',
      tags: entry.tags || [],
      related_slugs: entry.related_slugs || [],
      product_slugs: entry.product_slugs || [],
      is_active: entry.is_active,
      is_featured: entry.is_featured,
      sort_order: entry.sort_order,
      schema_type: entry.schema_type,
    });
    setTagInput((entry.tags || []).join(', '));
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!editEntry.slug.trim() || !editEntry.title.trim()) {
      toast.error('Slug dan Title wajib diisi');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...editEntry,
        tags: tagInput.split(',').map(t => t.trim()).filter(Boolean),
        question: editEntry.question || null,
        answer: editEntry.answer || null,
        content: editEntry.content || null,
        excerpt: editEntry.excerpt || null,
      };

      if ('id' in editEntry && editEntry.id) {
        const { error } = await supabase
          .from('knowledge_base')
          .update(payload)
          .eq('id', editEntry.id);
        if (error) throw error;
        toast.success('Entry berhasil diupdate');
      } else {
        const { error } = await supabase
          .from('knowledge_base')
          .insert([payload]);
        if (error) throw error;
        toast.success('Entry berhasil ditambahkan');
      }

      setDialogOpen(false);
      fetchEntries();
    } catch (err: any) {
      toast.error('Gagal menyimpan: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (entry: KBEntry) => {
    try {
      const { error } = await supabase
        .from('knowledge_base')
        .update({ is_active: !entry.is_active })
        .eq('id', entry.id);
      if (error) throw error;
      setEntries(prev => prev.map(e => e.id === entry.id ? { ...e, is_active: !e.is_active } : e));
      toast.success(entry.is_active ? 'Entry dinonaktifkan' : 'Entry diaktifkan');
    } catch (err: any) {
      toast.error('Gagal: ' + err.message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Hapus entry ini? Tindakan tidak bisa dibatalkan.')) return;
    try {
      const { error } = await supabase.from('knowledge_base').delete().eq('id', id);
      if (error) throw error;
      setEntries(prev => prev.filter(e => e.id !== id));
      toast.success('Entry dihapus');
    } catch (err: any) {
      toast.error('Gagal menghapus: ' + err.message);
    }
  };

  const generateSlug = (title: string) =>
    title.toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();

  const stats = {
    total: entries.length,
    active: entries.filter(e => e.is_active).length,
    featured: entries.filter(e => e.is_featured).length,
    totalViews: entries.reduce((sum, e) => sum + (e.view_count || 0), 0),
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-violet-600" />
            Knowledge Base
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Kelola Q&A dan panduan untuk AI citation & GEO domination
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={fetchEntries}>
            <RefreshCw className="w-4 h-4 mr-1" />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open('/api/knowledge?format=schema', '_blank')}
          >
            <ExternalLink className="w-4 h-4 mr-1" />
            Preview Schema
          </Button>
          <Button onClick={openCreate} size="sm">
            <Plus className="w-4 h-4 mr-1" />
            Tambah Entry
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Entries', value: stats.total, color: 'text-blue-600' },
          { label: 'Active', value: stats.active, color: 'text-green-600' },
          { label: 'Featured', value: stats.featured, color: 'text-yellow-600' },
          { label: 'Total Views', value: stats.totalViews.toLocaleString(), color: 'text-violet-600' },
        ].map(s => (
          <Card key={s.label} className="text-center">
            <CardContent className="py-4 px-3">
              <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
              <div className="text-xs text-gray-500 mt-0.5">{s.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Cari judul, pertanyaan, atau jawaban..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="Semua Kategori" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Kategori</SelectItem>
            {CATEGORIES.map(c => (
              <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-gray-400">
              <RefreshCw className="w-5 h-5 animate-spin mr-2" />
              Memuat...
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400">
              <BookOpen className="w-10 h-10 mb-3 opacity-50" />
              <p className="text-sm">Tidak ada entry ditemukan</p>
              <Button variant="ghost" size="sm" className="mt-2" onClick={openCreate}>
                <Plus className="w-4 h-4 mr-1" /> Tambah Entry Pertama
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50 dark:bg-gray-800/50">
                    <th className="text-left py-3 px-4 font-medium text-gray-500 text-xs uppercase tracking-wider">Entry</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-500 text-xs uppercase tracking-wider hidden md:table-cell">Kategori</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-500 text-xs uppercase tracking-wider hidden lg:table-cell">Tags</th>
                    <th className="text-center py-3 px-4 font-medium text-gray-500 text-xs uppercase tracking-wider">Views</th>
                    <th className="text-center py-3 px-4 font-medium text-gray-500 text-xs uppercase tracking-wider">Status</th>
                    <th className="text-right py-3 px-4 font-medium text-gray-500 text-xs uppercase tracking-wider">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map(entry => (
                    <tr key={entry.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-start gap-2">
                          {entry.is_featured && (
                            <Star className="w-3 h-3 text-yellow-500 flex-shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-gray-900 dark:text-white text-sm leading-tight truncate max-w-[250px]">
                              {entry.title}
                            </p>
                            <p className="text-xs text-gray-400 mt-0.5 font-mono truncate max-w-[250px]">
                              {entry.slug}
                            </p>
                            {entry.question && (
                              <p className="text-xs text-gray-500 mt-1 line-clamp-1">
                                Q: {entry.question}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell">
                        <Badge className={`text-xs ${CATEGORY_COLORS[entry.category] || 'bg-gray-100 text-gray-700'}`}>
                          {entry.category}
                        </Badge>
                        <div className="text-xs text-gray-400 mt-1">{entry.schema_type}</div>
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell">
                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                          {(entry.tags || []).slice(0, 3).map(tag => (
                            <span key={tag} className="px-1.5 py-0.5 bg-gray-100 text-gray-600 text-xs rounded">
                              {tag}
                            </span>
                          ))}
                          {(entry.tags || []).length > 3 && (
                            <span className="text-xs text-gray-400">+{entry.tags.length - 3}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          {(entry.view_count || 0).toLocaleString()}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => handleToggleActive(entry)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium transition-colors ${
                            entry.is_active
                              ? 'bg-green-100 text-green-700 hover:bg-green-200'
                              : 'bg-red-100 text-red-700 hover:bg-red-200'
                          }`}
                        >
                          {entry.is_active ? (
                            <><Eye className="w-3 h-3" /> Aktif</>
                          ) : (
                            <><EyeOff className="w-3 h-3" /> Nonaktif</>
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEdit(entry)}
                            className="h-7 w-7 p-0"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(entry.id)}
                            className="h-7 w-7 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog: Create/Edit */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {'id' in editEntry && editEntry.id ? 'Edit Entry' : 'Tambah Entry Baru'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            {/* Title + Slug */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-gray-700 block mb-1">Title *</label>
                <Input
                  value={editEntry.title}
                  onChange={e => {
                    const title = e.target.value;
                    setEditEntry(prev => ({
                      ...prev,
                      title,
                      slug: ('id' in prev && prev.id) ? prev.slug : generateSlug(title),
                    }));
                  }}
                  placeholder="Judul entry"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700 block mb-1">Slug *</label>
                <Input
                  value={editEntry.slug}
                  onChange={e => setEditEntry(prev => ({ ...prev, slug: e.target.value }))}
                  placeholder="url-slug"
                  className="font-mono text-sm"
                />
              </div>
            </div>

            {/* Category + Schema Type + Sort Order */}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-medium text-gray-700 block mb-1">Kategori</label>
                <Select value={editEntry.category} onValueChange={v => setEditEntry(prev => ({ ...prev, category: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700 block mb-1">Schema Type</label>
                <Select value={editEntry.schema_type} onValueChange={v => setEditEntry(prev => ({ ...prev, schema_type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SCHEMA_TYPES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700 block mb-1">Sort Order</label>
                <Input
                  type="number"
                  value={editEntry.sort_order}
                  onChange={e => setEditEntry(prev => ({ ...prev, sort_order: parseInt(e.target.value) || 0 }))}
                />
              </div>
            </div>

            {/* Question */}
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">Pertanyaan</label>
              <Input
                value={editEntry.question || ''}
                onChange={e => setEditEntry(prev => ({ ...prev, question: e.target.value }))}
                placeholder="Pertanyaan yang sering ditanyakan..."
              />
            </div>

            {/* Answer */}
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">Jawaban</label>
              <textarea
                value={editEntry.answer || ''}
                onChange={e => setEditEntry(prev => ({ ...prev, answer: e.target.value }))}
                placeholder="Jawaban lengkap dan informatif..."
                className="w-full min-h-[120px] text-sm border rounded-md px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-primary resize-y"
              />
            </div>

            {/* Excerpt */}
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">
                Excerpt <span className="text-gray-400">(untuk meta description, max 160 char)</span>
              </label>
              <Input
                value={editEntry.excerpt || ''}
                onChange={e => setEditEntry(prev => ({ ...prev, excerpt: e.target.value }))}
                placeholder="Ringkasan singkat..."
                maxLength={160}
              />
              <p className="text-xs text-gray-400 mt-1">{(editEntry.excerpt || '').length}/160</p>
            </div>

            {/* Tags */}
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">
                Tags <span className="text-gray-400">(pisahkan dengan koma)</span>
              </label>
              <Input
                value={tagInput}
                onChange={e => setTagInput(e.target.value)}
                placeholder="nokos, virtual number, otp..."
              />
            </div>

            {/* Toggles */}
            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editEntry.is_active}
                  onChange={e => setEditEntry(prev => ({ ...prev, is_active: e.target.checked }))}
                  className="w-4 h-4 rounded"
                />
                <span className="text-sm text-gray-700">Aktif</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editEntry.is_featured}
                  onChange={e => setEditEntry(prev => ({ ...prev, is_featured: e.target.checked }))}
                  className="w-4 h-4 rounded"
                />
                <span className="text-sm text-gray-700">Featured</span>
              </label>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? 'Menyimpan...' : 'id' in editEntry && editEntry.id ? 'Update' : 'Simpan'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
