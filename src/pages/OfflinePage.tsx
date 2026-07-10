import { WifiOff, RefreshCw, Home } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

export default function OfflinePage() {
  const handleRetry = () => {
    window.location.reload();
  };

  return (
    <>
      <Helmet>
        <title>Offline | Zuxop Store</title>
        <meta name="description" content="Anda sedang offline. Periksa koneksi internet Anda." />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
      {/* Offline Icon */}
      <div className="w-24 h-24 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-6">
        <WifiOff className="w-12 h-12 text-slate-400" />
      </div>

      {/* Title */}
      <h1 className="text-2xl font-bold text-foreground mb-2">
        Anda Sedang Offline
      </h1>

      {/* Description */}
      <p className="text-muted-foreground max-w-md mb-8">
        Sepertinya koneksi internet Anda terputus. Periksa koneksi Anda dan coba lagi.
      </p>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={handleRetry}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-colors"
        >
          <RefreshCw className="w-5 h-5" />
          Coba Lagi
        </button>

        <Link
          to="/"
          className="inline-flex items-center justify-center gap-2 px-6 py-3 border border-border rounded-xl font-semibold text-foreground hover:bg-secondary transition-colors"
        >
          <Home className="w-5 h-5" />
          Ke Beranda
        </Link>
      </div>

      {/* Cached Content Notice */}
      <div className="mt-12 p-4 bg-blue-50 dark:bg-blue-500/10 rounded-xl max-w-md">
        <p className="text-sm text-blue-700 dark:text-blue-300">
          💡 Beberapa halaman yang pernah Anda kunjungi mungkin masih tersedia secara offline.
        </p>
      </div>

      {/* Brand */}
      <div className="mt-12 text-sm text-muted-foreground">
        <span className="font-semibold text-primary">ZUXOP</span> STORE
      </div>
    </div>
    </>
  );
}
