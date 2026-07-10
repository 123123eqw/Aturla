import { useEffect, useState, Fragment } from 'react';
import { supabase } from '@/lib/supabase';
import { getSessionWithLock } from '@/lib/supabase-lock';
import {
  Search,
  Loader2,
  Users,
  Shield,
  User,
  Mail,
  Calendar,
  Wallet,
  Coins,
  TrendingUp,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatPrice } from '@/shared/utils';

interface Profile {
  id: string;
  email: string;
  name: string | null;
  role: string;
  avatar_url: string | null;
  phone: string | null;
  created_at: string;
  // Extended fields (fetched separately)
  wallet_balance?: number;
  coin_balance?: number;
  affiliate_earnings?: number;
}

export default function AdminUsers() {
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('newest');
  const [updating, setUpdating] = useState<string | null>(null);
  const [expandedUser, setExpandedUser] = useState<string | null>(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);

      // Use Edge Function to get all real registered users (bypasses RLS)
      const { data: session } = await getSessionWithLock();
      const token = session?.session?.access_token;

      if (!token) {
        toast.error('Authentication required');
        return;
      }

      // Call Edge Function to get all users from auth.users
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/get-all-users`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to fetch users');
      }

      const { users: authUsers } = await response.json();
      console.log('[Users] Loaded', authUsers.length, 'real registered users from auth');

      // Fetch affiliate earnings (admin has access via RLS)
      const affiliateMap = new Map<string, number>();
      try {
        const { data } = await supabase.from('affiliate_earnings').select('referrer_id, amount, status');
        for (const earning of data || []) {
          if (earning.referrer_id && ['approved', 'paid', 'pending'].includes(earning.status)) {
            affiliateMap.set(earning.referrer_id, (affiliateMap.get(earning.referrer_id) || 0) + earning.amount);
          }
        }
      } catch (e) {
        console.warn('[Users] Affiliate earnings fetch failed');
      }

      // Use wallet/coin data from Edge Function response (bypasses RLS)
      const enrichedUsers: Profile[] = authUsers.map((u: any) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        avatar_url: u.avatar_url,
        phone: u.phone,
        created_at: u.created_at,
        wallet_balance: u.wallet_balance || 0,
        coin_balance: u.coin_balance || 0,
        affiliate_earnings: affiliateMap.get(u.id) || 0,
      }));

      setUsers(enrichedUsers);
    } catch (error: any) {
      console.error('Error fetching users:', error);
      toast.error(error.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const updateUserRole = async (userId: string, newRole: string) => {
    setUpdating(userId);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ role: newRole })
        .eq('id', userId);

      if (error) throw error;
      toast.success(`User role updated to ${newRole}`);
      fetchUsers();
    } catch (error: any) {
      console.error('Error updating user:', error);
      toast.error(error.message || 'Failed to update user');
    } finally {
      setUpdating(null);
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400">
            <Shield className="w-3 h-3" />
            Admin
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300">
            <User className="w-3 h-3" />
            User
          </span>
        );
    }
  };

  const filteredUsers = users
    .filter((user) => {
      const matchesSearch =
        (user.name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
        user.email.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesRole = roleFilter === 'all' || user.role === roleFilter;

      return matchesSearch && matchesRole;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'wallet_high': return (b.wallet_balance || 0) - (a.wallet_balance || 0);
        case 'coin_high': return (b.coin_balance || 0) - (a.coin_balance || 0);
        case 'affiliate_high': return (b.affiliate_earnings || 0) - (a.affiliate_earnings || 0);
        default: return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
    });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-1 gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
          >
            <option value="all">All Roles</option>
            <option value="admin">Admin</option>
            <option value="user">User</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
          >
            <option value="newest">Newest</option>
            <option value="wallet_high">Top Spender</option>
            <option value="coin_high">Top Coin</option>
            <option value="affiliate_high">Top Affiliate</option>
          </select>
        </div>

        <div className="text-sm text-slate-500">
          {filteredUsers.length} users
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                  User
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Email
                </th>
                <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                  <span className="flex items-center gap-1 justify-end"><Wallet className="w-3 h-3" /> ZUXPay</span>
                </th>
                <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                  <span className="flex items-center gap-1 justify-end"><Coins className="w-3 h-3" /> Coin</span>
                </th>
                <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                  <span className="flex items-center gap-1 justify-end"><TrendingUp className="w-3 h-3" /> Affiliate</span>
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Role
                </th>
                <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center">
                    <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500">No users found</p>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <Fragment key={user.id}>
                    <tr
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                      onClick={() => setExpandedUser(expandedUser === user.id ? null : user.id)}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center text-white font-semibold">
                            {user.avatar_url ? (
                              <img
                                src={user.avatar_url}
                                alt={user.name || 'User'}
                                className="w-10 h-10 rounded-full object-cover"
                              />
                            ) : (
                              user.name?.charAt(0) || user.email.charAt(0).toUpperCase()
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-slate-900 dark:text-white">
                              {user.name || 'No name'}
                            </p>
                            <p className="text-xs text-slate-500">ID: {user.id.slice(0, 8)}...</p>
                          </div>
                          {expandedUser === user.id ? (
                            <ChevronUp className="w-4 h-4 text-slate-400" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-slate-400" />
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                          <Mail className="w-4 h-4" />
                          {user.email}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-sm font-semibold text-violet-600 dark:text-violet-400">
                          {formatPrice(user.wallet_balance || 0)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-sm font-semibold text-amber-600 dark:text-amber-400">
                          {(user.coin_balance || 0).toLocaleString('id-ID')}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-sm font-semibold text-green-600 dark:text-green-400">
                          {formatPrice(user.affiliate_earnings || 0)}
                        </span>
                      </td>
                      <td className="px-6 py-4">{getRoleBadge(user.role)}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                          {user.role === 'user' ? (
                            <button
                              onClick={() => updateUserRole(user.id, 'admin')}
                              disabled={updating === user.id}
                              className="px-3 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-medium hover:bg-purple-700 disabled:opacity-50 flex items-center gap-1"
                            >
                              {updating === user.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <>
                                  <Shield className="w-3 h-3" />
                                  Make Admin
                                </>
                              )}
                            </button>
                          ) : (
                            <button
                              onClick={() => updateUserRole(user.id, 'user')}
                              disabled={updating === user.id}
                              className="px-3 py-1.5 rounded-lg bg-slate-600 text-white text-xs font-medium hover:bg-slate-700 disabled:opacity-50 flex items-center gap-1"
                            >
                              {updating === user.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <>
                                  <User className="w-3 h-3" />
                                  Remove Admin
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {/* Expanded User Detail */}
                    {expandedUser === user.id && (
                      <tr>
                        <td colSpan={7} className="px-6 py-4 bg-slate-50 dark:bg-slate-800/30">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
                              <p className="text-xs text-slate-500 mb-1">Email</p>
                              <p className="text-sm font-medium text-slate-900 dark:text-white break-all">{user.email}</p>
                            </div>
                            <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-violet-200 dark:border-violet-800">
                              <p className="text-xs text-slate-500 mb-1 flex items-center gap-1"><Wallet className="w-3 h-3" /> ZUXPay Balance</p>
                              <p className="text-sm font-bold text-violet-600">{formatPrice(user.wallet_balance || 0)}</p>
                            </div>
                            <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-amber-200 dark:border-amber-800">
                              <p className="text-xs text-slate-500 mb-1 flex items-center gap-1"><Coins className="w-3 h-3" /> ZUX Coin</p>
                              <p className="text-sm font-bold text-amber-600">{(user.coin_balance || 0).toLocaleString('id-ID')} Coin</p>
                            </div>
                            <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-green-200 dark:border-green-800">
                              <p className="text-xs text-slate-500 mb-1 flex items-center gap-1"><TrendingUp className="w-3 h-3" /> Affiliate Earnings</p>
                              <p className="text-sm font-bold text-green-600">{formatPrice(user.affiliate_earnings || 0)}</p>
                            </div>
                            <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
                              <p className="text-xs text-slate-500 mb-1 flex items-center gap-1"><Calendar className="w-3 h-3" /> Joined</p>
                              <p className="text-sm font-medium text-slate-900 dark:text-white">
                                {new Date(user.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                              </p>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
