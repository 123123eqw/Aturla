import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { useCountdown } from '@/shared/hooks';
import { formatPrice } from '@/data/products';
import { useRealtimeOrders } from '@/hooks/useRealtimeOrders';
import { RealtimeIndicator } from '@/components/RealtimeIndicator';
import { playSuccessSound, playErrorSound, playNotificationSound } from '@/lib/sound-utils';
import { formatCoin } from '@/hooks/useCoin';
import { CoinService } from '@/services/coin.service';
import { Header, Footer } from '@/shared/components';
// `html2canvas` and `jspdf` are heavy (~520 KB combined) and only run when the
// user clicks Download / Share / PDF on this page. They are dynamic-imported
// inside the handlers below so the chunk only ships when actually needed.
import type Html2CanvasType from 'html2canvas';
import type { jsPDF as JsPDFType } from 'jspdf';
import { Clock, CheckCircle, XCircle, Loader2, MessageCircle, Copy, Check, Upload, Camera, ImageIcon, Download, Share2, FileText, Radio, Sparkles, Coins, Package, ExternalLink, Key, Eye } from 'lucide-react';

// Guest Product Access Section Component
function GuestProductAccessSection({ orderId, customerEmail }: { orderId: string; customerEmail: string }) {
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasAccounts, setHasAccounts] = useState(false);

  useEffect(() => {
    const fetchToken = async () => {
      try {
        // Use the SECURITY DEFINER RPC instead of two raw selects.
        // Audit H-4: anon can no longer read guest_access_tokens directly.
        const { data, error } = await supabase
          .rpc('get_guest_token_for_order', { p_order_id: orderId, p_email: customerEmail });

        if (error) {
          // Fail silently — page just won't show the access CTA.
          return;
        }

        const row = Array.isArray(data) ? data[0] : data;
        if (row) {
          if (row.token) setToken(row.token);
          setHasAccounts(Boolean(row.has_accounts));
        }
      } catch (err) {
        // Silently handle error
      } finally {
        setLoading(false);
      }
    };

    fetchToken();
  }, [orderId, customerEmail]);

  if (loading) {
    return (
      <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl p-4">
        <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">Memeriksa status pengiriman...</span>
        </div>
      </div>
    );
  }

  if (!hasAccounts) {
    return (
      <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center flex-shrink-0">
            <Package className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <h3 className="font-semibold text-amber-800 dark:text-amber-300 mb-1">
              Akun Belum Dikirim
            </h3>
            <p className="text-sm text-amber-700 dark:text-amber-400">
              Admin sedang menyiapkan akun Anda. Mohon tunggu atau hubungi admin via WhatsApp.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const accessUrl = token ? `${window.location.origin}/access/${token}` : null;

  return (
    <div className="bg-gradient-to-r from-blue-50 to-violet-50 dark:from-blue-950/30 dark:to-violet-950/30 border border-blue-200 dark:border-blue-800 rounded-xl p-5">
      <div className="flex items-start gap-3 mb-4">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center flex-shrink-0">
          <Key className="w-6 h-6 text-white" />
        </div>
        <div>
          <h3 className="font-bold text-slate-900 dark:text-white mb-1">
            Akses Produk Anda Siap!
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Akun yang Anda beli sudah dikirim. Klik tombol di bawah untuk melihat detail akun.
          </p>
        </div>
      </div>

      {accessUrl ? (
        <div className="space-y-3">
          <a
            href={accessUrl}
            className="w-full flex items-center justify-center gap-2 px-4 py-3.5 bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 text-white rounded-xl font-semibold transition-all active:scale-[0.98]"
          >
            <Eye className="w-5 h-5" />
            Lihat Detail Akun Produk
            <ExternalLink className="w-4 h-4" />
          </a>
          <p className="text-xs text-center text-slate-500 dark:text-slate-400">
            Link ini bersifat pribadi dan terikat dengan email: {customerEmail}
          </p>
        </div>
      ) : (
        <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-800">
          <p className="text-sm text-amber-700 dark:text-amber-400">
            Token akses belum tersedia. Silakan hubungi admin.
          </p>
        </div>
      )}
    </div>
  );
}

interface OrderItem {
  product_id: string;
  product_name: string;
  quantity: number;
  price: number;
  duration: string;
  variant_id?: string;
  variant_name?: string;
  product_image?: string;
}

interface Order {
  id: string;
  invoice_code: string;
  customer_name: string;
  customer_email: string;
  voucher_code: string | null;
  customer_whatsapp: string;
  total_amount: number;
  discount_amount: number;
  final_amount: number;
  coin_used: number;
  coin_earned: number;
  payment_gateway: string;
  status: 'pending' | 'awaiting_confirmation' | 'paid' | 'cancelled' | 'expired';
  payment_method: 'qris' | 'manual';
  payment_proof_url: string | null;
  items: OrderItem[];
  user_id?: string | null;
  created_at: string;
  expires_at: string;
  paid_at?: string;
}

export default function InvoicePage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [showBankDropdown, setShowBankDropdown] = useState(false);
  const [copiedBank, setCopiedBank] = useState<string | null>(null);
  const [markingPaid, setMarkingPaid] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [downloadingImage, setDownloadingImage] = useState(false);
  const [downloadingPDF, setDownloadingPDF] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [statusChanged, setStatusChanged] = useState(false);
  const invoiceRef = useRef<HTMLDivElement>(null);
  
  const { minutes, seconds, isExpired, timeLeft } = useCountdown(order?.expires_at || null);

  // Set document title immediately (more reliable than Helmet alone)
  useEffect(() => {
    if (order?.invoice_code) {
      document.title = `Invoice Payment ${order.invoice_code} - Zuxop Store`;
    } else if (code) {
      document.title = `Invoice Payment ${code} - Zuxop Store`;
    }
  }, [order?.invoice_code, code]);

  // Handle realtime order updates
  const handleOrderUpdate = useCallback((updatedOrder: any) => {
    if (updatedOrder.id === order?.id) {
      const oldStatus = order.status;
      const newStatus = updatedOrder.status;
      
      setOrder(prev => prev ? { ...prev, ...updatedOrder } : null);
      
      // Trigger status change animation
      if (oldStatus !== newStatus) {
        setStatusChanged(true);
        setTimeout(() => setStatusChanged(false), 3000);
        
        // Play sound based on new status
        switch (newStatus) {
          case 'paid':
            playSuccessSound();
            // Refetch order to get updated coin_earned from DB
            setTimeout(() => fetchOrder(), 1000);
            break;
          case 'expired':
          case 'cancelled':
            playErrorSound();
            break;
          case 'awaiting_confirmation':
            playNotificationSound();
            break;
        }
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id, order?.status]);

  // Subscribe to realtime updates for this specific order
  // Only subscribe when we have user_id from order (required for performance)
  const { isSubscribed } = useRealtimeOrders({
    onUpdate: handleOrderUpdate,
    filter: order?.user_id
      ? { invoice_code: code, user_id: order.user_id }
      : { invoice_code: code },
    enabled: !!order?.user_id, // Only enable when user_id is available
  });

  // Confirm coin spend when order becomes paid
  useEffect(() => {
    if (order?.status === 'paid' && order?.coin_used > 0 && order?.user_id) {
      CoinService.confirmSpend(order.user_id, order.id)
        .catch(() => {
          // Silently handle error
        });
    }
  }, [order?.status, order?.coin_used, order?.user_id, order?.id]);

  // Show cashback toast when coin_earned is detected
  useEffect(() => {
    if (order?.status === 'paid' && order?.coin_earned > 0) {
      toast.success(`🎉 Kamu mendapatkan +${formatCoin(order.coin_earned)} ZUX Coin cashback!`, {
        duration: 6000,
      });
    }
  }, [order?.coin_earned, order?.status]);

  // Fetch order data
  useEffect(() => {
    if (!code) {
      setError('Invoice code tidak valid');
      setLoading(false);
      return;
    }

    fetchOrder();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const fetchOrder = async () => {
    try {
      setLoading(true);
      // Use abort controller for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      
      const { data, error } = await supabase
        .from('orders')
        .select('id, invoice_code, customer_name, customer_email, customer_whatsapp, voucher_code, total_amount, discount_amount, final_amount, coin_used, coin_earned, payment_gateway, status, payment_method, payment_proof_url, items, user_id, created_at, expires_at, paid_at')
        .eq('invoice_code', code)
        .single();
      
      clearTimeout(timeoutId);

      if (error) {
        if (error.code === 'PGRST116') {
          setError('Invoice tidak ditemukan');
        } else {
          setError('Gagal memuat invoice: ' + error.message);
        }
        setLoading(false);
        return;
      }

      if (!data) {
        setError('Invoice tidak ditemukan');
        setLoading(false);
        return;
      }

      setOrder(data);
      if (data.payment_proof_url) {
        setProofPreview(data.payment_proof_url);
      }
      setError(null);
    } catch (err: any) {
      if (err.name === 'AbortError') {
        setError('Timeout - koneksi lambat. Silakan refresh.');
      } else {
        setError('Terjadi kesalahan saat memuat invoice');
      }
    } finally {
      setLoading(false);
    }
  };

  // Auto status check — only while tab is visible and order is still pending.
  // Polls every 30s (was 5s) to drastically cut Disk IO. The user can still
  // refresh manually via the existing button.
  useEffect(() => {
    if (!order || order.status !== 'pending') return;

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const tick = async () => {
      if (cancelled) return;
      // Skip the round-trip entirely while the tab is hidden
      if (typeof document !== 'undefined' && document.hidden) {
        timeoutId = setTimeout(tick, 30000);
        return;
      }

      try {
        const { data } = await supabase
          .from('orders')
          .select('status')
          .eq('invoice_code', code)
          .single();

        if (!cancelled && (data?.status === 'paid' || data?.status === 'awaiting_confirmation')) {
          setOrder(prev => prev ? { ...prev, status: data.status } : null);
          return; // stop polling once the status moved off "pending"
        }
      } catch {
        // Silent — we'll try again on the next tick
      }

      if (!cancelled) {
        timeoutId = setTimeout(tick, 30000);
      }
    };

    timeoutId = setTimeout(tick, 30000);

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [order, code]);

  // Update status to expired ONLY when countdown actually finishes (timeLeft === 0 means it counted down)
  useEffect(() => {
    if (isExpired && timeLeft === 0 && order && order.status === 'pending') {
      markOrderExpired();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isExpired, timeLeft, order]);

  const markOrderExpired = async () => {
    try {
      await supabase
        .from('orders')
        .update({ status: 'expired' })
        .eq('id', order?.id);
      
      setOrder(prev => prev ? { ...prev, status: 'expired' } : null);
    } catch (error) {
      // Silently handle error
    }
  };

  const handleMarkPaid = async () => {
    if (!order) return;
    setMarkingPaid(true);
    try {
      // Update status in Supabase with select to verify
      const { data, error: updateError } = await supabase
        .from('orders')
        .update({ status: 'awaiting_confirmation' })
        .eq('id', order.id)
        .select();
      
      if (updateError) {
        const errorMsg = updateError.message || 'Unknown error';
        
        // Check constraint error
        if (errorMsg.includes('orders_status_check') || errorMsg.includes('violates check constraint')) {
          alert('ERROR DATABASE: Status "Menunggu Konfirmasi" belum didukung database.\n\nSilakan hubungi admin untuk menambahkan status ini ke database, atau gunakan tombol "Upload Bukti Pembayaran" saja.');
        } else if (errorMsg.includes('permission') || errorMsg.includes('policy')) {
          alert('ERROR PERMISSION: Anda tidak punya izin mengubah order ini.\n\nSilakan hubungi admin.');
        } else {
          alert('Gagal mengubah status: ' + errorMsg + '\n\nSilakan coba lagi atau hubungi admin.');
        }
        return;
      }
      
      // Verify update success
      if (data && data.length > 0) {
        setOrder(prev => prev ? { ...prev, status: 'awaiting_confirmation' } : null);
        // Force refetch to ensure data is persisted
        await fetchOrder();
        toast.success('Status pembayaran diperbarui!');
      } else {
        // Fallback: Update local state only (guest order without RLS permission)
        setOrder(prev => prev ? { ...prev, status: 'awaiting_confirmation' } : null);
        toast.success('Status diperbarui secara lokal. Admin akan memverifikasi pembayaran Anda.');
      }
    } catch (err: any) {
      alert('Terjadi kesalahan: ' + (err.message || 'Unknown error'));
    } finally {
      setMarkingPaid(false);
    }
  };

  const handleUploadProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !order) return;

    // Validate file
    if (!file.type.startsWith('image/')) {
      alert('Hanya file gambar yang diperbolehkan');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert('Ukuran file maksimal 5MB');
      return;
    }

    setUploading(true);

    try {
      // Create a preview
      const reader = new FileReader();
      reader.onload = (ev) => setProofPreview(ev.target?.result as string);
      reader.readAsDataURL(file);

      // Upload to Supabase Storage
      const fileExt = file.name.split('.').pop();
      const fileName = `${order.invoice_code}_${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('zuxop-payment')
        .upload(fileName, file, { cacheControl: '3600', upsert: true });

      if (uploadError) {
        alert(`Gagal menyimpan ke Storage: ${uploadError.message || JSON.stringify(uploadError)}`);
        
        // Fallback removed to ensure we debug the storage issue
        setUploading(false);
        return;
      }

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('zuxop-payment')
        .getPublicUrl(fileName);

      const publicUrl = urlData.publicUrl;

      // Save URL to order
      await supabase
        .from('orders')
        .update({ payment_proof_url: publicUrl })
        .eq('id', order.id);

      setOrder(prev => prev ? { ...prev, payment_proof_url: publicUrl } : null);
      setProofPreview(publicUrl);
      alert('Bukti transfer berhasil diupload!');

    } catch (err) {
      alert('Gagal mengupload bukti transfer. Silakan coba lagi.');
    } finally {
      setUploading(false);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const copyInvoiceCode = () => {
    if (order?.invoice_code) {
      navigator.clipboard.writeText(order.invoice_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const copyTotalAmount = () => {
    if (order) {
      const amount = order.final_amount || order.total_amount;
      navigator.clipboard.writeText(amount.toString());
      setCopiedAmount(true);
      setTimeout(() => setCopiedAmount(false), 2000);
    }
  };

  const copyBankAccount = (bankName: string, accountNumber: string) => {
    navigator.clipboard.writeText(accountNumber);
    setCopiedBank(bankName);
    setTimeout(() => setCopiedBank(null), 2000);
  };

  const sendToWhatsApp = () => {
    if (!order) return;
    
    const waNumber = '6285830277488';
    const items = order.items
      .map(item => `• ${item.product_name} (${item.variant_name || item.duration}) x${item.quantity} - ${formatPrice(item.price * item.quantity)}`)
      .join('\n');
    
    const message = `Halo Zuxop Store,\n\nSaya sudah melakukan pembayaran untuk:\n\nInvoice: ${order.invoice_code}\nNama: ${order.customer_name}\nTotal: ${formatPrice(order.total_amount)}\n\nDetail Pesanan:\n${items}\n\nMohon segera diproses. Terima kasih!`;
    
    window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`, '_blank');
  };

  // Helper: capture invoice element to canvas. Loads html2canvas on demand.
  const captureInvoice = async (): Promise<HTMLCanvasElement> => {
    const element = invoiceRef.current!;
    const { default: html2canvas } = await import('html2canvas') as { default: typeof Html2CanvasType };
    
    // Temporarily remove overflow hidden and ensure full height is visible
    const originalOverflow = element.style.overflow;
    const originalMaxHeight = element.style.maxHeight;
    const originalPosition = element.style.position;
    element.style.overflow = 'visible';
    element.style.maxHeight = 'none';
    
    // Scroll to top of page to avoid offset issues
    const originalScrollY = window.scrollY;
    window.scrollTo(0, 0);
    
    // Wait for layout to settle
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const rect = element.getBoundingClientRect();
    
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      allowTaint: true,
      scrollX: 0,
      scrollY: 0,
      x: 0,
      y: 0,
      width: rect.width,
      height: rect.height,
      windowWidth: document.documentElement.scrollWidth,
      windowHeight: rect.height + 100,
    });
    
    // Restore original styles
    element.style.overflow = originalOverflow;
    element.style.maxHeight = originalMaxHeight;
    element.style.position = originalPosition;
    window.scrollTo(0, originalScrollY);
    
    return canvas;
  };

  // Download invoice as image
  const downloadAsImage = async () => {
    if (!invoiceRef.current || !order) return;
    setDownloadingImage(true);
    setIsCapturing(true);
    
    // Wait for state to update and re-render
    await new Promise(resolve => setTimeout(resolve, 300));
    
    try {
      const canvas = await captureInvoice();
      
      const link = document.createElement('a');
      link.download = `Invoice-${order.invoice_code}.jpg`;
      link.href = canvas.toDataURL('image/jpeg', 0.85);
      link.click();
    } catch (err) {
      alert('Gagal membuat gambar. Silakan coba lagi.');
    } finally {
      setDownloadingImage(false);
      setIsCapturing(false);
    }
  };

  // Download invoice as PDF
  const downloadAsPDF = async () => {
    if (!invoiceRef.current || !order) return;
    setDownloadingPDF(true);
    setIsCapturing(true);
    
    // Wait for state to update and re-render
    await new Promise(resolve => setTimeout(resolve, 300));
    
    try {
      const canvas = await captureInvoice();
      const imgData = canvas.toDataURL('image/jpeg', 0.9);

      // Calculate dimensions
      const imgWidth = 210; // A4 width in mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      const { jsPDF } = await import('jspdf') as { jsPDF: typeof JsPDFType };
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: imgHeight > 297 ? [imgWidth, imgHeight] : 'a4',
      });
      
      pdf.addImage(imgData, 'JPEG', 0, 0, imgWidth, imgHeight);
      pdf.save(`Invoice-${order.invoice_code}.pdf`);
    } catch (err) {
      alert('Gagal membuat PDF. Silakan coba lagi.');
    } finally {
      setDownloadingPDF(false);
      setIsCapturing(false);
    }
  };

  // Share invoice as image
  const shareAsImage = async () => {
    if (!invoiceRef.current || !order) return;
    setSharing(true);
    setIsCapturing(true);
    
    // Wait for state to update and re-render
    await new Promise(resolve => setTimeout(resolve, 300));
    
    try {
      const canvas = await captureInvoice();
      
      canvas.toBlob(async (blob) => {
        if (!blob) {
          alert('Gagal membuat gambar');
          setSharing(false);
          setIsCapturing(false);
          return;
        }
        
        const file = new File([blob], `Invoice-${order.invoice_code}.jpg`, { type: 'image/jpeg' });
        
        if (navigator.share && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: `Invoice ${order.invoice_code}`,
              text: `Invoice pembayaran Zuxop Store - ${formatPrice(order.total_amount)}`,
            });
          } catch (shareErr) {
            // User cancelled or share failed, fallback to download
            const link = document.createElement('a');
            link.download = `Invoice-${order.invoice_code}.jpg`;
            link.href = canvas.toDataURL('image/jpeg', 0.85);
            link.click();
          }
        } else {
          // Fallback: download the image
          const link = document.createElement('a');
          link.download = `Invoice-${order.invoice_code}.jpg`;
          link.href = canvas.toDataURL('image/jpeg', 0.85);
          link.click();
        }
        setSharing(false);
        setIsCapturing(false);
      }, 'image/jpeg', 0.85);
    } catch (err) {
      alert('Gagal membagikan gambar. Silakan coba lagi.');
      setSharing(false);
      setIsCapturing(false);
    }
  };

  // --- LOADING STATE ---
  if (loading) {
    return (
      <>
        <Helmet><title>Invoice Payment {code || ''} - Zuxop Store</title></Helmet>
        <Header />
        <main className="pt-20 pb-16 min-h-screen bg-gradient-to-br from-background via-background to-secondary/20">
          <div className="container max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-center justify-center h-64 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              <p className="text-gray-500">Memuat invoice...</p>
            </div>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  // --- ERROR STATE ---
  if (error || !order) {
    return (
      <>
        <Helmet><title>Invoice Not Found - Zuxop Store</title></Helmet>
        <Header />
        <main className="pt-20 pb-16 min-h-screen bg-gradient-to-br from-background via-background to-secondary/20">
          <div className="container max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg p-8 text-center">
              <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                {error || 'Invoice Tidak Ditemukan'}
              </h2>
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                Kode invoice yang Anda cari tidak ditemukan atau sudah tidak valid.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  onClick={() => navigate('/invoice')}
                  className="px-6 py-3 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
                >
                  Cek Invoice Lain
                </button>
                <button
                  onClick={() => navigate('/')}
                  className="px-6 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Kembali ke Beranda
                </button>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  // --- STATUS CONFIG ---
  const statusConfig = {
    pending: { icon: Clock, color: 'text-yellow-600', bg: 'bg-yellow-50', border: 'border-yellow-200', label: 'Menunggu Pembayaran' },
    awaiting_confirmation: { icon: Clock, color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-200', label: 'Menunggu Konfirmasi' },
    paid: { icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-50', border: 'border-green-200', label: 'Pembayaran Berhasil' },
    expired: { icon: XCircle, color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-200', label: 'Invoice Kadaluarsa' },
    cancelled: { icon: XCircle, color: 'text-gray-600', bg: 'bg-gray-50', border: 'border-gray-200', label: 'Dibatalkan' },
  };

  const currentStatus = statusConfig[order.status];
  const StatusIcon = currentStatus.icon;
  const isPending = order.status === 'pending' && !isExpired;

  return (
    <>
      <Helmet>
        <title>Invoice Payment {order.invoice_code} - Zuxop Store</title>
        <meta name="description" content={`Cek status invoice ${order.invoice_code} - Total ${formatPrice(order.final_amount || order.total_amount)} - Status: ${currentStatus.label}. Zuxop Store - Digital & Kreatif`} />
        <meta name="keywords" content="invoice, cek transaksi, status pesanan, zuxop store, digital products" />
        <meta name="robots" content="noindex, follow" />
        <link rel="canonical" href={`https://zuxop.store/invoice/${order.invoice_code}`} />
        {/* Open Graph */}
        <meta property="og:title" content={`Invoice ${order.invoice_code} - Zuxop Store`} />
        <meta property="og:description" content={`Total: ${formatPrice(order.final_amount || order.total_amount)} - Status: ${currentStatus.label}`} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={`https://zuxop.store/invoice/${order.invoice_code}`} />
        <meta property="og:site_name" content="Zuxop Store" />
        {/* Twitter Card */}
        <meta name="twitter:card" content="summary" />
        <meta name="twitter:title" content={`Invoice ${order.invoice_code} - Zuxop Store`} />
        <meta name="twitter:description" content={`Total: ${formatPrice(order.final_amount || order.total_amount)} - Status: ${currentStatus.label}`} />
      </Helmet>
      <Header />
      
      <main className="pt-24 pb-16 min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
        <div className="container max-w-lg mx-auto px-4">
          
          {/* Invoice Card */}
          <div ref={invoiceRef} className={`bg-white dark:bg-slate-900 rounded-3xl shadow-2xl shadow-slate-200/50 dark:shadow-slate-950/50 border border-slate-100 dark:border-slate-800 ${isCapturing ? 'w-[420px] mx-auto overflow-visible' : 'overflow-hidden'}`}>
            
            {/* Header */}
            <div className="relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary to-violet-600"></div>
              
              <div className="relative p-4 text-white">
                {/* Store Logo & Name */}
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h1 className="text-lg font-bold tracking-tight">ZUXOP STORE</h1>
                    <p className="text-white/70 text-[10px]">Digital & Kreatif</p>
                  </div>
                  <div className="text-right">
                    <p className="text-white/70 text-[10px]">Invoice</p>
                    <div className="flex items-center gap-1">
                      <p className="font-mono font-bold text-xs">#{order.invoice_code}</p>
                      <button
                        onClick={copyInvoiceCode}
                        className="p-0.5 hover:bg-white/20 rounded transition-colors"
                      >
                        {copied ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3 text-white/70" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Status Badge with Realtime Indicator */}
                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold transition-all duration-500 ${
                  order.status === 'pending' ? 'bg-amber-500/20 text-amber-200 border border-amber-400/30' :
                  order.status === 'awaiting_confirmation' ? 'bg-blue-500/20 text-blue-200 border border-blue-400/30' :
                  order.status === 'paid' ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30' :
                  'bg-red-500/20 text-red-200 border border-red-400/30'
                } ${statusChanged ? 'animate-pulse scale-110' : ''}`}>
                  <StatusIcon className={`w-3 h-3 ${statusChanged ? 'animate-bounce' : ''}`} />
                  {currentStatus.label}
                  {isSubscribed && (
                    <Radio className="w-2.5 h-2.5 ml-0.5 animate-pulse" />
                  )}
                </div>

                {/* Countdown Timer */}
                {isPending && (
                  <div className="mt-3 bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/20">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
                          <Clock className="w-4 h-4 text-amber-300" />
                        </div>
                        <div>
                          <p className="text-white/70 text-[10px]">Selesaikan dalam</p>
                          <p className="text-white font-semibold text-xs">Batas Waktu</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold font-mono tracking-wider">
                          {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Content */}
            <div className="p-4 space-y-4">

              {/* Total Amount - Prominent */}
              <div className="bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl p-4 text-white text-center">
                <p className="text-emerald-100 text-xs mb-0.5">Total Pembayaran</p>
                <div className="flex items-center justify-center gap-2">
                  <p className="text-2xl font-bold">{formatPrice(order.final_amount || order.total_amount)}</p>
                  <button
                    onClick={copyTotalAmount}
                    className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"
                    title="Copy total harga"
                  >
                    {copiedAmount ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4 text-white/70" />}
                  </button>
                </div>
                {order.voucher_code && order.discount_amount > 0 && (
                  <div className="mt-2 bg-white/20 rounded-lg px-3 py-2">
                    <p className="text-emerald-100 text-xs">
                      Voucher <span className="font-bold text-white">{order.voucher_code}</span> applied
                    </p>
                    <p className="text-white text-sm font-semibold mt-0.5">
                      Diskon {Math.round((order.discount_amount / order.total_amount) * 100)}% • Hemat {formatPrice(order.discount_amount)}
                    </p>
                  </div>
                )}
                {order.coin_used > 0 && (
                  <div className="mt-2 bg-white/20 rounded-lg px-3 py-2 flex items-center justify-center gap-2">
                    <Coins className="w-4 h-4 text-amber-300" />
                    <p className="text-white text-sm font-semibold">
                      {formatCoin(order.coin_used)} ZUX Coin digunakan (-{formatPrice(order.coin_used)})
                    </p>
                  </div>
                )}
                {order.coin_earned > 0 && order.status === 'paid' && (
                  <div className="mt-2 bg-white/20 rounded-lg px-3 py-2 flex items-center justify-center gap-2">
                    <Sparkles className="w-4 h-4 text-yellow-300" />
                    <p className="text-white text-sm font-semibold">
                      +{formatCoin(order.coin_earned)} ZUX Coin cashback diterima!
                    </p>
                  </div>
                )}
              </div>

              {/* Payment Steps - Numbered Flow */}
              {order.status === 'pending' && !isExpired && (
                <div className="space-y-4">
                  {/* Step Title */}
                  <div className="text-center">
                    <h3 className="font-bold text-slate-900 dark:text-white text-lg">Cara Pembayaran</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Ikuti 4 langkah di bawah ini</p>
                  </div>

                  {/* Step 1: Bayar */}
                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-sm">1</div>
                      <div>
                        <h4 className="font-semibold text-slate-900 dark:text-white text-sm">Scan QRIS untuk membayar</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Scan QRIS atau pilih metode lain</p>
                      </div>
                    </div>

                    {/* QRIS Code */}
                    <div 
                      className="bg-white p-3 rounded-xl mx-auto w-fit cursor-pointer hover:shadow-lg transition-shadow group"
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = '/images/qris-code.png';
                        link.download = `QRIS-${order.invoice_code}.png`;
                        link.click();
                      }}
                    >
                      <img
                        src="/images/qris-code.png"
                        alt="QRIS Code"
                        className="w-56 h-56 sm:w-64 sm:h-64 mx-auto"
                        onError={(e) => {
                          e.currentTarget.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="288" height="288"%3E%3Crect fill="%23f0f0f0" width="288" height="288"/%3E%3Ctext x="50%25" y="50%25" dominant-baseline="middle" text-anchor="middle" font-family="monospace" font-size="16" fill="%23999"%3EQRIS%3C/text%3E%3C/svg%3E';
                        }}
                      />
                    </div>
                    <p className="text-center text-xs text-slate-500 dark:text-slate-400 mt-2">Klik gambar untuk download QR Payment</p>

                    {/* Payment Options */}
                    <div className="mt-3">
                      <p className="text-center text-xs text-slate-500 dark:text-slate-400 mb-2">Atau pilih metode:</p>
                      <div className="flex gap-1.5">
                        <a
                          href="https://link.dana.id/minta?full_url=https://qr.dana.id/v1/281012012020060317646372"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2 bg-[#118EEA] hover:bg-[#0F7DD4] text-white rounded-lg font-medium transition-all"
                        >
                          <img src="/images/products/Dana.png" alt="DANA" width={16} height={16} loading="lazy" decoding="async" className="w-4 h-4 object-contain rounded bg-white/20" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                          <span className="text-[10px]">DANA</span>
                        </a>
                        <a
                          href="https://app.u.shopeepay.co.id/u/dhqdvhWPmDtFThFayhJs8?smtt=0.0.9"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2 bg-gradient-to-r from-[#EE4D2D] to-[#D84C29] hover:from-[#D84C29] hover:to-[#C24322] text-white rounded-lg font-medium transition-all"
                        >
                          <img src="/images/products/ShopeePay.png" alt="ShopeePay" width={16} height={16} loading="lazy" decoding="async" className="w-4 h-4 object-contain rounded" />
                          <span className="text-[10px]">ShopeePay</span>
                        </a>
                        <button
                          onClick={() => setShowBankDropdown(!showBankDropdown)}
                          className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2 rounded-lg font-medium transition-all ${
                            showBankDropdown ? 'bg-slate-800 text-white' : 'bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-800 hover:to-slate-900 text-white'
                          }`}
                        >
                          <div className="w-4 h-4 flex items-center justify-center">
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                            </svg>
                          </div>
                          <span className="text-[10px]">Transfer</span>
                        </button>
                      </div>

                      {showBankDropdown && (
                        <div className="mt-3 space-y-3 p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-lg">
                          <div className="text-center pb-3 border-b border-slate-200 dark:border-slate-700">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">Transfer a/n</p>
                            <p className="text-lg font-bold text-primary">Febri Seventin</p>
                            {(order.coin_used > 0 || order.coin_earned > 0) && (
                              <div className="mt-3 p-2 bg-gradient-to-r from-amber-50 to-violet-50 dark:from-amber-900/10 dark:to-violet-900/10 rounded-lg border border-amber-200 dark:border-amber-800/30">
                                <p className="text-xs text-amber-700 dark:text-amber-300 font-medium mb-1">🪙 ZUX Coin Transaction</p>
                                {order.coin_used > 0 && <p className="text-xs text-amber-600 dark:text-amber-400">Digunakan: {formatCoin(order.coin_used)} Coin ({formatPrice(order.coin_used)})</p>}
                                {order.coin_earned > 0 && <p className="text-xs text-violet-600 dark:text-violet-400">Cashback: +{formatCoin(order.coin_earned)} Coin ({formatPrice(order.coin_earned)})</p>}
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">🔥 Cashback cair setelah pembayaran berhasil</p>
                              </div>
                            )}
                          </div>
                          {/* Bank Accounts Grid: 2x2 on desktop, 1 column on mobile */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {/* SeaBank */}
                            <div className="flex items-center justify-between p-3 bg-gradient-to-r from-[#E31B4B]/10 to-[#E31B4B]/5 dark:from-[#E31B4B]/20 dark:to-[#E31B4B]/10 rounded-xl border border-[#E31B4B]/20">
                              <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 bg-[#E31B4B] rounded-lg flex items-center justify-center text-white font-bold text-[10px]">SEA</div>
                                <div>
                                  <p className="font-bold text-xs text-slate-900 dark:text-white">SeaBank</p>
                                  <p className="text-sm font-mono font-semibold text-[#E31B4B]">9017 0258 2814</p>
                                </div>
                              </div>
                              <button onClick={() => copyBankAccount('SeaBank', '901702582814')} className="p-2 bg-[#E31B4B]/10 hover:bg-[#E31B4B]/20 dark:bg-[#E31B4B]/30 dark:hover:bg-[#E31B4B]/40 rounded-lg transition-colors">
                                {copiedBank === 'SeaBank' ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4 text-[#E31B4B]" />}
                              </button>
                            </div>
                            {/* Bank Jago */}
                            <div className="flex items-center justify-between p-3 bg-gradient-to-r from-[#F5A623]/10 to-[#F5A623]/5 dark:from-[#F5A623]/20 dark:to-[#F5A623]/10 rounded-xl border border-[#F5A623]/20">
                              <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 bg-[#F5A623] rounded-lg flex items-center justify-center text-white font-bold text-[10px]">JAGO</div>
                                <div>
                                  <p className="font-bold text-xs text-slate-900 dark:text-white">Bank Jago</p>
                                  <p className="text-sm font-mono font-semibold text-[#F5A623]">1071 7903 5784</p>
                                </div>
                              </div>
                              <button onClick={() => copyBankAccount('Bank Jago', '107179035784')} className="p-2 bg-[#F5A623]/10 hover:bg-[#F5A623]/20 dark:bg-[#F5A623]/30 dark:hover:bg-[#F5A623]/40 rounded-lg transition-colors">
                                {copiedBank === 'Bank Jago' ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4 text-[#F5A623]" />}
                              </button>
                            </div>
                            {/* BNI */}
                            <div className="flex items-center justify-between p-3 bg-gradient-to-r from-[#006400]/10 to-[#006400]/5 dark:from-[#006400]/20 dark:to-[#006400]/10 rounded-xl border border-[#006400]/20">
                              <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 bg-[#006400] rounded-lg flex items-center justify-center text-white font-bold text-[10px]">BNI</div>
                                <div>
                                  <p className="font-bold text-xs text-slate-900 dark:text-white">BNI/Wondr</p>
                                  <p className="text-sm font-mono font-semibold text-[#006400]">1056 5153 83</p>
                                </div>
                              </div>
                              <button onClick={() => copyBankAccount('BNI/Wondr', '1056515383')} className="p-2 bg-[#006400]/10 hover:bg-[#006400]/20 dark:bg-[#006400]/30 dark:hover:bg-[#006400]/40 rounded-lg transition-colors">
                                {copiedBank === 'BNI/Wondr' ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4 text-[#006400]" />}
                              </button>
                            </div>
                            {/* Blu by BCA */}
                            <div className="flex items-center justify-between p-3 bg-gradient-to-r from-[#1E3A8A]/10 to-[#1E3A8A]/5 dark:from-[#1E3A8A]/20 dark:to-[#1E3A8A]/10 rounded-xl border border-[#1E3A8A]/20">
                              <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 bg-[#1E3A8A] rounded-lg flex items-center justify-center text-white font-bold text-[10px]">BLU</div>
                                <div>
                                  <p className="font-bold text-xs text-slate-900 dark:text-white">Blu by BCA</p>
                                  <p className="text-sm font-mono font-semibold text-[#1E3A8A]">0086 5410 4968</p>
                                </div>
                              </div>
                              <button onClick={() => copyBankAccount('Blu by BCA', '008654104968')} className="p-2 bg-[#1E3A8A]/10 hover:bg-[#1E3A8A]/20 dark:bg-[#1E3A8A]/30 dark:hover:bg-[#1E3A8A]/40 rounded-lg transition-colors">
                                {copiedBank === 'Blu by BCA' ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4 text-[#1E3A8A]" />}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Steps 2-4: Combined responsive layout */}
                  {!isCapturing && (
                    <div className="space-y-4">
                      {/* Step 2 & 3 in one row */}
                      <div className="grid grid-cols-2 gap-3">
                        {/* Step 2: Upload Bukti */}
                        <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4">
                          <div className="flex items-center gap-2 mb-3">
                            <div className="w-7 h-7 rounded-full bg-purple-500 text-white flex items-center justify-center font-bold text-xs">2</div>
                            <h4 className="font-semibold text-slate-900 dark:text-white text-xs">Upload screenshot bukti</h4>
                          </div>
                          <button
                            onClick={() => fileInputRef.current?.click()}
                            disabled={uploading}
                            className="w-full flex items-center justify-center gap-2 px-3 py-3 bg-purple-500 hover:bg-purple-600 disabled:bg-purple-400 text-white rounded-xl font-semibold transition-all text-sm active:scale-[0.98]"
                          >
                            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                            {proofPreview ? 'Upload Ulang' : 'Upload Bukti'}
                          </button>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleUploadProof}
                            className="hidden"
                          />
                          {proofPreview && (
                            <div className="mt-2 p-2 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg flex items-center gap-2">
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span className="text-[10px] text-emerald-700 dark:text-emerald-300">Bukti diupload</span>
                            </div>
                          )}
                        </div>

                        {/* Step 3: Konfirmasi WhatsApp */}
                        <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4">
                          <div className="flex items-center gap-2 mb-3">
                            <div className="w-7 h-7 rounded-full bg-[#25D366] text-white flex items-center justify-center font-bold text-xs">3</div>
                            <h4 className="font-semibold text-slate-900 dark:text-white text-xs">Kirim pesan ke admin</h4>
                          </div>
                          <button
                            onClick={sendToWhatsApp}
                            className="w-full flex items-center justify-center gap-2 px-3 py-3 bg-[#25D366] hover:bg-[#20BD5A] text-white rounded-xl font-semibold transition-all text-sm active:scale-[0.98]"
                          >
                            <MessageCircle className="w-4 h-4" />
                            Konfirmasi
                          </button>
                        </div>
                      </div>

                      {/* Step 4: Klik Sudah Bayar - Full width below */}
                      <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 rounded-2xl p-4 border-2 border-emerald-200 dark:border-emerald-800">
                        <div className="flex items-center gap-3 mb-3">
                          <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-sm">4</div>
                          <div>
                            <h4 className="font-semibold text-emerald-800 dark:text-emerald-200 text-sm">WAJIB: Klik Sudah Bayar</h4>
                            <p className="text-xs text-emerald-600 dark:text-emerald-400">Langkah terakhir!</p>
                          </div>
                        </div>
                        <button
                          onClick={() => setShowConfirmDialog(true)}
                          disabled={markingPaid}
                          className="w-full flex items-center justify-center gap-2 px-4 py-3.5 bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-400 text-white rounded-xl font-semibold transition-all active:scale-[0.98] shadow-lg shadow-emerald-200 dark:shadow-emerald-900/50"
                        >
                          {markingPaid ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                          Sudah Transfer
                        </button>
                        <p className="text-center text-xs text-emerald-600 dark:text-emerald-400 mt-2">
                          ⚠️ Penting: Order tidak diproses jika tidak klik tombol ini
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Payment Proof Preview */}
              {proofPreview && (
                <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center">
                      <ImageIcon className="w-4 h-4 text-white" />
                    </div>
                    <div className="flex-1">
                      <span className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">Bukti Transfer</span>
                      <p className="text-xs text-emerald-600 dark:text-emerald-400">Berhasil diupload</p>
                    </div>
                  </div>
                  <img
                    src={proofPreview}
                    alt="Bukti Transfer"
                    className="w-full max-h-48 object-contain rounded-lg bg-white"
                  />
                </div>
              )}

              {/* Divider */}
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200 dark:border-slate-700"></div>
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-white dark:bg-slate-900 px-3 text-xs text-slate-500 dark:text-slate-400">Detail Pesanan</span>
                </div>
              </div>

              {/* Customer Info */}
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">Data kontak untuk pengiriman atau konfirmasi produk</p>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3">
                    <p className="text-slate-500 dark:text-slate-400 text-xs mb-1">Nama</p>
                    <p className="font-semibold text-slate-900 dark:text-white truncate">{order.customer_name}</p>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3">
                    <p className="text-slate-500 dark:text-slate-400 text-xs mb-1">WhatsApp</p>
                    <p className="font-semibold text-slate-900 dark:text-white truncate">{order.customer_whatsapp}</p>
                  </div>
                </div>
              </div>

              {/* Product List */}
              <div className="space-y-2">
                {order.items.map((item, index) => (
                  <div key={index} className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
                    <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-700 flex items-center justify-center flex-shrink-0 overflow-hidden border border-slate-200 dark:border-slate-600">
                      {item.product_image ? (
                        <img 
                          src={item.product_image} 
                          alt={item.product_name}
                          className="w-full h-full object-contain p-1"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                            e.currentTarget.parentElement!.innerHTML = `<span class="text-primary font-bold text-sm">${index + 1}</span>`;
                          }}
                        />
                      ) : (
                        <span className="text-primary font-bold text-sm">{index + 1}</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-900 dark:text-white text-sm truncate">{item.product_name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{item.variant_name || item.duration} × {item.quantity}</p>
                    </div>
                    <p className="font-bold text-slate-900 dark:text-white text-sm">{formatPrice(item.price * item.quantity)}</p>
                  </div>
                ))}
              </div>

              {/* Price Summary */}
              <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Subtotal</span>
                  <span className="font-medium">{formatPrice(order.total_amount)}</span>
                </div>
                {order.voucher_code && order.discount_amount > 0 && (
                  <>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 dark:text-slate-400">Voucher</span>
                      <span className="font-medium text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded">{order.voucher_code}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 dark:text-slate-400">Diskon ({Math.round((order.discount_amount / order.total_amount) * 100)}%)</span>
                      <span className="font-medium text-emerald-600">-{formatPrice(order.discount_amount)}</span>
                    </div>
                    <div className="bg-emerald-50 dark:bg-emerald-950/30 rounded-lg p-2 border border-emerald-200 dark:border-emerald-800">
                      <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                        🎉 Selamat! Kamu hemat {formatPrice(order.discount_amount)} dengan voucher ini
                      </p>
                    </div>
                  </>
                )}
                
                {/* ZUX Coin Usage */}
                {order.coin_used > 0 && (
                  <>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Coins className="w-4 h-4" />
                        ZUX Coin Digunakan
                      </span>
                      <span className="font-medium text-amber-600 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded">
                        -{formatPrice(order.coin_used)}
                      </span>
                    </div>
                    <div className="bg-amber-50 dark:bg-amber-950/30 rounded-lg p-2 border border-amber-200 dark:border-amber-800">
                      <p className="text-xs text-amber-700 dark:text-amber-300 font-medium">
                        🪙 Kamu menggunakan {formatCoin(order.coin_used)} ZUX Coin untuk pembayaran ini
                      </p>
                    </div>
                  </>
                )}

                {/* ZUX Coin Cashback */}
                {order.coin_earned > 0 && (
                  <>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <span>🔥</span>
                        Cashback ZUX Coin
                      </span>
                      <span className="font-medium text-violet-600 bg-violet-50 dark:bg-violet-950/50 px-2 py-0.5 rounded">
                        +{formatCoin(order.coin_earned)} Coin
                      </span>
                    </div>
                    <div className="bg-violet-50 dark:bg-violet-950/30 rounded-lg p-2 border border-violet-200 dark:border-violet-800">
                      <p className="text-xs text-violet-700 dark:text-violet-300 font-medium">
                        🔥 Kamu akan mendapatkan {formatCoin(order.coin_earned)} ZUX Coin setelah pembayaran berhasil!
                      </p>
                      <p className="text-xs text-violet-600/70 dark:text-violet-400/60 mt-0.5">
                        🪙 1 ZUX Coin = Rp1 • Berlaku 90 hari sejak diterima
                      </p>
                    </div>
                  </>
                )}

                <div className="border-t border-slate-200 dark:border-slate-700 pt-2 mt-2">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold">Total</span>
                    <span className="text-lg font-bold text-primary">{formatPrice(order.final_amount || order.total_amount)}</span>
                  </div>
                </div>
              </div>

              {/* ZUX Coin Summary - Only show if coins are involved */}
              {(order.coin_used > 0 || order.coin_earned > 0) && (
                <div className="bg-gradient-to-r from-amber-50 via-violet-50 to-amber-50 dark:from-amber-900/10 dark:via-violet-900/10 dark:to-amber-900/10 border border-amber-200 dark:border-amber-800/50 rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-violet-500 flex items-center justify-center">
                      <Coins className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white">ZUX Coin Summary</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">🪙 1 Coin = Rp1</p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3">
                    {order.coin_used > 0 && (
                      <div className="bg-amber-50 dark:bg-amber-950/30 rounded-lg p-3 border border-amber-200 dark:border-amber-800/40">
                        <p className="text-xs text-amber-600 dark:text-amber-400 font-medium mb-1">Digunakan</p>
                        <p className="text-lg font-bold text-amber-700 dark:text-amber-300">
                          -{formatCoin(order.coin_used)}
                        </p>
                        <p className="text-xs text-amber-600/70 dark:text-amber-400/60">
                          {formatPrice(order.coin_used)}
                        </p>
                      </div>
                    )}
                    
                    {order.coin_earned > 0 && (
                      <div className="bg-violet-50 dark:bg-violet-950/30 rounded-lg p-3 border border-violet-200 dark:border-violet-800/40">
                        <p className="text-xs text-violet-600 dark:text-violet-400 font-medium mb-1">Cashback</p>
                        <p className="text-lg font-bold text-violet-700 dark:text-violet-300">
                          +{formatCoin(order.coin_earned)}
                        </p>
                        <p className="text-xs text-violet-600/70 dark:text-violet-400/60">
                          {formatPrice(order.coin_earned)}
                        </p>
                      </div>
                    )}
                  </div>
                  
                  {order.coin_earned > 0 && (
                    <div className="mt-3 text-center">
                      <p className="text-xs text-violet-700 dark:text-violet-300">
                        🔥 Cashback akan ditambahkan setelah pembayaran berhasil!
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Export Buttons */}
              {!isCapturing && (
                <div className="flex gap-2">
                  <button
                    onClick={shareAsImage}
                    disabled={sharing}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white rounded-xl font-semibold transition-all text-sm active:scale-[0.98]"
                  >
                    {sharing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}
                    Share Invoice
                  </button>
                  <button
                    onClick={downloadAsPDF}
                    disabled={downloadingPDF}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white rounded-xl font-semibold transition-all text-sm active:scale-[0.98]"
                  >
                    {downloadingPDF ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                    Download PDF
                  </button>
                </div>
              )}

              {/* Status Messages */}
              {order.status === 'expired' && (
                <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl p-5 text-center">
                  <div className="w-14 h-14 rounded-full bg-red-100 dark:bg-red-900/50 flex items-center justify-center mx-auto mb-3">
                    <XCircle className="w-7 h-7 text-red-500" />
                  </div>
                  <p className="text-red-700 dark:text-red-300 font-bold mb-1">Invoice Kadaluarsa</p>
                  <p className="text-sm text-red-600 dark:text-red-400 mb-4">Waktu pembayaran telah habis</p>
                  <button
                    onClick={() => navigate('/products')}
                    className="px-6 py-2.5 bg-red-500 hover:bg-red-600 text-white rounded-xl transition-colors font-semibold text-sm"
                  >
                    Buat Pesanan Baru
                  </button>
                </div>
              )}

              {order.status === 'awaiting_confirmation' && (
                <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl p-5 text-center">
                  <div className="w-14 h-14 rounded-full bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center mx-auto mb-3">
                    <Clock className="w-7 h-7 text-blue-500" />
                  </div>
                  <p className="text-blue-700 dark:text-blue-300 font-bold mb-1">Menunggu Konfirmasi Admin</p>
                  <p className="text-sm text-blue-600 dark:text-blue-400 mb-4">Pembayaran Anda sedang diverifikasi</p>
                  <div className="flex gap-2 justify-center">
                    <button
                      onClick={sendToWhatsApp}
                      className="px-4 py-2.5 bg-[#25D366] hover:bg-[#20BD5A] text-white rounded-xl transition-colors font-semibold text-sm flex items-center gap-2"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Follow Up
                    </button>
                    <button
                      onClick={() => navigate('/products')}
                      className="px-4 py-2.5 bg-blue-500 hover:bg-blue-600 text-white rounded-xl transition-colors font-semibold text-sm"
                    >
                      Lanjut Belanja
                    </button>
                  </div>
                </div>
              )}

              {order.status === 'paid' && (
                <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-5 text-center">
                  <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center mx-auto mb-3">
                    <CheckCircle className="w-7 h-7 text-emerald-500" />
                  </div>
                  <p className="text-emerald-700 dark:text-emerald-300 font-bold mb-1">Pembayaran Berhasil!</p>
                  <p className="text-sm text-emerald-600 dark:text-emerald-400 mb-4">Pesanan sedang diproses</p>
                  <button
                    onClick={() => navigate('/products')}
                    className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl transition-colors font-semibold text-sm"
                  >
                    Lanjut Belanja
                  </button>
                </div>
              )}

              {/* Guest Product Access - For Guest Users (no user_id) */}
              {order.status === 'paid' && !order.user_id && (
                <GuestProductAccessSection orderId={order.id} customerEmail={order.customer_email} />
              )}
            </div>
          </div>
        </div>
      </main>
      
      <Footer />

      {/* Custom Confirmation Dialog */}
      {showConfirmDialog && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-start gap-4 mb-4">
              <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                  Konfirmasi Pembayaran
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Apakah Anda sudah transfer dan kirim bukti pembayaran?
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowConfirmDialog(false)}
                className="flex-1 px-4 py-3 rounded-xl font-semibold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
              >
                Belum
              </button>
              <button
                onClick={() => {
                  setShowConfirmDialog(false);
                  handleMarkPaid();
                }}
                className="flex-1 px-4 py-3 rounded-xl font-semibold bg-gradient-to-r from-green-600 to-green-700 text-white hover:from-green-700 hover:to-green-800 transition-all shadow-lg"
              >
                Sudah
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
