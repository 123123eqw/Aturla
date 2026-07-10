import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { supabase } from '@/lib/supabase';
import { formatPrice } from '@/data/products';
import {
  Package,
  Copy,
  Check,
  AlertCircle,
  Loader2,
  Shield,
  Clock,
  Mail,
  Smartphone,
  User,
  ExternalLink,
  Key,
  Eye,
  EyeOff,
} from 'lucide-react';

interface OrderItem {
  product_id: string;
  product_name: string;
  product_image?: string;
  variant_name?: string;
  duration?: string;
  quantity: number;
  price: number;
  account_email?: string;
  account_password?: string;
  account_notes?: string;
}

interface OrderData {
  id: string;
  invoice_code: string;
  customer_name: string;
  customer_email: string;
  customer_whatsapp: string;
  status: string;
  total_amount: number;
  final_amount: number;
  items: OrderItem[];
  paid_at?: string;
  created_at: string;
}

export default function GuestProductAccess() {
  const { token } = useParams<{ token: string }>();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<OrderData | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState<Record<number, boolean>>({});

  // Fetch order via the SECURITY DEFINER RPC `get_guest_order_by_token`.
  // The base table is no longer readable by anon (audit H-4) — the RPC
  // returns the order only if the caller already knows the token, and
  // bumps `access_count` atomically.
  const fetchOrderByToken = useCallback(async () => {
    if (!token) {
      setError('Token akses tidak ditemukan');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      const { data, error: rpcError } = await supabase
        .rpc('get_guest_order_by_token', { p_token: token });

      if (rpcError) {
        console.error('Token RPC error:', rpcError);
        setError('Link akses tidak valid atau sudah kadaluarsa');
        setLoading(false);
        return;
      }

      const row = Array.isArray(data) ? data[0] : data;
      if (!row) {
        setError('Link akses tidak valid atau sudah kadaluarsa');
        setLoading(false);
        return;
      }

      setOrder(row as OrderData);
      setError(null);
    } catch (err) {
      console.error('Error fetching order:', err);
      setError('Terjadi kesalahan saat memuat data pesanan');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchOrderByToken();
  }, [fetchOrderByToken]);

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const togglePasswordVisibility = (index: number) => {
    setShowPassword(prev => ({ ...prev, [index]: !prev[index] }));
  };

  const maskPassword = (password: string) => {
    return '•'.repeat(password.length);
  };

  // Loading state
  if (loading) {
    return (
      <>
        <Helmet>
          <title>Memuat Akses Produk - Zuxop Store</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="w-10 h-10 animate-spin text-blue-600" />
            <p className="text-slate-600 dark:text-slate-400">Memvalidasi akses...</p>
          </div>
        </div>
      </>
    );
  }

  // Error state
  if (error) {
    return (
      <>
        <Helmet>
          <title>Akses Ditolak - Zuxop Store</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-8 text-center">
            <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8 text-red-600 dark:text-red-400" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
              Akses Ditolak
            </h1>
            <p className="text-slate-600 dark:text-slate-400 mb-6">
              {error}
            </p>
            <div className="space-y-3">
              <Link
                to="/"
                className="block w-full px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-colors"
              >
                Kembali ke Beranda
              </Link>
              <a
                href="https://wa.me/6285830277488"
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full px-4 py-3 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl font-medium transition-colors"
              >
                Hubungi Admin
              </a>
            </div>
          </div>
        </div>
      </>
    );
  }

  // No order data
  if (!order) {
    return (
      <>
        <Helmet>
          <title>Data Tidak Ditemukan - Zuxop Store</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-8 text-center">
            <div className="w-16 h-16 bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <Package className="w-8 h-8 text-amber-600 dark:text-amber-400" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
              Data Tidak Ditemukan
            </h1>
            <p className="text-slate-600 dark:text-slate-400 mb-6">
              Tidak dapat memuat data pesanan. Silakan hubungi admin.
            </p>
            <Link
              to="/"
              className="block w-full px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-colors"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </>
    );
  }

  const hasDeliveredAccounts = order.items?.some(item => 
    item.account_email || item.account_password || ((item as any).accounts?.length > 0)
  );

  return (
    <>
      <Helmet>
        <title>Akses Produk - {order.invoice_code} - Zuxop Store</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
        {/* Header */}
        <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <Link to="/" className="flex items-center gap-2">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                  <Package className="w-5 h-5 text-white" />
                </div>
                <span className="font-bold text-slate-900 dark:text-white">ZUXOP STORE</span>
              </Link>
              <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                <Shield className="w-4 h-4 text-green-500" />
                <span>Akses Aman</span>
              </div>
            </div>
          </div>
        </header>

        <main className="container mx-auto px-4 py-8">
          <div className="max-w-3xl mx-auto">
            {/* Success Banner */}
            <div className="bg-gradient-to-r from-green-500 to-emerald-600 rounded-2xl p-6 text-white mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                  <Check className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">Pesanan Berhasil!</h1>
                  <p className="text-green-100">
                    Invoice #{order.invoice_code} - Pembayaran telah dikonfirmasi
                  </p>
                </div>
              </div>
            </div>

            {/* Customer Info Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 mb-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <User className="w-5 h-5 text-blue-500" />
                Informasi Pembeli
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-center flex-shrink-0">
                    <User className="w-5 h-5 text-slate-500" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Nama</p>
                    <p className="font-medium text-slate-900 dark:text-white">{order.customer_name}</p>
                  </div>
                </div>
                {order.customer_email && (
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Mail className="w-5 h-5 text-slate-500" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Email</p>
                      <p className="font-medium text-slate-900 dark:text-white">{order.customer_email}</p>
                    </div>
                  </div>
                )}
                {order.customer_whatsapp && (
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Smartphone className="w-5 h-5 text-slate-500" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">WhatsApp</p>
                      <p className="font-medium text-slate-900 dark:text-white">{order.customer_whatsapp}</p>
                    </div>
                  </div>
                )}
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Clock className="w-5 h-5 text-slate-500" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Tanggal Bayar</p>
                    <p className="font-medium text-slate-900 dark:text-white">
                      {order.paid_at 
                        ? new Date(order.paid_at).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })
                        : new Date(order.created_at).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })
                      }
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Order Items with Accounts */}
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Key className="w-5 h-5 text-amber-500" />
                Detail Produk & Akun
              </h2>

              {order.items?.map((item, index) => (
                <div 
                  key={index}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                >
                  {/* Product Header */}
                  <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50">
                    <div className="flex items-center gap-3">
                      {item.product_image && (
                        <img 
                          src={item.product_image} 
                          alt={item.product_name}
                          className="w-12 h-12 rounded-lg object-cover"
                        />
                      )}
                      <div className="flex-1">
                        <h3 className="font-semibold text-slate-900 dark:text-white">
                          {item.product_name}
                        </h3>
                        {item.variant_name && (
                          <p className="text-sm text-slate-500 dark:text-slate-400">
                            {item.variant_name}
                          </p>
                        )}
                        <p className="text-sm font-medium text-blue-600 dark:text-blue-400">
                          {formatPrice(item.price)}
                        </p>
                      </div>
                      <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-full text-sm font-medium">
                        x{item.quantity}
                      </span>
                    </div>
                  </div>

                  {/* Account Credentials */}
                  {(() => {
                    const accounts = (item as any).accounts as Array<{ email?: string; password?: string; notes?: string }> | undefined;
                    const hasAccounts = (accounts && accounts.length > 0 && accounts.some(a => a.email || a.password)) || item.account_email || item.account_password;
                    
                    if (!hasAccounts) {
                      return (
                        <div className="p-4">
                          <div className="flex items-center gap-3 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
                            <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                            <div>
                              <p className="font-medium text-amber-800 dark:text-amber-300">
                                Akun belum dikirim
                              </p>
                              <p className="text-sm text-amber-600 dark:text-amber-400">
                                Admin akan mengirimkan data akun segera
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    // Build list of credentials to display
                    const credList = (accounts && accounts.length > 0 && accounts.some(a => a.email || a.password))
                      ? accounts.filter(a => a.email || a.password)
                      : [{ email: item.account_email, password: item.account_password, notes: item.account_notes }];

                    return (
                      <div className="p-4 space-y-4">
                        <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400 mb-3">
                          <Check className="w-4 h-4" />
                          <span className="font-medium">
                            {credList.length > 1 ? `${credList.length} akun sudah dikirim` : 'Akun sudah dikirim'}
                          </span>
                        </div>

                        {credList.map((acc, accIdx) => (
                          <div key={accIdx} className={credList.length > 1 ? "p-3 border border-slate-200 dark:border-slate-700 rounded-lg space-y-3" : "space-y-3"}>
                            {credList.length > 1 && (
                              <p className="text-xs font-semibold text-violet-600 dark:text-violet-400 mb-2">
                                Akun {accIdx + 1}
                              </p>
                            )}
                            {acc.email && (
                              <div>
                                <label className="text-sm text-slate-500 dark:text-slate-400 mb-1.5 block">
                                  Email / Username
                                </label>
                                <div className="flex gap-2">
                                  <div className="flex-1 px-4 py-3 bg-slate-100 dark:bg-slate-800 rounded-xl font-mono text-sm text-slate-900 dark:text-white break-all">
                                    {acc.email}
                                  </div>
                                  <button
                                    onClick={() => copyToClipboard(acc.email!, `email-${index}-${accIdx}`)}
                                    className="px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-colors"
                                    title="Copy email"
                                  >
                                    {copiedField === `email-${index}-${accIdx}` ? (
                                      <Check className="w-5 h-5" />
                                    ) : (
                                      <Copy className="w-5 h-5" />
                                    )}
                                  </button>
                                </div>
                              </div>
                            )}

                            {acc.password && (
                              <div>
                                <label className="text-sm text-slate-500 dark:text-slate-400 mb-1.5 block">
                                  Password
                                </label>
                                <div className="flex gap-2">
                                  <div className="flex-1 px-4 py-3 bg-slate-100 dark:bg-slate-800 rounded-xl font-mono text-sm text-slate-900 dark:text-white flex items-center">
                                    <span className="flex-1">
                                      {showPassword[index * 10 + accIdx] 
                                        ? acc.password 
                                        : maskPassword(acc.password)
                                      }
                                    </span>
                                  </div>
                                  <button
                                    onClick={() => togglePasswordVisibility(index * 10 + accIdx)}
                                    className="px-4 py-3 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 rounded-xl transition-colors"
                                    title={showPassword[index * 10 + accIdx] ? "Sembunyikan password" : "Tampilkan password"}
                                  >
                                    {showPassword[index * 10 + accIdx] ? (
                                      <EyeOff className="w-5 h-5" />
                                    ) : (
                                      <Eye className="w-5 h-5" />
                                    )}
                                  </button>
                                  <button
                                    onClick={() => copyToClipboard(acc.password!, `pass-${index}-${accIdx}`)}
                                    className="px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-colors"
                                    title="Copy password"
                                  >
                                    {copiedField === `pass-${index}-${accIdx}` ? (
                                      <Check className="w-5 h-5" />
                                    ) : (
                                      <Copy className="w-5 h-5" />
                                    )}
                                  </button>
                                </div>
                              </div>
                            )}

                            {acc.notes && (
                              <div className="mt-2 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
                                <p className="text-sm font-medium text-amber-800 dark:text-amber-300 mb-1">
                                  Catatan:
                                </p>
                                <p className="text-sm text-amber-700 dark:text-amber-400 whitespace-pre-wrap">
                                  {acc.notes}
                                </p>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              ))}
            </div>


            {/* Help Section */}
            <div className="mt-8 p-6 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-2xl">
              <h3 className="font-semibold text-blue-900 dark:text-blue-300 mb-2">
                Butuh Bantuan?
              </h3>
              <p className="text-sm text-blue-700 dark:text-blue-400 mb-4">
                Jika ada masalah dengan akun atau butuh bantuan, silakan hubungi admin.
              </p>
              <a
                href={`https://wa.me/6285830277488?text=${encodeURIComponent(
                  `Halo Zuxop Store,\n\nSaya butuh bantuan dengan pesanan:\nInvoice: ${order.invoice_code}\nNama: ${order.customer_name}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                Chat Admin via WhatsApp
              </a>
            </div>

            {/* Warning */}
            <div className="mt-6 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Link akses ini bersifat pribadi. Jangan bagikan kepada orang lain.
              </p>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
