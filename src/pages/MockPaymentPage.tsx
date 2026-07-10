import { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { CheckCircle, XCircle, Clock, CreditCard, Loader2 } from 'lucide-react';
import { PaymentService } from '@/services/payment.service';
import { formatPrice } from '@/data/products';
import { toast } from 'sonner';

/**
 * Mock Payment Page
 * Simulates a payment gateway for testing without real iPaymu.
 * URL: /mock-payment?order=<orderId>&amount=<amount>&ref=<ref>
 */
export default function MockPaymentPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState<'pending' | 'success' | 'failed' | null>(null);

  const orderId = searchParams.get('order') || '';
  const amount = Number(searchParams.get('amount') || 0);
  const ref = searchParams.get('ref') || '';

  const handlePayment = async (action: 'success' | 'fail') => {
    setProcessing(true);
    try {
      if (action === 'success') {
        const result = await PaymentService.mockSuccess(orderId);
        if (result.success) {
          setStatus('success');
          toast.success('Pembayaran berhasil!');
        } else {
          toast.error(result.error || 'Gagal memproses pembayaran');
        }
      } else {
        const result = await PaymentService.mockFailure(orderId);
        if (result.success) {
          setStatus('failed');
          toast.error('Pembayaran dibatalkan');
        }
      }
    } catch (err) {
      toast.error('Error processing payment');
    } finally {
      setProcessing(false);
    }
  };

  // Success state
  if (status === 'success') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-emerald-50 dark:from-slate-950 dark:to-slate-900 p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl shadow-xl p-8 text-center">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
            <CheckCircle className="w-10 h-10 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-foreground mb-2">Pembayaran Berhasil!</h2>
          <p className="text-muted-foreground mb-6">Order Anda telah dibayar dan sedang diproses.</p>
          <button
            onClick={() => navigate(-1)}
            className="w-full py-3 px-6 rounded-xl bg-green-600 text-white font-semibold hover:bg-green-700 transition-colors"
          >
            Kembali ke Invoice
          </button>
        </div>
      </div>
    );
  }

  // Failed state
  if (status === 'failed') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 to-orange-50 dark:from-slate-950 dark:to-slate-900 p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl shadow-xl p-8 text-center">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
            <XCircle className="w-10 h-10 text-red-600" />
          </div>
          <h2 className="text-2xl font-bold text-foreground mb-2">Pembayaran Gagal</h2>
          <p className="text-muted-foreground mb-6">Pembayaran dibatalkan atau gagal diproses.</p>
          <button
            onClick={() => navigate(-1)}
            className="w-full py-3 px-6 rounded-xl bg-red-600 text-white font-semibold hover:bg-red-700 transition-colors"
          >
            Kembali
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>Mock Payment Gateway - Zuxop</title>
      </Helmet>
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-violet-50 to-indigo-50 dark:from-slate-950 dark:to-slate-900 p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl shadow-xl overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-violet-600 to-indigo-600 p-6 text-white text-center">
            <CreditCard className="w-10 h-10 mx-auto mb-3" />
            <h1 className="text-xl font-bold">Mock Payment Gateway</h1>
            <p className="text-violet-200 text-sm mt-1">Simulasi pembayaran untuk testing</p>
          </div>

          {/* Payment Details */}
          <div className="p-6 space-y-4">
            <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Order ID</span>
                <span className="font-mono text-xs text-foreground">{orderId.slice(0, 8)}...</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Reference</span>
                <span className="font-mono text-xs text-foreground">{ref}</span>
              </div>
              <div className="border-t border-border pt-3 flex justify-between">
                <span className="font-semibold text-foreground">Total</span>
                <span className="text-xl font-bold text-violet-600">{formatPrice(amount)}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 dark:bg-amber-900/20 p-3 rounded-lg">
              <Clock className="w-4 h-4 shrink-0" />
              <span>Ini adalah halaman simulasi. Klik tombol di bawah untuk simulasi pembayaran.</span>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3 pt-2">
              <button
                onClick={() => handlePayment('success')}
                disabled={processing}
                className="w-full py-4 px-6 rounded-xl bg-gradient-to-r from-green-600 to-emerald-600 text-white font-bold text-lg hover:shadow-lg hover:shadow-green-500/25 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {processing ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
                Bayar Sekarang (Simulasi Sukses)
              </button>

              <button
                onClick={() => handlePayment('fail')}
                disabled={processing}
                className="w-full py-3 px-6 rounded-xl border-2 border-red-200 dark:border-red-800 text-red-600 font-semibold hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {processing ? <Loader2 className="w-5 h-5 animate-spin" /> : <XCircle className="w-5 h-5" />}
                Batalkan (Simulasi Gagal)
              </button>
            </div>
          </div>

          {/* Footer */}
          <div className="border-t border-border p-4 text-center">
            <p className="text-xs text-muted-foreground">
              🔒 Mock Gateway — Tidak ada transaksi nyata yang dilakukan
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
