import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatPrice } from '@/data/products';
import {
  Award,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  Search,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Filter,
  DollarSign,
  Ban,
  TrendingUp,
  Tag,
} from 'lucide-react';
import { toast } from 'sonner';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Commission {
  id: string;
  order_id: string;
  voucher_code: string;
  affiliate_user_id: string;
  order_amount: number;
  commission_rate: number;
  amount: number;
  status: 'pending' | 'approved' | 'paid' | 'cancelled';
  created_at: string;
  // enriched
  affiliate_name?: string;
  affiliate_email?: string;
  invoice_code?: string;
}

interface Affiliator {
  voucher_id: string;
  voucher_code: string;
  commission_percent: number;
  used_count: number;
  is_active: boolean;
  joined_at: string;
  user_id: string;
  user_name: string;
  user_email: string;
  total_commissions: number;
  pending_amount: number;
  approved_amount: number;
  paid_amount: number;
  total_orders: number;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AdminAffiliate() {
  const [activeTab, setActiveTab] = useState<'commissions' | 'affiliators'>('commissions');
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [affiliators, setAffiliators] = useState<Affiliator[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [stats, setStats] = useState({
    total_affiliators: 0,
    total_pending: 0,
    total_approved: 0,
    total_paid: 0,
    total_amount_pending: 0,
  });

  const PAGE_SIZE = 20;

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, statusFilter, page, search]);

  // ── Fetch ──────────────────────────────────────────────────────────────────

  const fetchData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        activeTab === 'commissions' ? fetchCommissions() : fetchAffiliators(),
        fetchStats(),
      ]);
    } finally {
      setLoading(false);
    }
  };

  const fetchCommissions = async () => {
    let query = supabase
      .from('commissions')
      .select('*', { count: 'exact' });

    if (statusFilter !== 'all') query = query.eq('status', statusFilter);

    const { data, count, error } = await query
      .order('created_at', { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    if (error) {
      toast.error('Gagal memuat komisi: ' + error.message);
      setCommissions([]);
      setTotalCount(0);
      return;
    }

    let rows: Commission[] = data || [];

    // Enrich with profile + order data
    if (rows.length > 0) {
      const userIds  = [...new Set(rows.map(r => r.affiliate_user_id).filter(Boolean))];
      const orderIds = [...new Set(rows.map(r => r.order_id).filter(Boolean))];

      const [profilesRes, ordersRes] = await Promise.all([
        userIds.length  ? supabase.from('profiles').select('id,name,email').in('id', userIds)  : { data: [] },
        orderIds.length ? supabase.from('orders').select('id,invoice_code').in('id', orderIds) : { data: [] },
      ]);

      const profileMap = new Map((profilesRes.data || []).map((p: any) => [p.id, p]));
      const orderMap   = new Map((ordersRes.data   || []).map((o: any) => [o.id, o]));

      rows = rows.map(r => ({
        ...r,
        affiliate_name:  profileMap.get(r.affiliate_user_id)?.name  || 'Unknown',
        affiliate_email: profileMap.get(r.affiliate_user_id)?.email || '',
        invoice_code:    orderMap.get(r.order_id)?.invoice_code     || r.order_id?.slice(0, 8),
      }));
    }

    // Client-side search filter
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter(r =>
        r.affiliate_name?.toLowerCase().includes(q) ||
        r.affiliate_email?.toLowerCase().includes(q) ||
        r.voucher_code?.toLowerCase().includes(q) ||
        r.invoice_code?.toLowerCase().includes(q)
      );
    }

    setCommissions(rows);
    setTotalCount(count || 0);
  };

  const fetchAffiliators = async () => {
    // Try affiliate_overview view first, fall back to manual query
    const { data: viewData, error: viewError } = await supabase
      .from('affiliate_overview' as any)
      .select('*')
      .order('joined_at', { ascending: false });

    if (!viewError && viewData) {
      let rows = viewData as Affiliator[];
      if (search.trim()) {
        const q = search.toLowerCase();
        rows = rows.filter(r =>
          r.user_name?.toLowerCase().includes(q) ||
          r.user_email?.toLowerCase().includes(q) ||
          r.voucher_code?.toLowerCase().includes(q)
        );
      }
      setAffiliators(rows);
      setTotalCount(rows.length);
      return;
    }

    // Fallback: manual join
    const { data: vouchers, error } = await supabase
      .from('vouchers')
      .select('id,code,commission_percent,used_count,is_active,created_at,affiliate_user_id')
      .not('affiliate_user_id', 'is', null)
      .order('created_at', { ascending: false });

    if (error) {
      toast.error('Gagal memuat affiliator: ' + error.message);
      setAffiliators([]);
      setTotalCount(0);
      return;
    }

    const voucherList = vouchers || [];
    const userIds = [...new Set(voucherList.map(v => v.affiliate_user_id).filter(Boolean))];
    const codes   = voucherList.map(v => v.code);

    const [profilesRes, commissionsRes] = await Promise.all([
      userIds.length ? supabase.from('profiles').select('id,name,email').in('id', userIds) : { data: [] },
      codes.length   ? supabase.from('commissions').select('affiliate_user_id,amount,status').in('voucher_code', codes) : { data: [] },
    ]);

    const profileMap    = new Map((profilesRes.data    || []).map((p: any) => [p.id, p]));
    const commissionMap = new Map<string, any[]>();
    for (const c of (commissionsRes.data || []) as any[]) {
      if (!commissionMap.has(c.affiliate_user_id)) commissionMap.set(c.affiliate_user_id, []);
      commissionMap.get(c.affiliate_user_id)!.push(c);
    }

    let rows: Affiliator[] = voucherList.map(v => {
      const profile = profileMap.get(v.affiliate_user_id) || {};
      const comms   = commissionMap.get(v.affiliate_user_id) || [];
      return {
        voucher_id:         v.id,
        voucher_code:       v.code,
        commission_percent: v.commission_percent || 5,
        used_count:         v.used_count || 0,
        is_active:          v.is_active,
        joined_at:          v.created_at,
        user_id:            v.affiliate_user_id,
        user_name:          (profile as any).name  || 'Unknown',
        user_email:         (profile as any).email || '',
        total_commissions:  comms.reduce((s: number, c: any) => s + Number(c.amount), 0),
        pending_amount:     comms.filter((c: any) => c.status === 'pending').reduce((s: number, c: any) => s + Number(c.amount), 0),
        approved_amount:    comms.filter((c: any) => c.status === 'approved').reduce((s: number, c: any) => s + Number(c.amount), 0),
        paid_amount:        comms.filter((c: any) => c.status === 'paid').reduce((s: number, c: any) => s + Number(c.amount), 0),
        total_orders:       comms.length,
      };
    });

    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter(r =>
        r.user_name?.toLowerCase().includes(q) ||
        r.user_email?.toLowerCase().includes(q) ||
        r.voucher_code?.toLowerCase().includes(q)
      );
    }

    setAffiliators(rows);
    setTotalCount(rows.length);
  };

  const fetchStats = async () => {
    const [{ data: comms }, { data: vouchers }] = await Promise.all([
      supabase.from('commissions').select('status,amount'),
      supabase.from('vouchers').select('id').not('affiliate_user_id', 'is', null),
    ]);

    if (comms) {
      setStats({
        total_affiliators: vouchers?.length || 0,
        total_pending:     comms.filter(c => c.status === 'pending').length,
        total_approved:    comms.filter(c => c.status === 'approved').length,
        total_paid:        comms.filter(c => c.status === 'paid').length,
        total_amount_pending: comms
          .filter(c => c.status === 'pending')
          .reduce((s, c) => s + Number(c.amount), 0),
      });
    }
  };

  // ── Actions ────────────────────────────────────────────────────────────────

  const handleApprove = async (id: string) => {
    const { error } = await supabase
      .from('commissions')
      .update({ status: 'approved', updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) { toast.error('Gagal approve: ' + error.message); return; }
    toast.success('Komisi diapprove');
    fetchData();
  };

  const handleReject = async (id: string) => {
    const { error } = await supabase
      .from('commissions')
      .update({ status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) { toast.error('Gagal reject: ' + error.message); return; }
    toast.success('Komisi ditolak');
    fetchData();
  };

  const handleMarkPaid = async (id: string) => {
    const { error } = await supabase
      .from('commissions')
      .update({ status: 'paid', updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) { toast.error('Gagal mark paid: ' + error.message); return; }
    toast.success('Komisi ditandai paid');
    fetchData();
  };

  // ── Badges ─────────────────────────────────────────────────────────────────

  const statusBadge = (status: string) => {
    const map: Record<string, { cls: string; icon: React.ReactNode; label: string }> = {
      pending:   { cls: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400', icon: <Clock className="w-3 h-3" />,        label: 'Pending' },
      approved:  { cls: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',         icon: <CheckCircle className="w-3 h-3" />,   label: 'Approved' },
      paid:      { cls: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',     icon: <DollarSign className="w-3 h-3" />,    label: 'Paid' },
      cancelled: { cls: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',             icon: <Ban className="w-3 h-3" />,           label: 'Cancelled' },
    };
    const s = map[status] || { cls: 'bg-gray-100 text-gray-700', icon: null, label: status };
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${s.cls}`}>
        {s.icon}{s.label}
      </span>
    );
  };

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Affiliate Management</h1>
        <p className="text-sm text-muted-foreground">Kelola komisi dan data affiliator</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl border border-purple-200 dark:border-purple-800 p-4">
          <div className="flex items-center gap-3">
            <Users className="w-6 h-6 text-purple-600" />
            <div>
              <p className="text-xl font-bold text-purple-800 dark:text-purple-400">{stats.total_affiliators}</p>
              <p className="text-xs text-purple-600">Total Affiliator</p>
            </div>
          </div>
        </div>
        <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-xl border border-yellow-200 dark:border-yellow-800 p-4">
          <div className="flex items-center gap-3">
            <Clock className="w-6 h-6 text-yellow-600" />
            <div>
              <p className="text-xl font-bold text-yellow-800 dark:text-yellow-400">{stats.total_pending}</p>
              <p className="text-xs text-yellow-600">Pending</p>
            </div>
          </div>
          <p className="text-sm font-medium text-yellow-700 dark:text-yellow-400 mt-1">
            {formatPrice(stats.total_amount_pending)}
          </p>
        </div>
        <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-800 p-4">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-6 h-6 text-blue-600" />
            <div>
              <p className="text-xl font-bold text-blue-800 dark:text-blue-400">{stats.total_approved}</p>
              <p className="text-xs text-blue-600">Approved</p>
            </div>
          </div>
        </div>
        <div className="bg-green-50 dark:bg-green-900/20 rounded-xl border border-green-200 dark:border-green-800 p-4">
          <div className="flex items-center gap-3">
            <DollarSign className="w-6 h-6 text-green-600" />
            <div>
              <p className="text-xl font-bold text-green-800 dark:text-green-400">{stats.total_paid}</p>
              <p className="text-xs text-green-600">Paid</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-4 border-b border-border">
        {(['commissions', 'affiliators'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => { setActiveTab(tab); setPage(0); setSearch(''); }}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors capitalize ${
              activeTab === tab
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab === 'commissions' ? <><Award className="w-4 h-4 inline mr-1" />Komisi</> : <><Users className="w-4 h-4 inline mr-1" />Affiliator</>}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Cari nama, email, kode voucher..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-border bg-background text-sm"
          />
        </div>
        {activeTab === 'commissions' && (
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <select
              value={statusFilter}
              onChange={e => { setStatusFilter(e.target.value); setPage(0); }}
              className="px-3 py-2.5 rounded-lg border border-border bg-background text-sm"
            >
              <option value="all">Semua Status</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="paid">Paid</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          {activeTab === 'commissions' ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Affiliator</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Kode Voucher</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Invoice</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">Order</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">Komisi</th>
                  <th className="text-center px-4 py-3 font-medium text-muted-foreground">Rate</th>
                  <th className="text-center px-4 py-3 font-medium text-muted-foreground">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Tanggal</th>
                  <th className="text-center px-4 py-3 font-medium text-muted-foreground">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={9} className="text-center py-10"><Loader2 className="w-6 h-6 animate-spin mx-auto text-muted-foreground" /></td></tr>
                ) : commissions.length === 0 ? (
                  <tr><td colSpan={9} className="text-center py-10 text-muted-foreground">Belum ada data komisi</td></tr>
                ) : commissions.map(c => (
                  <tr key={c.id} className="border-b border-border/50 hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{c.affiliate_name}</p>
                      <p className="text-xs text-muted-foreground">{c.affiliate_email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs bg-muted px-2 py-1 rounded">{c.voucher_code}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-primary">{c.invoice_code}</td>
                    <td className="px-4 py-3 text-right text-muted-foreground">{formatPrice(c.order_amount)}</td>
                    <td className="px-4 py-3 text-right font-bold text-green-600">+{formatPrice(c.amount)}</td>
                    <td className="px-4 py-3 text-center text-muted-foreground">{c.commission_rate}%</td>
                    <td className="px-4 py-3 text-center">{statusBadge(c.status)}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      {new Date(c.created_at).toLocaleDateString('id-ID')}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1">
                        {c.status === 'pending' && (
                          <>
                            <button onClick={() => handleApprove(c.id)} className="p-1.5 rounded-lg bg-green-100 text-green-700 hover:bg-green-200" title="Approve">
                              <CheckCircle className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleReject(c.id)} className="p-1.5 rounded-lg bg-red-100 text-red-700 hover:bg-red-200" title="Reject">
                              <XCircle className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {c.status === 'approved' && (
                          <button onClick={() => handleMarkPaid(c.id)} className="p-1.5 rounded-lg bg-blue-100 text-blue-700 hover:bg-blue-200" title="Mark Paid">
                            <DollarSign className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">User</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Kode Voucher</th>
                  <th className="text-center px-4 py-3 font-medium text-muted-foreground">Dipakai</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">Total Komisi</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">Pending</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">Approved</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">Paid</th>
                  <th className="text-center px-4 py-3 font-medium text-muted-foreground">Orders</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Bergabung</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={9} className="text-center py-10"><Loader2 className="w-6 h-6 animate-spin mx-auto text-muted-foreground" /></td></tr>
                ) : affiliators.length === 0 ? (
                  <tr><td colSpan={9} className="text-center py-10 text-muted-foreground">Belum ada affiliator terdaftar</td></tr>
                ) : affiliators.map(a => (
                  <tr key={a.voucher_id} className="border-b border-border/50 hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{a.user_name}</p>
                      <p className="text-xs text-muted-foreground">{a.user_email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-sm bg-primary/10 text-primary px-2 py-1 rounded font-bold">{a.voucher_code}</span>
                      <span className="ml-2 text-xs text-muted-foreground">{a.commission_percent}%</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex items-center gap-1 text-sm font-medium">
                        <Tag className="w-3 h-3 text-muted-foreground" />
                        {a.used_count}x
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-foreground">{formatPrice(a.total_commissions)}</td>
                    <td className="px-4 py-3 text-right text-yellow-600">{formatPrice(a.pending_amount)}</td>
                    <td className="px-4 py-3 text-right text-blue-600">{formatPrice(a.approved_amount)}</td>
                    <td className="px-4 py-3 text-right text-green-600">{formatPrice(a.paid_amount)}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex items-center gap-1 text-sm">
                        <TrendingUp className="w-3 h-3 text-muted-foreground" />
                        {a.total_orders}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(a.joined_at).toLocaleDateString('id-ID')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination (commissions only) */}
        {activeTab === 'commissions' && totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 p-4 border-t border-border">
            <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0} className="p-2 rounded-lg border border-border hover:bg-muted disabled:opacity-30">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm text-muted-foreground">{page + 1} / {totalPages}</span>
            <button onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1} className="p-2 rounded-lg border border-border hover:bg-muted disabled:opacity-30">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
