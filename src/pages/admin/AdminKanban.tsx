import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth';
import { toast } from 'sonner';
import {
  Plus, X, Edit2, Trash2, Loader2, MoreHorizontal, Calendar,
  CheckSquare, Archive, StickyNote, Columns, Search,
  ChevronDown, ChevronUp, Flag, Tag, AlignLeft, Clock,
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
interface KanbanBoard {
  id: string; name: string; description: string | null;
  color: string; emoji: string; is_archived: boolean; position: number;
  created_at: string;
}
interface KanbanColumn {
  id: string; board_id: string; name: string; color: string; position: number; card_limit: number | null;
}
interface ChecklistItem { id: string; text: string; done: boolean; }
interface KanbanCard {
  id: string; board_id: string; column_id: string; title: string;
  description: string | null; priority: 'low' | 'medium' | 'high' | 'urgent';
  due_date: string | null; labels: string[];
  checklist: ChecklistItem[];
  position: number; is_archived: boolean; completed_at: string | null;
  created_at: string; updated_at: string;
}
interface Note {
  id: string; title: string; content: string | null; color: string;
  is_pinned: boolean; tags: string[]; is_archived: boolean;
  created_at: string; updated_at: string;
}

const PRIORITY_CONFIG = {
  low:    { label: 'Rendah', color: 'text-slate-500',  bg: 'bg-slate-100 dark:bg-slate-700',        icon: '○', dot: '#94a3b8' },
  medium: { label: 'Sedang', color: 'text-blue-600',   bg: 'bg-blue-100 dark:bg-blue-900/30',        icon: '◑', dot: '#3b82f6' },
  high:   { label: 'Tinggi', color: 'text-orange-600', bg: 'bg-orange-100 dark:bg-orange-900/30',    icon: '●', dot: '#f97316' },
  urgent: { label: 'Urgent', color: 'text-red-600',    bg: 'bg-red-100 dark:bg-red-900/30',          icon: '⚡', dot: '#ef4444' },
};

const NOTE_COLORS = ['#ffffff','#fef9c3','#dcfce7','#dbeafe','#fce7f3','#ede9fe','#ffedd5','#f1f5f9'];
const DEFAULT_COLUMNS = ['To Do', 'In Progress', 'Review', 'Done'];
const LABEL_COLORS = ['#685AFF','#10b981','#3b82f6','#f59e0b','#ef4444','#8b5cf6','#ec4899','#06b6d4'];

// ─── Card Form Modal (Add + Edit) ─────────────────────────────────────────────
interface CardFormProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  columns: KanbanColumn[];
  boardId: string;
  defaultColumnId?: string;
  editCard?: KanbanCard | null;
}

function CardFormModal({ open, onClose, onSaved, columns, boardId, defaultColumnId, editCard }: CardFormProps) {
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newCheckItem, setNewCheckItem] = useState('');
  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: 'medium' as KanbanCard['priority'],
    due_date: '',
    labels: [] as string[],
    column_id: defaultColumnId || '',
    checklist: [] as ChecklistItem[],
  });

  useEffect(() => {
    if (!open) return;
    if (editCard) {
      setForm({
        title: editCard.title,
        description: editCard.description || '',
        priority: editCard.priority,
        due_date: editCard.due_date || '',
        labels: editCard.labels || [],
        column_id: editCard.column_id,
        checklist: editCard.checklist || [],
      });
    } else {
      setForm({
        title: '', description: '', priority: 'medium',
        due_date: '', labels: [],
        column_id: defaultColumnId || columns[0]?.id || '',
        checklist: [],
      });
    }
    setNewLabel('');
    setNewCheckItem('');
  }, [open, editCard, defaultColumnId, columns]);

  const addLabel = () => {
    const l = newLabel.trim();
    if (!l || form.labels.includes(l)) return;
    setForm(f => ({ ...f, labels: [...f.labels, l] }));
    setNewLabel('');
  };

  const removeLabel = (l: string) => setForm(f => ({ ...f, labels: f.labels.filter(x => x !== l) }));

  const addCheckItem = () => {
    const t = newCheckItem.trim();
    if (!t) return;
    setForm(f => ({ ...f, checklist: [...f.checklist, { id: crypto.randomUUID(), text: t, done: false }] }));
    setNewCheckItem('');
  };

  const toggleCheckItem = (id: string) =>
    setForm(f => ({ ...f, checklist: f.checklist.map(c => c.id === id ? { ...c, done: !c.done } : c) }));

  const removeCheckItem = (id: string) =>
    setForm(f => ({ ...f, checklist: f.checklist.filter(c => c.id !== id) }));

  const handleSave = async () => {
    if (!form.title.trim()) { toast.error('Judul wajib diisi'); return; }
    if (!form.column_id) { toast.error('Pilih kolom'); return; }
    setSaving(true);
    try {
      const doneCol = columns.find(c => c.name === 'Done');
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        priority: form.priority,
        due_date: form.due_date || null,
        labels: form.labels,
        checklist: form.checklist,
        column_id: form.column_id,
        updated_at: new Date().toISOString(),
        completed_at: form.column_id === doneCol?.id ? new Date().toISOString() : null,
      };
      if (editCard) {
        const { error } = await supabase.from('kanban_cards').update(payload).eq('id', editCard.id);
        if (error) throw error;
        toast.success('Card diperbarui');
      } else {
        const { data: existing } = await supabase
          .from('kanban_cards').select('position').eq('column_id', form.column_id).order('position', { ascending: false }).limit(1);
        const maxPos = existing?.[0]?.position ?? 0;
        const { error } = await supabase.from('kanban_cards').insert({
          ...payload, board_id: boardId, position: maxPos + 1, created_by: user?.id,
        });
        if (error) throw error;
        toast.success('Card ditambahkan');
      }
      onSaved();
      onClose();
    } catch (err: any) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const doneCount = form.checklist.filter(c => c.done).length;
  const isOverdue = form.due_date && new Date(form.due_date) < new Date() && !editCard?.completed_at;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {editCard ? <Edit2 className="w-4 h-4 text-primary" /> : <Plus className="w-4 h-4 text-primary" />}
            {editCard ? 'Edit Card' : 'Tambah Card Baru'}
          </DialogTitle>
          <DialogDescription>
            {editCard ? 'Perbarui detail task ini' : 'Isi detail task yang ingin ditambahkan'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          {/* Title */}
          <div>
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block flex items-center gap-1">
              <AlignLeft className="w-3 h-3" /> Judul *
            </label>
            <Input
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              placeholder="Judul task..."
              className="font-medium text-base"
              autoFocus
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Deskripsi</label>
            <textarea
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Tambahkan deskripsi detail, langkah-langkah, atau catatan..."
              rows={3}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm resize-none focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
            />
          </div>

          {/* Priority + Column */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block flex items-center gap-1">
                <Flag className="w-3 h-3" /> Prioritas
              </label>
              <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v as KanbanCard['priority'] }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PRIORITY_CONFIG).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      <span className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full" style={{ background: v.dot }} />
                        {v.icon} {v.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Kolom</label>
              <Select value={form.column_id} onValueChange={v => setForm(f => ({ ...f, column_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Pilih kolom" /></SelectTrigger>
                <SelectContent>
                  {columns.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Due Date */}
          <div>
            <label className={`text-xs font-semibold uppercase tracking-wider mb-1.5 block flex items-center gap-1 ${isOverdue ? 'text-red-500' : 'text-slate-500'}`}>
              <Clock className="w-3 h-3" /> Due Date {isOverdue && '⚠️ Terlambat'}
            </label>
            <Input
              type="date"
              value={form.due_date}
              onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))}
              className={isOverdue ? 'border-red-300 dark:border-red-700 focus:ring-red-400' : ''}
            />
          </div>

          {/* Labels */}
          <div>
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block flex items-center gap-1">
              <Tag className="w-3 h-3" /> Labels
            </label>
            {form.labels.length > 0 && (
              <div className="flex gap-1.5 flex-wrap mb-2">
                {form.labels.map(l => (
                  <span key={l} className="flex items-center gap-1 text-xs px-2 py-0.5 bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 rounded-full">
                    {l}
                    <button onClick={() => removeLabel(l)} className="hover:text-red-500 transition-colors">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <Input
                value={newLabel}
                onChange={e => setNewLabel(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addLabel())}
                placeholder="Tambah label... (Enter)"
                className="h-8 text-sm"
              />
              <Button size="sm" variant="outline" onClick={addLabel} className="h-8 px-3">
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>

          {/* Checklist */}
          <div>
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block flex items-center gap-1">
              <CheckSquare className="w-3 h-3" /> Checklist
              {form.checklist.length > 0 && (
                <span className="ml-auto text-xs font-normal text-slate-400">
                  {doneCount}/{form.checklist.length} selesai
                </span>
              )}
            </label>

            {form.checklist.length > 0 && (
              <div className="mb-2 space-y-1.5">
                {/* Progress bar */}
                <div className="h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all"
                    style={{ width: `${form.checklist.length > 0 ? (doneCount / form.checklist.length) * 100 : 0}%` }}
                  />
                </div>
                {form.checklist.map(item => (
                  <div key={item.id} className="flex items-center gap-2 group/item">
                    <button
                      onClick={() => toggleCheckItem(item.id)}
                      className={`w-4 h-4 rounded border-2 flex-shrink-0 flex items-center justify-center transition-all ${
                        item.done
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-slate-300 dark:border-slate-600 hover:border-emerald-400'
                      }`}
                    >
                      {item.done && <span className="text-[10px] font-bold">✓</span>}
                    </button>
                    <span className={`text-sm flex-1 ${item.done ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-300'}`}>
                      {item.text}
                    </span>
                    <button
                      onClick={() => removeCheckItem(item.id)}
                      className="opacity-0 group-hover/item:opacity-100 p-0.5 text-slate-400 hover:text-red-500 transition-all"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <Input
                value={newCheckItem}
                onChange={e => setNewCheckItem(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addCheckItem())}
                placeholder="Tambah item checklist... (Enter)"
                className="h-8 text-sm"
              />
              <Button size="sm" variant="outline" onClick={addCheckItem} className="h-8 px-3">
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            {editCard && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  supabase.from('kanban_cards').delete().eq('id', editCard.id).then(({ error }) => {
                    if (error) { toast.error(error.message); return; }
                    toast.success('Card dihapus');
                    onSaved();
                    onClose();
                  });
                }}
              >
                <Trash2 className="w-4 h-4 mr-1" />Hapus
              </Button>
            )}
            <div className="flex-1" />
            <Button variant="outline" onClick={onClose}>Batal</Button>
            <Button onClick={handleSave} disabled={saving} className="min-w-24">
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {editCard ? 'Simpan' : 'Tambah Card'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Kanban Board View ────────────────────────────────────────────────────────
interface BoardViewProps {
  board: KanbanBoard;
  onBack: () => void;
  showArchive?: boolean;
}

function BoardView({ board, onBack, showArchive = false }: BoardViewProps) {
  const { user } = useAuth();
  const [columns, setColumns] = useState<KanbanColumn[]>([]);
  const [cards, setCards] = useState<KanbanCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [cardForm, setCardForm] = useState<{ open: boolean; columnId?: string; editCard?: KanbanCard | null }>({ open: false });
  const [addingColumn, setAddingColumn] = useState(false);
  const [newColumnName, setNewColumnName] = useState('');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');

  const fetchBoard = useCallback(async () => {
    setLoading(true);
    try {
      const [colRes, cardRes] = await Promise.all([
        supabase.from('kanban_columns').select('*').eq('board_id', board.id).order('position'),
        supabase.from('kanban_cards').select('*').eq('board_id', board.id).eq('is_archived', showArchive).order('position'),
      ]);
      if (colRes.error && colRes.error.code !== '42P01') throw colRes.error;
      if (cardRes.error && cardRes.error.code !== '42P01') throw cardRes.error;
      setColumns(colRes.data || []);
      setCards((cardRes.data || []).map(c => ({ ...c, checklist: c.checklist || [], labels: c.labels || [] })));
    } catch (err: any) {
      if (!err?.message?.includes('does not exist')) toast.error(err.message);
    } finally { setLoading(false); }
  }, [board.id, showArchive]);

  useEffect(() => { fetchBoard(); }, [fetchBoard]);

  const addColumn = async () => {
    if (!newColumnName.trim()) { setAddingColumn(false); return; }
    const maxPos = Math.max(0, ...columns.map(c => c.position));
    const { error } = await supabase.from('kanban_columns').insert({
      board_id: board.id, name: newColumnName.trim(), position: maxPos + 1, color: '#64748b',
    });
    if (error) { toast.error(error.message); return; }
    setNewColumnName(''); setAddingColumn(false); fetchBoard();
  };

  const archiveCard = async (id: string, archive: boolean) => {
    const { error } = await supabase.from('kanban_cards').update({ is_archived: archive, updated_at: new Date().toISOString() }).eq('id', id);
    if (error) { toast.error(error.message); return; }
    toast.success(archive ? 'Card diarsipkan' : 'Card dipulihkan'); fetchBoard();
  };

  const moveCard = async (cardId: string, newColumnId: string) => {
    const col = columns.find(c => c.id === newColumnId);
    const maxPos = Math.max(0, ...cards.filter(c => c.column_id === newColumnId).map(c => c.position));
    const { error } = await supabase.from('kanban_cards').update({
      column_id: newColumnId, position: maxPos + 1,
      completed_at: col?.name === 'Done' ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }).eq('id', cardId);
    if (error) { toast.error(error.message); return; }
    fetchBoard();
  };

  const filteredCards = (columnId: string) => cards.filter(c => {
    if (c.column_id !== columnId) return false;
    if (priorityFilter !== 'all' && c.priority !== priorityFilter) return false;
    if (search) return c.title.toLowerCase().includes(search.toLowerCase()) || (c.description || '').toLowerCase().includes(search.toLowerCase());
    return true;
  });

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-4">
      {/* Board Header */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={onBack} className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 text-sm flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-slate-800 px-2 py-1 rounded-lg transition-colors flex-shrink-0">
            ← Boards
          </button>
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span className="text-xl sm:text-2xl">{board.emoji}</span>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">{board.name}</h2>
            {showArchive && <Badge variant="secondary">Arsip</Badge>}
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari card..." className="pl-8 h-8 text-sm" />
          </div>
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="h-8 text-sm w-32 flex-shrink-0"><SelectValue placeholder="Prioritas" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua</SelectItem>
              {Object.entries(PRIORITY_CONFIG).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full" style={{ background: v.dot }} />{v.label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {!showArchive && (
            <Button size="sm" className="h-8 flex-shrink-0" onClick={() => setCardForm({ open: true, columnId: columns[0]?.id })}>
              <Plus className="w-4 h-4 sm:mr-1" /><span className="hidden sm:inline">Tambah Card</span>
            </Button>
          )}
        </div>
      </div>

      {/* Columns */}
      <div className="flex gap-4 overflow-x-auto pb-4" style={{ minHeight: '60vh' }}>
        {columns.map(col => {
          const colCards = filteredCards(col.id);
          const isDone = col.name === 'Done';
          return (
            <div key={col.id} className="flex-shrink-0 w-72 flex flex-col">
              {/* Column Header */}
              <div className="flex items-center justify-between mb-3 px-1">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: col.color }} />
                  <span className="font-semibold text-sm text-slate-700 dark:text-slate-300">{col.name}</span>
                  <span className="text-xs bg-slate-200 dark:bg-slate-700 text-slate-500 px-1.5 py-0.5 rounded-full">{colCards.length}</span>
                </div>
                {!showArchive && (
                  <button
                    onClick={() => setCardForm({ open: true, columnId: col.id })}
                    className="w-6 h-6 flex items-center justify-center text-slate-400 hover:text-primary hover:bg-primary/10 rounded-md transition-colors"
                    title="Tambah card"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Cards */}
              <div className={`flex-1 space-y-2 rounded-xl p-2 min-h-24 ${isDone ? 'bg-emerald-50/50 dark:bg-emerald-900/10' : 'bg-slate-100/50 dark:bg-slate-800/30'}`}>
                {colCards.map(card => {
                  const isOverdue = card.due_date && new Date(card.due_date) < new Date() && !card.completed_at;
                  const p = PRIORITY_CONFIG[card.priority];
                  const checkDone = (card.checklist || []).filter(c => c.done).length;
                  const checkTotal = (card.checklist || []).length;
                  return (
                    <div
                      key={card.id}
                      className="bg-white dark:bg-slate-800 rounded-xl p-3 shadow-sm border border-slate-200 dark:border-slate-700 hover:shadow-md hover:border-primary/30 transition-all cursor-pointer group"
                      onClick={() => setCardForm({ open: true, editCard: card })}
                    >
                      {/* Priority + Labels */}
                      <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${p.bg} ${p.color}`}>
                          {p.icon} {p.label}
                        </span>
                        {(card.labels || []).slice(0, 2).map(l => (
                          <span key={l} className="text-[10px] px-1.5 py-0.5 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400">{l}</span>
                        ))}
                        {(card.labels || []).length > 2 && (
                          <span className="text-[10px] text-slate-400">+{card.labels.length - 2}</span>
                        )}
                      </div>

                      <p className={`text-sm font-medium leading-snug ${card.completed_at ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}`}>
                        {card.title}
                      </p>
                      {card.description && (
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2">{card.description}</p>
                      )}

                      {/* Checklist progress */}
                      {checkTotal > 0 && (
                        <div className="mt-2">
                          <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                            <span className="flex items-center gap-1"><CheckSquare className="w-3 h-3" />{checkDone}/{checkTotal}</span>
                          </div>
                          <div className="h-1 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${(checkDone / checkTotal) * 100}%` }} />
                          </div>
                        </div>
                      )}

                      {/* Footer */}
                      <div className="flex items-center justify-between mt-2.5">
                        {card.due_date ? (
                          <span className={`text-[10px] flex items-center gap-1 ${isOverdue ? 'text-red-500' : 'text-slate-400'}`}>
                            <Calendar className="w-3 h-3" />
                            {new Date(card.due_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                            {isOverdue && ' ⚠️'}
                          </span>
                        ) : <span />}

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={e => e.stopPropagation()}>
                            <button className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-slate-600 rounded transition-all">
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" onClick={e => e.stopPropagation()}>
                            <DropdownMenuItem onClick={() => setCardForm({ open: true, editCard: card })}>
                              <Edit2 className="w-4 h-4 mr-2" />Edit
                            </DropdownMenuItem>
                            {columns.filter(c => c.id !== col.id).map(c => (
                              <DropdownMenuItem key={c.id} onClick={() => moveCard(card.id, c.id)}>
                                → Pindah ke {c.name}
                              </DropdownMenuItem>
                            ))}
                            <DropdownMenuItem onClick={() => archiveCard(card.id, true)} className="text-orange-600">
                              <Archive className="w-4 h-4 mr-2" />Arsipkan
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  );
                })}

                {colCards.length === 0 && (
                  <div className="text-center py-6 text-slate-400 text-xs">
                    {showArchive ? 'Tidak ada card diarsipkan' : 'Belum ada task'}
                  </div>
                )}
              </div>

              {/* Add Card Button */}
              {!showArchive && (
                <button
                  onClick={() => setCardForm({ open: true, columnId: col.id })}
                  className="mt-2 w-full py-2 text-xs text-slate-400 hover:text-primary hover:bg-primary/5 rounded-xl transition-colors flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />Tambah Card
                </button>
              )}
            </div>
          );
        })}

        {/* Add Column */}
        {!showArchive && (
          <div className="flex-shrink-0 w-72">
            {addingColumn ? (
              <div className="bg-white dark:bg-slate-800 rounded-xl p-3 border-2 border-primary/30 shadow-sm">
                <Input
                  value={newColumnName}
                  onChange={e => setNewColumnName(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') addColumn(); if (e.key === 'Escape') { setAddingColumn(false); setNewColumnName(''); } }}
                  placeholder="Nama kolom..." autoFocus className="mb-2"
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={addColumn} className="flex-1">Tambah</Button>
                  <Button size="sm" variant="outline" onClick={() => { setAddingColumn(false); setNewColumnName(''); }}>Batal</Button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setAddingColumn(true)}
                className="w-full h-12 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl text-slate-400 hover:text-primary hover:border-primary/50 transition-colors flex items-center justify-center gap-2 text-sm"
              >
                <Plus className="w-4 h-4" />Tambah Kolom
              </button>
            )}
          </div>
        )}
      </div>

      <CardFormModal
        open={cardForm.open}
        onClose={() => setCardForm({ open: false })}
        onSaved={fetchBoard}
        columns={columns}
        boardId={board.id}
        defaultColumnId={cardForm.columnId}
        editCard={cardForm.editCard}
      />
    </div>
  );
}

// ─── Notes View ───────────────────────────────────────────────────────────────
function NotesView() {
  const { user } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [editNote, setEditNote] = useState<Note | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', content: '', color: '#ffffff', tags: '', is_pinned: false });
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('notes').select('*')
      .eq('is_archived', showArchived)
      .order('is_pinned', { ascending: false })
      .order('updated_at', { ascending: false });
    if (error && error.code !== '42P01' && !error.message?.includes('does not exist')) {
      toast.error(error.message);
    }
    setNotes(data || []);
    setLoading(false);
  }, [showArchived]);

  useEffect(() => { fetchNotes(); }, [fetchNotes]);

  const openEdit = (note: Note) => {
    setEditNote(note);
    setForm({ title: note.title, content: note.content || '', color: note.color, tags: (note.tags || []).join(', '), is_pinned: note.is_pinned });
    setShowForm(true);
  };

  const openNew = () => {
    setEditNote(null);
    setForm({ title: '', content: '', color: '#ffffff', tags: '', is_pinned: false });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.title.trim()) { toast.error('Judul wajib diisi'); return; }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(), content: form.content.trim() || null,
        color: form.color, tags: form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        is_pinned: form.is_pinned, updated_at: new Date().toISOString(),
      };
      if (editNote) {
        const { error } = await supabase.from('notes').update(payload).eq('id', editNote.id);
        if (error) throw error;
        toast.success('Note diperbarui');
      } else {
        const { error } = await supabase.from('notes').insert({ ...payload, created_by: user?.id });
        if (error) throw error;
        toast.success('Note ditambahkan');
      }
      setShowForm(false); fetchNotes();
    } catch (err: any) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const deleteNote = async (id: string) => {
    const { error } = await supabase.from('notes').delete().eq('id', id);
    if (error) { toast.error(error.message); return; }
    toast.success('Note dihapus'); fetchNotes();
  };

  const togglePin = async (note: Note) => {
    await supabase.from('notes').update({ is_pinned: !note.is_pinned, updated_at: new Date().toISOString() }).eq('id', note.id);
    fetchNotes();
  };

  const archiveNote = async (id: string, archive: boolean) => {
    await supabase.from('notes').update({ is_archived: archive, updated_at: new Date().toISOString() }).eq('id', id);
    toast.success(archive ? 'Note diarsipkan' : 'Note dipulihkan'); fetchNotes();
  };

  const filtered = notes.filter(n =>
    !search || n.title.toLowerCase().includes(search.toLowerCase()) || (n.content || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari notes..." className="pl-9" />
        </div>
        <button
          onClick={() => setShowArchived(!showArchived)}
          className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${showArchived ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'}`}
        >
          <Archive className="w-4 h-4" />{showArchived ? 'Lihat Aktif' : 'Arsip'}
        </button>
        <Button onClick={openNew} size="sm"><Plus className="w-4 h-4 mr-2" />Tambah Note</Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <StickyNote className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 font-medium">Belum ada notes</p>
          <p className="text-slate-400 text-sm mt-1">Klik "Tambah Note" untuk mulai mencatat</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map(note => (
            <div
              key={note.id}
              className="rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700 hover:shadow-md transition-all group relative"
              style={{ background: note.color === '#ffffff' ? undefined : note.color + '33' }}
            >
              {note.is_pinned && <span className="absolute top-3 right-3 text-amber-500 text-sm">📌</span>}
              <h3 className="font-semibold text-slate-900 dark:text-white mb-2 pr-6 line-clamp-2">{note.title}</h3>
              {note.content && <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-4 mb-3">{note.content}</p>}
              {note.tags?.length > 0 && (
                <div className="flex gap-1 flex-wrap mb-3">
                  {note.tags.map(t => <span key={t} className="text-[10px] px-1.5 py-0.5 bg-slate-200 dark:bg-slate-700 text-slate-500 rounded">{t}</span>)}
                </div>
              )}
              <div className="flex items-center justify-between mt-auto">
                <span className="text-[10px] text-slate-400">
                  {new Date(note.updated_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                </span>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => togglePin(note)} className="p-1 text-slate-400 hover:text-amber-500 rounded" title={note.is_pinned ? 'Unpin' : 'Pin'}>📌</button>
                  <button onClick={() => openEdit(note)} className="p-1 text-slate-400 hover:text-primary rounded"><Edit2 className="w-3.5 h-3.5" /></button>
                  <button onClick={() => archiveNote(note.id, !note.is_archived)} className="p-1 text-slate-400 hover:text-orange-500 rounded"><Archive className="w-3.5 h-3.5" /></button>
                  <button onClick={() => deleteNote(note.id)} className="p-1 text-slate-400 hover:text-red-500 rounded"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editNote ? 'Edit Note' : 'Tambah Note Baru'}</DialogTitle>
            <DialogDescription>Buat catatan cepat untuk tim</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Judul note..." className="font-medium" autoFocus />
            <textarea
              value={form.content}
              onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
              placeholder="Isi catatan..." rows={5}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm resize-none focus:ring-2 focus:ring-primary outline-none"
            />
            <div>
              <label className="text-xs font-medium text-slate-500 mb-2 block">Warna Note</label>
              <div className="flex gap-2 flex-wrap">
                {NOTE_COLORS.map(c => (
                  <button key={c} onClick={() => setForm(f => ({ ...f, color: c }))}
                    className={`w-7 h-7 rounded-full border-2 transition-all ${form.color === c ? 'border-primary scale-110' : 'border-slate-200 dark:border-slate-600'}`}
                    style={{ background: c === '#ffffff' ? 'white' : c + '66' }} />
                ))}
              </div>
            </div>
            <Input value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} placeholder="Tags (pisah koma): penting, ide, todo" />
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.is_pinned} onChange={e => setForm(f => ({ ...f, is_pinned: e.target.checked }))} className="rounded" />
              <span className="text-sm text-slate-700 dark:text-slate-300">📌 Pin note ini</span>
            </label>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" onClick={() => setShowForm(false)} className="flex-1">Batal</Button>
              <Button onClick={handleSave} disabled={saving} className="flex-1">
                {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}Simpan
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Main Kanban Page ─────────────────────────────────────────────────────────
export default function AdminKanban() {
  const { user } = useAuth();
  const [boards, setBoards] = useState<KanbanBoard[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeBoard, setActiveBoard] = useState<KanbanBoard | null>(null);
  const [showArchive, setShowArchive] = useState(false);
  const [activeTab, setActiveTab] = useState<'boards' | 'notes' | 'archive'>('boards');
  const [showNewBoard, setShowNewBoard] = useState(false);
  const [newBoard, setNewBoard] = useState({ name: '', description: '', color: '#685AFF', emoji: '📋' });
  const [creating, setCreating] = useState(false);

  const fetchBoards = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from('kanban_boards').select('*').eq('is_archived', false).order('position');
    if (error && error.code !== '42P01' && !error.message?.includes('does not exist')) {
      toast.error(error.message);
    }
    setBoards(data || []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchBoards(); }, [fetchBoards]);

  const createBoard = async () => {
    if (!newBoard.name.trim()) { toast.error('Nama board wajib diisi'); return; }
    setCreating(true);
    try {
      const { data: board, error } = await supabase.from('kanban_boards').insert({
        name: newBoard.name.trim(), description: newBoard.description.trim() || null,
        color: newBoard.color, emoji: newBoard.emoji, created_by: user?.id,
      }).select().single();
      if (error) throw error;
      const colInserts = DEFAULT_COLUMNS.map((name, i) => ({
        board_id: board.id, name, position: i,
        color: ['#94a3b8', '#3b82f6', '#f59e0b', '#10b981'][i],
      }));
      await supabase.from('kanban_columns').insert(colInserts);
      toast.success('Board berhasil dibuat');
      setShowNewBoard(false);
      setNewBoard({ name: '', description: '', color: '#685AFF', emoji: '📋' });
      fetchBoards();
    } catch (err: any) { toast.error(err.message); }
    finally { setCreating(false); }
  };

  const deleteBoard = async (id: string) => {
    const { error } = await supabase.from('kanban_boards').delete().eq('id', id);
    if (error) { toast.error(error.message); return; }
    toast.success('Board dihapus'); fetchBoards();
  };

  const BOARD_EMOJIS = ['📋', '🚀', '💡', '🎯', '🔥', '⚡', '🛠️', '📊', '🎨', '📦', '🔐', '💰'];

  if (activeBoard) {
    return (
      <BoardView
        board={activeBoard}
        onBack={() => { setActiveBoard(null); setShowArchive(false); }}
        showArchive={showArchive}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Columns className="w-6 h-6 sm:w-7 sm:h-7 text-violet-500" /> Workspace
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">Kelola task dengan Kanban board dan catatan tim</p>
        </div>
      </div>

      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-full sm:w-fit overflow-x-auto">
        {[
          { id: 'boards', label: 'Kanban Boards', icon: Columns },
          { id: 'notes', label: 'Notes', icon: StickyNote },
          { id: 'archive', label: 'Arsip', icon: Archive },
        ].map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap flex-1 sm:flex-none justify-center sm:justify-start ${activeTab === tab.id ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
            <tab.icon className="w-4 h-4" />{tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'notes' && <NotesView />}

      {activeTab === 'archive' && (
        <div className="space-y-4">
          <p className="text-slate-500 text-sm">Pilih board untuk melihat card yang diarsipkan</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {boards.map(board => (
              <button key={board.id} onClick={() => { setActiveBoard(board); setShowArchive(true); }}
                className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-primary/50 hover:shadow-md transition-all text-left">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{board.emoji}</span>
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{board.name}</p>
                    <p className="text-xs text-slate-400">Lihat arsip →</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'boards' && (
        <>
          {loading ? (
            <div className="flex items-center justify-center h-48"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {boards.map(board => (
                <div key={board.id} className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-primary/50 hover:shadow-lg transition-all overflow-hidden">
                  <div className="h-2" style={{ background: board.color }} />
                  <div className="p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <span className="text-3xl">{board.emoji}</span>
                        <div>
                          <h3 className="font-bold text-slate-900 dark:text-white">{board.name}</h3>
                          {board.description && <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{board.description}</p>}
                        </div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button className="opacity-0 group-hover:opacity-100 p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-all">
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => deleteBoard(board.id)} className="text-red-600">
                            <Trash2 className="w-4 h-4 mr-2" />Hapus Board
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <p className="text-xs text-slate-400 mb-4">
                      Dibuat {new Date(board.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                    <button onClick={() => { setActiveBoard(board); setShowArchive(false); }}
                      className="w-full py-2.5 bg-primary/10 hover:bg-primary text-primary hover:text-white rounded-xl text-sm font-semibold transition-all">
                      Buka Board →
                    </button>
                  </div>
                </div>
              ))}
              <button onClick={() => setShowNewBoard(true)}
                className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-primary/50 hover:bg-primary/5 transition-all p-5 flex flex-col items-center justify-center gap-3 min-h-40">
                <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
                  <Plus className="w-6 h-6 text-primary" />
                </div>
                <p className="font-semibold text-slate-600 dark:text-slate-400">Buat Board Baru</p>
              </button>
            </div>
          )}
        </>
      )}

      <Dialog open={showNewBoard} onOpenChange={setShowNewBoard}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Buat Kanban Board Baru</DialogTitle>
            <DialogDescription>Board akan dibuat dengan 4 kolom default: To Do, In Progress, Review, Done</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-medium text-slate-500 mb-2 block">Emoji Board</label>
              <div className="flex gap-2 flex-wrap">
                {BOARD_EMOJIS.map(e => (
                  <button key={e} onClick={() => setNewBoard(f => ({ ...f, emoji: e }))}
                    className={`w-9 h-9 rounded-lg text-xl flex items-center justify-center transition-all ${newBoard.emoji === e ? 'bg-primary/20 ring-2 ring-primary' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200'}`}>
                    {e}
                  </button>
                ))}
              </div>
            </div>
            <Input value={newBoard.name} onChange={e => setNewBoard(f => ({ ...f, name: e.target.value }))} placeholder="Nama board..." className="font-medium" autoFocus />
            <Input value={newBoard.description} onChange={e => setNewBoard(f => ({ ...f, description: e.target.value }))} placeholder="Deskripsi (opsional)" />
            <div>
              <label className="text-xs font-medium text-slate-500 mb-2 block">Warna Board</label>
              <div className="flex gap-2">
                {['#685AFF', '#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899'].map(c => (
                  <button key={c} onClick={() => setNewBoard(f => ({ ...f, color: c }))}
                    className={`w-7 h-7 rounded-full border-2 transition-all ${newBoard.color === c ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'}`}
                    style={{ background: c }} />
                ))}
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" onClick={() => setShowNewBoard(false)} className="flex-1">Batal</Button>
              <Button onClick={createBoard} disabled={creating} className="flex-1">
                {creating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Plus className="w-4 h-4 mr-2" />}Buat Board
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
