import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth';
import {
  Key,
  Loader2,
  Copy,
  Check,
  Eye,
  EyeOff,
  Package,
  ShoppingBag,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

interface AccountItem {
  orderId: string;
  invoiceCode: string;
  productName: string;
  variantName: string;
  accountEmail: string;
  accountPassword: string;
  accountNotes: string;
  purchasedAt: string;
}

// Pure async fetch function — usable by React Query
async function fetchUserAccounts(userId: string, userEmail: string | undefined): Promise<AccountItem[]> {
  let query = supabase
    .from('orders')
    .select('id, invoice_code, items, created_at')
    .in('status', ['paid', 'completed'])
    .order('created_at', { ascending: false });

  if (userEmail && userId) {
    query = query.or(`customer_email.eq.${userEmail},user_id.eq.${userId}`);
  } else if (userEmail) {
    query = query.eq('customer_email', userEmail);
  } else if (userId) {
    query = query.eq('user_id', userId);
  }

  const { data: orders, error } = await query;
  if (error) throw error;

  const accountList: AccountItem[] = [];

  orders?.forEach((order) => {
    const items = order.items as any[];

    items?.forEach((item) => {
      // Check new accounts array first (multi-quantity support)
      const accounts = item.accounts as Array<{ email?: string; password?: string; notes?: string }> | undefined;
      if (accounts && accounts.length > 0) {
        accounts.forEach((acc, accIdx) => {
          if (acc.email || acc.password) {
            accountList.push({
              orderId: order.id,
              invoiceCode: order.invoice_code,
              productName: item.product_name || 'Product',
              variantName:
                (item.variant_name || item.duration || '') +
                (accounts.length > 1 ? ` (Akun ${accIdx + 1})` : ''),
              accountEmail: acc.email || '',
              accountPassword: acc.password || '',
              accountNotes: acc.notes || '',
              purchasedAt: order.created_at,
            });
          }
        });
      } else if (item.account_email || item.account_password) {
        // Legacy: single account per item
        accountList.push({
          orderId: order.id,
          invoiceCode: order.invoice_code,
          productName: item.product_name || 'Product',
          variantName: item.variant_name || item.duration || '',
          accountEmail: item.account_email || '',
          accountPassword: item.account_password || '',
          accountNotes: item.account_notes || '',
          purchasedAt: order.created_at,
        });
      }
    });
  });

  return accountList;
}

export default function DashboardAccounts() {
  const { user } = useAuth();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState<Record<string, boolean>>({});

  const {
    data: accounts = [],
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['dashboard-accounts', user?.id],
    queryFn: () => fetchUserAccounts(user!.id, user?.email ?? undefined),
    enabled: !!user?.id,
    staleTime: 5 * 60_000,        // 5 menit — akun tidak sering berubah
    refetchOnWindowFocus: false,   // tidak refetch saat pindah tab
  });

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success('Berhasil disalin!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const togglePasswordVisibility = (id: string) => {
    setShowPassword((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 dark:bg-primary/20 flex items-center justify-center flex-shrink-0">
            <Key className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">My Accounts</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Akun premium yang telah Anda beli
            </p>
          </div>
        </div>
        {/* Manual refresh button — no more background polling */}
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-600 dark:text-slate-300 hover:border-primary hover:text-primary transition-all disabled:opacity-50"
          title="Refresh akun"
        >
          <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>

      {/* Info Banner */}
      <div className="flex items-start gap-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl px-4 py-3">
        <span className="text-blue-500 text-base mt-0.5">💡</span>
        <p className="text-sm text-blue-800 dark:text-blue-300">
          Simpan informasi akun di tempat yang aman. Hubungi admin jika ada masalah dengan akun Anda.
        </p>
      </div>

      {/* Accounts List */}
      {accounts.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <Package className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
            Belum Ada Akun
          </h3>
          <p className="text-slate-500 mb-4">
            Anda belum memiliki akun yang dibeli. Akun akan muncul setelah pembayaran dikonfirmasi.
          </p>
          <Link
            to="/products"
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            Beli Produk
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {accounts.map((account, index) => (
            <div
              key={`${account.orderId}-${index}`}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-md transition-shadow"
            >
              {/* Card Header */}
              <div className="flex items-center gap-3 px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700">
                <div className="w-9 h-9 rounded-xl bg-primary/10 dark:bg-primary/20 flex items-center justify-center flex-shrink-0">
                  <Key className="w-4 h-4 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-sm text-slate-900 dark:text-white leading-tight truncate">
                    {account.productName}
                  </h3>
                  {account.variantName && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {account.variantName}
                    </p>
                  )}
                </div>
              </div>

              {/* Credentials */}
              <div className="px-4 py-3 space-y-2.5">
                {/* Email */}
                {account.accountEmail && (
                  <div className="flex items-center gap-2 rounded-lg bg-slate-50 dark:bg-slate-800/40 px-3 py-2">
                    <span className="text-xs font-medium text-slate-400 dark:text-slate-500 w-16 flex-shrink-0">
                      Email
                    </span>
                    <span className="font-mono text-xs text-slate-800 dark:text-slate-200 truncate flex-1 min-w-0">
                      {account.accountEmail}
                    </span>
                    <button
                      onClick={() => copyToClipboard(account.accountEmail, `email-${index}`)}
                      className="p-1.5 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex-shrink-0"
                      title="Salin email"
                    >
                      {copiedId === `email-${index}` ? (
                        <Check className="w-3.5 h-3.5 text-green-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                  </div>
                )}

                {/* Password */}
                {account.accountPassword && (
                  <div className="flex items-center gap-2 rounded-lg bg-slate-50 dark:bg-slate-800/40 px-3 py-2">
                    <span className="text-xs font-medium text-slate-400 dark:text-slate-500 w-16 flex-shrink-0">
                      Password
                    </span>
                    <span className="font-mono text-xs text-slate-800 dark:text-slate-200 truncate flex-1 min-w-0">
                      {showPassword[`pass-${index}`]
                        ? account.accountPassword
                        : '••••••••'}
                    </span>
                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      <button
                        onClick={() => togglePasswordVisibility(`pass-${index}`)}
                        className="p-1.5 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                        title={showPassword[`pass-${index}`] ? 'Sembunyikan' : 'Tampilkan'}
                      >
                        {showPassword[`pass-${index}`] ? (
                          <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                        ) : (
                          <Eye className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </button>
                      <button
                        onClick={() => copyToClipboard(account.accountPassword, `pass-${index}`)}
                        className="p-1.5 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                        title="Salin password"
                      >
                        {copiedId === `pass-${index}` ? (
                          <Check className="w-3.5 h-3.5 text-green-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* Notes */}
                {account.accountNotes && (
                  <div className="rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800/40 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-500 dark:text-amber-400 mb-1">
                      Catatan
                    </p>
                    <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                      {account.accountNotes}
                    </p>
                  </div>
                )}
              </div>

              {/* Card Footer */}
              <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 tracking-wide">
                  {account.invoiceCode}
                </span>
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                  {new Date(account.purchasedAt).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
