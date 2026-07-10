import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatCoin } from '@/hooks/useCoin';
import { Coins, Search, Gift, Loader2, ChevronLeft, ChevronRight, Users, TrendingUp, Clock } from 'lucide-react';
import { toast } from 'sonner';

interface UserCoinRow {
  user_id: string;
  balance: number;
  reserved: number;
  total_earned: number;
  total_spent: number;
  updated_at: string;
  profiles?: { name: string; email: string };
}

interface CoinTxRow {
  id: string;
  user_id: string;
  type: string;
  amount: number;
  balance_before: number;
  balance_after: number;
  description: string | null;
  reference_type: string | null;
  expired_at: string | null;
  created_at: string;
}

export default function AdminCoins() {
  const [users, setUsers] = useState<UserCoinRow[]>([]);
  const [transactions, setTransactions] = useState<CoinTxRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [txLoading, setTxLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [totalUsers, setTotalUsers] = useState(0);
  const [stats, setStats] = useState({ totalBalance: 0, totalEarned: 0, totalSpent: 0, usersWithCoins: 0 });
  
  // Bonus coin form
  const [bonusUserId, setBonusUserId] = useState('');
  const [bonusAmount, setBonusAmount] = useState('');
  const [bonusDescription, setBonusDescription] = useState('');
  const [bonusLoading, setBonusLoading] = useState(false);

  const PAGE_SIZE = 20;

  useEffect(() => {
    fetchUsers();
    fetchStats();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, search]);

  const fetchStats = async () => {
    const { data } = await supabase
      .from('user_coins')
      .select('balance, total_earned, total_spent');
    
    if (data) {
      setStats({
        totalBalance: data.reduce((s, r) => s + r.balance, 0),
        totalEarned: data.reduce((s, r) => s + r.total_earned, 0),
        totalSpent: data.reduce((s, r) => s + r.total_spent, 0),
        usersWithCoins: data.filter(r => r.balance > 0).length,
      });
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const query = supabase
        .from('user_coins')
        .select('*, profiles(name, email)', { count: 'exact' })
        .order('balance', { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

      const { data, count, error } = await query;

      if (error) {
        console.error('fetchUsers error:', error);
        return;
      }

      let filtered = data || [];
      if (search.trim()) {
        const s = search.toLowerCase();
        filtered = filtered.filter(u => 
          (u.profiles as any)?.name?.toLowerCase().includes(s) || 
          (u.profiles as any)?.email?.toLowerCase().includes(s)
        );
      }

      setUsers(filtered as UserCoinRow[]);
      setTotalUsers(count || 0);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserTransactions = async (userId: string) => {
    setSelectedUser(userId);
    setTxLoading(true);
    try {
      const { data } = await supabase
        .from('coin_transactions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);
      
      setTransactions(data || []);
    } finally {
      setTxLoading(false);
    }
  };

  const handleGrantBonus = async () => {
    if (!bonusUserId || !bonusAmount || Number(bonusAmount) <= 0) {
      toast.error('Masukkan user ID dan jumlah coin yang valid');
      return;
    }

    setBonusLoading(true);
    try {
      const { data, error } = await supabase.rpc('earn_coins', {
        p_user_id: bonusUserId,
        p_amount: Number(bonusAmount),
        p_order_id: null,
        p_description: bonusDescription || 'Admin bonus coin',
      });

      if (error) {
        toast.error('Gagal: ' + error.message);
        return;
      }

      if (data?.success) {
        toast.success(`Berhasil memberikan ${bonusAmount} coin!`);
        setBonusAmount('');
        setBonusDescription('');
        fetchUsers();
        fetchStats();
      } else {
        toast.error(data?.error || 'Gagal memberikan bonus');
      }
    } finally {
      setBonusLoading(false);
    }
  };

  const totalPages = Math.ceil(totalUsers / PAGE_SIZE);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">ZUX Coin Management</h1>
          <p className="text-sm text-muted-foreground">Kelola coin reward dan cashback pengguna</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
              <Coins className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-xl font-bold text-foreground">{formatCoin(stats.totalBalance)}</p>
              <p className="text-xs text-muted-foreground">Total Balance</p>
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-xl font-bold text-foreground">{formatCoin(stats.totalEarned)}</p>
              <p className="text-xs text-muted-foreground">Total Earned</p>
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
              <Clock className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="text-xl font-bold text-foreground">{formatCoin(stats.totalSpent)}</p>
              <p className="text-xs text-muted-foreground">Total Spent</p>
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-xl font-bold text-foreground">{stats.usersWithCoins}</p>
              <p className="text-xs text-muted-foreground">Users with Coins</p>
            </div>
          </div>
        </div>
      </div>

      {/* Grant Bonus Section */}
      <div className="bg-card rounded-xl border border-border p-5">
        <h2 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
          <Gift className="w-4 h-4 text-violet-600" />
          Berikan Bonus Coin
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            value={bonusUserId}
            onChange={(e) => setBonusUserId(e.target.value)}
            placeholder="User ID (UUID)"
            className="px-3 py-2 rounded-lg border border-border bg-background text-sm"
          />
          <input
            type="number"
            value={bonusAmount}
            onChange={(e) => setBonusAmount(e.target.value)}
            placeholder="Jumlah coin"
            min={1}
            className="px-3 py-2 rounded-lg border border-border bg-background text-sm"
          />
          <input
            type="text"
            value={bonusDescription}
            onChange={(e) => setBonusDescription(e.target.value)}
            placeholder="Deskripsi (opsional)"
            className="px-3 py-2 rounded-lg border border-border bg-background text-sm"
          />
          <button
            onClick={handleGrantBonus}
            disabled={bonusLoading}
            className="px-4 py-2 rounded-lg bg-violet-600 text-white text-sm font-semibold hover:bg-violet-700 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {bonusLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Gift className="w-4 h-4" />}
            Kirim Bonus
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari user..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-border bg-background text-sm"
          />
        </div>
      </div>

      {/* User Coin Table */}
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">User</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Balance</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Reserved</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Earned</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Spent</th>
                <th className="text-center px-4 py-3 font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin mx-auto text-muted-foreground" /></td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-8 text-muted-foreground">Belum ada data coin</td></tr>
              ) : (
                users.map(user => (
                  <tr key={user.user_id} className="border-b border-border/50 hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{(user.profiles as any)?.name || 'Unknown'}</p>
                      <p className="text-xs text-muted-foreground">{(user.profiles as any)?.email || user.user_id.slice(0, 8)}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-amber-600">{formatCoin(user.balance)}</td>
                    <td className="px-4 py-3 text-right text-blue-600">{formatCoin(user.reserved)}</td>
                    <td className="px-4 py-3 text-right text-green-600">{formatCoin(user.total_earned)}</td>
                    <td className="px-4 py-3 text-right text-red-600">{formatCoin(user.total_spent)}</td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => {
                          fetchUserTransactions(user.user_id);
                          setBonusUserId(user.user_id);
                        }}
                        className="text-xs px-3 py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 font-medium"
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 p-4 border-t border-border">
            <button onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0} className="p-2 rounded-lg border border-border hover:bg-muted disabled:opacity-30">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm text-muted-foreground">{page + 1} / {totalPages}</span>
            <button onClick={() => setPage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1} className="p-2 rounded-lg border border-border hover:bg-muted disabled:opacity-30">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* User Transaction Detail Modal */}
      {selectedUser && (
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h3 className="font-semibold text-foreground">Riwayat Transaksi Coin</h3>
            <button onClick={() => setSelectedUser(null)} className="text-xs px-3 py-1.5 rounded-lg border border-border hover:bg-muted">
              Tutup
            </button>
          </div>
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            {txLoading ? (
              <div className="p-8 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></div>
            ) : (
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-muted/80">
                  <tr className="border-b border-border">
                    <th className="text-left px-3 py-2 font-medium">Type</th>
                    <th className="text-right px-3 py-2 font-medium">Amount</th>
                    <th className="text-right px-3 py-2 font-medium">Before</th>
                    <th className="text-right px-3 py-2 font-medium">After</th>
                    <th className="text-left px-3 py-2 font-medium">Description</th>
                    <th className="text-left px-3 py-2 font-medium">Expiry</th>
                    <th className="text-left px-3 py-2 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map(tx => (
                    <tr key={tx.id} className="border-b border-border/30 hover:bg-muted/20">
                      <td className="px-3 py-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          tx.type === 'earn' ? 'bg-green-100 text-green-700' :
                          tx.type === 'spend' ? 'bg-red-100 text-red-700' :
                          tx.type === 'reserve' ? 'bg-blue-100 text-blue-700' :
                          tx.type === 'release' ? 'bg-amber-100 text-amber-700' :
                          tx.type === 'expire' ? 'bg-gray-100 text-gray-700' :
                          'bg-violet-100 text-violet-700'
                        }`}>
                          {tx.type}
                        </span>
                      </td>
                      <td className={`px-3 py-2 text-right font-mono font-bold ${['earn','bonus','release','refund'].includes(tx.type) ? 'text-green-600' : 'text-red-600'}`}>
                        {['earn','bonus','release','refund'].includes(tx.type) ? '+' : '-'}{formatCoin(tx.amount)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-muted-foreground">{formatCoin(tx.balance_before)}</td>
                      <td className="px-3 py-2 text-right font-mono text-muted-foreground">{formatCoin(tx.balance_after)}</td>
                      <td className="px-3 py-2 text-muted-foreground truncate max-w-[200px]">{tx.description || '-'}</td>
                      <td className="px-3 py-2 text-muted-foreground">{tx.expired_at ? new Date(tx.expired_at).toLocaleDateString('id-ID') : '-'}</td>
                      <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">
                        {new Date(tx.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
