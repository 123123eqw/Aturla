import { useState, useCallback, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  Bell,
  Send,
  Users,
  User,
  Search,
  CheckSquare,
  Square,
  Loader2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Link as LinkIcon,
  Tag,
  Megaphone,
  Crown,
  AlertTriangle,
  UserPlus,
} from "lucide-react";
import { CrmService, type CrmCustomer, type CrmSegment } from "@/services/crm.service";
import { useToast } from "@/shared/hooks/use-toast";

const SEGMENT_CONFIG: Record<CrmSegment, { label: string; icon: string; color: string }> = {
  vip:      { label: 'VIP',      icon: '👑', color: 'text-purple-600' },
  regular:  { label: 'Regular',  icon: '👤', color: 'text-blue-600' },
  at_risk:  { label: 'At Risk',  icon: '⚠️', color: 'text-orange-600' },
  churned:  { label: 'Churned',  icon: '💔', color: 'text-red-600' },
  new:      { label: 'New',      icon: '🆕', color: 'text-green-600' },
};

const NOTIF_TYPES = [
  { value: 'admin_broadcast', label: '📢 Broadcast', desc: 'Pengumuman umum' },
  { value: 'promo',           label: '🎁 Promo',     desc: 'Penawaran & diskon' },
  { value: 'reminder',        label: '⏰ Reminder',  desc: 'Pengingat aksi' },
  { value: 'info',            label: 'ℹ️ Info',      desc: 'Informasi penting' },
  { value: 'warning',         label: '⚠️ Warning',   desc: 'Peringatan akun' },
];

const PAGE_SIZE = 15;

interface SendResult { sent: number; failed: number }

export default function CrmNotificationsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // --- recipient mode: 'selected' | 'segment' | 'all'
  const [mode, setMode] = useState<'selected' | 'segment' | 'all'>('selected');

  // --- customer list state
  const [search, setSearch]               = useState('');
  const [segmentFilter, setSegmentFilter] = useState<string>('all');
  const [page, setPage]                   = useState(0);
  const [selectedIds, setSelectedIds]     = useState<string[]>([]);

  // --- form state
  const [title, setTitle]       = useState('');
  const [body, setBody]         = useState('');
  const [link, setLink]         = useState('');
  const [notifType, setNotifType] = useState('admin_broadcast');
  const [bulkSegment, setBulkSegment] = useState<string>('all');

  // --- result
  const [lastResult, setLastResult] = useState<SendResult | null>(null);

  // fetch customers for picker
  const { data: customersData, isLoading } = useQuery({
    queryKey: ['crm-notif-customers', segmentFilter, search, page],
    queryFn: () => CrmService.getCustomers({
      segment: segmentFilter !== 'all' ? segmentFilter as CrmSegment : undefined,
      search: search || undefined,
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    }),
    staleTime: 30000,
  });

  const customers   = useMemo(() => customersData?.customers || [], [customersData?.customers]);
  const total       = customersData?.total || 0;
  const totalPages  = Math.ceil(total / PAGE_SIZE);

  // send mutation
  const sendMutation = useMutation({
    mutationFn: async () => {
      if (!title.trim() || !body.trim()) throw new Error('Judul dan isi notifikasi wajib diisi');

      let userIds: string[] = [];

      if (mode === 'selected') {
        if (selectedIds.length === 0) throw new Error('Pilih minimal 1 penerima');
        userIds = selectedIds;
      } else if (mode === 'segment') {
        userIds = await CrmService.getAllUserIds({
          segment: bulkSegment !== 'all' ? bulkSegment as CrmSegment : undefined,
        });
        if (userIds.length === 0) throw new Error('Tidak ada user di segment ini');
      } else {
        // all
        userIds = await CrmService.getAllUserIds();
        if (userIds.length === 0) throw new Error('Tidak ada user terdaftar');
      }

      return CrmService.sendNotifications({
        userIds,
        title: title.trim(),
        body: body.trim(),
        type: notifType,
        link: link.trim() || null,
      });
    },
    onSuccess: (result) => {
      setLastResult(result);
      toast({ title: `✅ Terkirim ke ${result.sent} user${result.failed > 0 ? `, ${result.failed} gagal` : ''}` });
      // reset form
      setTitle('');
      setBody('');
      setLink('');
      setSelectedIds([]);
      queryClient.invalidateQueries({ queryKey: ['crm-notif-customers'] });
    },
    onError: (err: any) => {
      toast({ title: `❌ ${err.message || 'Gagal mengirim notifikasi'}`, variant: 'destructive' });
    },
  });

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  }, []);

  const toggleSelectAll = useCallback(() => {
    const pageIds = customers.map(c => c.id);
    const allSelected = pageIds.every(id => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds(prev => prev.filter(id => !pageIds.includes(id)));
    } else {
      setSelectedIds(prev => [...new Set([...prev, ...pageIds])]);
    }
  }, [customers, selectedIds]);

  const pageAllSelected =
    customers.length > 0 && customers.every(c => selectedIds.includes(c.id));

  const recipientCount = (() => {
    if (mode === 'selected') return selectedIds.length;
    if (mode === 'segment') return `semua ${bulkSegment !== 'all' ? SEGMENT_CONFIG[bulkSegment as CrmSegment]?.label : 'segment'}`;
    return 'semua user';
  })();

  return (
    <div className="grid lg:grid-cols-5 gap-6">
      {/* LEFT: Recipient Picker */}
      <div className="lg:col-span-3 space-y-4">
        {/* Mode Selector */}
        <div className="flex gap-2 flex-wrap">
          {[
            { key: 'selected', icon: <User className="h-4 w-4" />, label: 'Pilih Manual' },
            { key: 'segment',  icon: <Tag className="h-4 w-4" />,  label: 'Per Segment' },
            { key: 'all',      icon: <Megaphone className="h-4 w-4" />, label: 'Semua User' },
          ].map(m => (
            <button
              key={m.key}
              onClick={() => { setMode(m.key as any); setSelectedIds([]); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border transition-all ${
                mode === m.key
                  ? 'bg-[#685AFF] text-white border-[#685AFF] shadow-sm'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-[#685AFF]/50'
              }`}
            >
              {m.icon}{m.label}
            </button>
          ))}
        </div>

        {/* Segment picker (mode=segment) */}
        {mode === 'segment' && (
          <Card>
            <CardContent className="p-4">
              <p className="text-sm font-medium mb-3">Pilih Segment Penerima</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  onClick={() => setBulkSegment('all')}
                  className={`flex items-center gap-2 p-3 rounded-xl border text-sm transition-all ${
                    bulkSegment === 'all'
                      ? 'bg-[#685AFF]/10 border-[#685AFF] text-[#685AFF] font-medium'
                      : 'border-slate-200 dark:border-slate-700 hover:border-[#685AFF]/40'
                  }`}
                >
                  <Users className="h-4 w-4" />Semua Segment
                </button>
                {Object.entries(SEGMENT_CONFIG).map(([key, cfg]) => (
                  <button
                    key={key}
                    onClick={() => setBulkSegment(key)}
                    className={`flex items-center gap-2 p-3 rounded-xl border text-sm transition-all ${
                      bulkSegment === key
                        ? 'bg-[#685AFF]/10 border-[#685AFF] text-[#685AFF] font-medium'
                        : 'border-slate-200 dark:border-slate-700 hover:border-[#685AFF]/40'
                    }`}
                  >
                    <span>{cfg.icon}</span>{cfg.label}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* All mode info */}
        {mode === 'all' && (
          <Card className="border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/10">
            <CardContent className="p-4 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-amber-800 dark:text-amber-300">Broadcast ke Semua User</p>
                <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                  Notifikasi akan dikirim ke seluruh user terdaftar. Pastikan konten sudah benar sebelum mengirim.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Customer list (mode=selected) */}
        {mode === 'selected' && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Pilih Penerima
                  {selectedIds.length > 0 && (
                    <Badge className="bg-[#685AFF]/10 text-[#685AFF] border-0 ml-1">
                      {selectedIds.length} dipilih
                    </Badge>
                  )}
                </CardTitle>
                {selectedIds.length > 0 && (
                  <button
                    onClick={() => setSelectedIds([])}
                    className="text-xs text-slate-500 hover:text-red-500 transition-colors"
                  >
                    Hapus semua pilihan
                  </button>
                )}
              </div>
              {/* Search & filter */}
              <div className="flex gap-2 mt-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={e => { setSearch(e.target.value); setPage(0); }}
                    placeholder="Cari nama atau email..."
                    className="pl-9 h-8 text-sm"
                  />
                </div>
                <Select value={segmentFilter} onValueChange={v => { setSegmentFilter(v); setPage(0); }}>
                  <SelectTrigger className="w-[130px] h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua</SelectItem>
                    {Object.entries(SEGMENT_CONFIG).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v.icon} {v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/50 border-y border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="px-3 py-2 w-10">
                        <button onClick={toggleSelectAll} className="text-slate-400 hover:text-[#685AFF]">
                          {pageAllSelected
                            ? <CheckSquare className="h-4 w-4 text-[#685AFF]" />
                            : <Square className="h-4 w-4" />}
                        </button>
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-slate-500">Customer</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-slate-500">Segment</th>
                      <th className="px-3 py-2 text-right text-xs font-medium text-slate-500">Orders</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {isLoading ? (
                      <tr><td colSpan={4} className="py-8 text-center text-muted-foreground text-sm">
                        <Loader2 className="h-4 w-4 animate-spin mx-auto mb-1" />Loading...
                      </td></tr>
                    ) : customers.length === 0 ? (
                      <tr><td colSpan={4} className="py-8 text-center text-muted-foreground text-sm">
                        Tidak ada customer
                      </td></tr>
                    ) : customers.map(c => (
                      <tr
                        key={c.id}
                        onClick={() => toggleSelect(c.id)}
                        className={`cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/30 ${
                          selectedIds.includes(c.id) ? 'bg-[#685AFF]/5' : ''
                        }`}
                      >
                        <td className="px-3 py-2.5">
                          {selectedIds.includes(c.id)
                            ? <CheckSquare className="h-4 w-4 text-[#685AFF]" />
                            : <Square className="h-4 w-4 text-slate-300" />}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-[#685AFF]/10 flex items-center justify-center text-xs font-medium flex-shrink-0">
                              {c.avatarUrl
                                ? <img src={c.avatarUrl} alt="" className="w-full h-full rounded-full object-cover" />
                                : c.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium truncate text-xs">{c.name}</p>
                              <p className="text-[11px] text-muted-foreground truncate">{c.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="text-xs">{SEGMENT_CONFIG[c.crmSegment]?.icon} {SEGMENT_CONFIG[c.crmSegment]?.label}</span>
                        </td>
                        <td className="px-3 py-2.5 text-right text-xs text-muted-foreground">{c.totalOrders}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-3 py-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-xs text-muted-foreground">{total} total</p>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0"
                      onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}>
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </Button>
                    <span className="text-xs px-1">{page + 1}/{totalPages}</span>
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0"
                      onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* RIGHT: Compose Form */}
      <div className="lg:col-span-2 space-y-4">
        <Card className="sticky top-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#685AFF]" />
              Tulis Notifikasi
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">

            {/* Recipient summary */}
            <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${
              mode === 'all'
                ? 'bg-amber-50 dark:bg-amber-900/10 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                : 'bg-[#685AFF]/5 text-[#685AFF] border border-[#685AFF]/20'
            }`}>
              {mode === 'all'
                ? <Megaphone className="h-4 w-4 flex-shrink-0" />
                : mode === 'segment'
                ? <Tag className="h-4 w-4 flex-shrink-0" />
                : <Users className="h-4 w-4 flex-shrink-0" />}
              <span className="font-medium">
                Ke: {typeof recipientCount === 'number'
                  ? `${recipientCount} user dipilih`
                  : recipientCount}
              </span>
            </div>

            {/* Notif type */}
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5 block">
                Tipe Notifikasi
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {NOTIF_TYPES.map(t => (
                  <button
                    key={t.value}
                    onClick={() => setNotifType(t.value)}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg border text-left text-sm transition-all ${
                      notifType === t.value
                        ? 'bg-[#685AFF]/10 border-[#685AFF] text-[#685AFF]'
                        : 'border-slate-200 dark:border-slate-700 hover:border-[#685AFF]/40'
                    }`}
                  >
                    <span className="font-medium">{t.label}</span>
                    <span className="text-xs text-muted-foreground ml-auto">{t.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Title */}
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5 block">
                Judul <span className="text-red-500">*</span>
              </label>
              <Input
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Contoh: Promo Spesial Hari Ini 🎁"
                maxLength={100}
                className="text-sm"
              />
              <p className="text-[11px] text-muted-foreground mt-1 text-right">{title.length}/100</p>
            </div>

            {/* Body */}
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5 block">
                Isi Pesan <span className="text-red-500">*</span>
              </label>
              <Textarea
                value={body}
                onChange={e => setBody(e.target.value)}
                placeholder="Tulis isi notifikasi di sini..."
                maxLength={300}
                rows={3}
                className="text-sm resize-none"
              />
              <p className="text-[11px] text-muted-foreground mt-1 text-right">{body.length}/300</p>
            </div>

            {/* Link (optional) */}
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1">
                <LinkIcon className="h-3 w-3" />
                Link (opsional)
              </label>
              <Input
                value={link}
                onChange={e => setLink(e.target.value)}
                placeholder="/dashboard atau /products/..."
                className="text-sm"
              />
            </div>

            {/* Preview */}
            {(title || body) && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 bg-slate-50 dark:bg-slate-800/50">
                <p className="text-[10px] text-muted-foreground mb-2 uppercase tracking-wider">Preview</p>
                <div className="flex gap-2">
                  <div className="w-8 h-8 rounded-full bg-[#685AFF]/10 flex items-center justify-center text-sm flex-shrink-0">
                    {notifType === 'promo' ? '🎁' : notifType === 'reminder' ? '⏰' : notifType === 'warning' ? '⚠️' : notifType === 'info' ? 'ℹ️' : '📢'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{title || '—'}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">{body || '—'}</p>
                    {link && <p className="text-[11px] text-[#685AFF] mt-1 truncate">{link}</p>}
                  </div>
                </div>
              </div>
            )}

            {/* Last result */}
            {lastResult && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-green-50 dark:bg-green-900/10 border border-green-200 dark:border-green-800 text-sm text-green-700 dark:text-green-300">
                <Send className="h-4 w-4 flex-shrink-0" />
                <span>Terakhir: <strong>{lastResult.sent}</strong> terkirim{lastResult.failed > 0 && `, ${lastResult.failed} gagal`}</span>
              </div>
            )}

            {/* Send button */}
            <Button
              className="w-full bg-[#685AFF] hover:bg-[#5849e0] text-white gap-2"
              onClick={() => sendMutation.mutate()}
              disabled={
                sendMutation.isPending ||
                !title.trim() ||
                !body.trim() ||
                (mode === 'selected' && selectedIds.length === 0)
              }
            >
              {sendMutation.isPending
                ? <><Loader2 className="h-4 w-4 animate-spin" />Mengirim...</>
                : <><Send className="h-4 w-4" />Kirim Notifikasi</>}
            </Button>

            {mode === 'selected' && selectedIds.length === 0 && (
              <p className="text-xs text-center text-muted-foreground">
                Pilih minimal 1 penerima dari daftar
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
