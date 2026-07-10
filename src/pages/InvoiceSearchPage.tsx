import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Search, FileText, ArrowRight, AlertCircle, Home, Clock, CheckCircle, Package, Receipt } from 'lucide-react';
import { Header, Footer } from '@/shared/components';

export default function InvoiceSearchPage() {
  const [invoiceCode, setInvoiceCode] = useState('');
  const [error, setError] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const navigate = useNavigate();

  const validateInvoiceCode = (code: string): boolean => {
    // Must start with ZXP and have minimum 9 characters (ZXP + 6)
    const trimmedCode = code.trim().toUpperCase();
    
    if (!trimmedCode) {
      setError('Masukkan kode invoice');
      return false;
    }
    
    if (!trimmedCode.startsWith('ZXP')) {
      setError('Kode invoice harus diawali dengan "ZXP"');
      return false;
    }
    
    if (trimmedCode.length < 9) {
      setError('Kode invoice minimal 9 karakter (contoh: ZXPAB1234)');
      return false;
    }
    
    setError('');
    return true;
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    
    const trimmedCode = invoiceCode.trim().toUpperCase();
    
    if (!validateInvoiceCode(trimmedCode)) {
      return;
    }

    setIsSearching(true);
    
    // Small delay for UX feedback
    setTimeout(() => {
      navigate(`/invoice/${trimmedCode}`);
    }, 300);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.toUpperCase();
    setInvoiceCode(value);
    if (error) {
      setError('');
    }
  };

  return (
    <>
      <Helmet>
        <title>Cek Invoice & Status Transaksi | Zuxop</title>
        <meta name="description" content="Cek status invoice dan transaksi Anda di Zuxop. Lacak pesanan digital, cek pembayaran, dan lihat riwayat pembelian dengan mudah." />
        <meta name="keywords" content="cek invoice, cek transaksi, status pesanan, lacak order, zuxop, invoice digital" />
        <meta name="robots" content="noindex, follow" />
        <link rel="canonical" href="https://zuxop.com/invoice" />
        {/* Open Graph */}
        <meta property="og:title" content="Cek Invoice & Status Transaksi | Zuxop" />
        <meta property="og:description" content="Cek status invoice dan transaksi Anda di Zuxop." />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://zuxop.com/invoice" />
        <meta property="og:site_name" content="Zuxop" />
        <meta property="og:image" content="https://zuxop.com/og-image.webp" />
        {/* Twitter Card */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@zuxopstore" />
        <meta name="twitter:title" content="Cek Invoice | Zuxop" />
        <meta name="twitter:description" content="Cek status invoice dan transaksi Anda di Zuxop." />
        <meta name="twitter:image" content="https://zuxop.com/og-image.webp" />
        {/* Structured Data */}
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebPage",
            "name": "Cek Invoice & Status Transaksi",
            "description": "Cek status invoice dan transaksi di Zuxop",
            "url": "https://zuxop.com/invoice",
            "provider": {
              "@type": "Organization",
              "name": "Zuxop Store",
              "url": "https://zuxop.store"
            }
          })}
        </script>
      </Helmet>

      <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-50 via-white to-blue-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
        <Header />
        
        <main className="flex-1 container mx-auto px-4 pt-24 pb-12">
          {/* Hero Section */}
          <div className="text-center max-w-2xl mx-auto mb-8 animate-fade-in">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
              <Receipt className="w-4 h-4" />
              <span>Lacak Pesanan Anda</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-3">
              Cek Invoice & Transaksi
            </h1>
            <p className="text-muted-foreground">
              Masukkan kode invoice untuk melihat status pesanan dan detail transaksi Anda
            </p>
          </div>

          {/* Features */}
          <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto mb-8">
            <div className="bg-card/50 backdrop-blur-sm rounded-xl p-4 text-center border border-border/50 hover:bg-card/70 transition-colors">
              <div className="w-10 h-10 mx-auto mb-2 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <Clock className="w-5 h-5 text-blue-500" />
              </div>
              <p className="text-xs font-medium text-foreground">Real-time Status</p>
            </div>
            <div className="bg-card/50 backdrop-blur-sm rounded-xl p-4 text-center border border-border/50 hover:bg-card/70 transition-colors">
              <div className="w-10 h-10 mx-auto mb-2 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-emerald-500" />
              </div>
              <p className="text-xs font-medium text-foreground">Konfirmasi Cepat</p>
            </div>
            <div className="bg-card/50 backdrop-blur-sm rounded-xl p-4 text-center border border-border/50 hover:bg-card/70 transition-colors">
              <div className="w-10 h-10 mx-auto mb-2 rounded-lg bg-violet-500/10 flex items-center justify-center">
                <Package className="w-5 h-5 text-violet-500" />
              </div>
              <p className="text-xs font-medium text-foreground">Tracking Detail</p>
            </div>
          </div>

          {/* Search Card */}
          <div className="w-full max-w-md mx-auto">
            {/* Card */}
            <div className="bg-card/80 backdrop-blur-sm rounded-2xl border border-border/50 shadow-2xl shadow-primary/5 overflow-hidden animate-scale-in">
              {/* Header */}
              <div className="bg-gradient-to-br from-primary via-primary/90 to-violet-600 p-6 text-center relative overflow-hidden">
                {/* Decorative elements */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2" />

                <div className="relative z-10">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center shadow-lg">
                    <FileText className="w-8 h-8 text-white" />
                  </div>
                  <h2 className="text-2xl font-bold text-white">Cek Invoice</h2>
                  <p className="text-white/80 text-sm mt-2">
                    Lacak status pesanan Anda dengan mudah
                  </p>
                </div>
              </div>

              {/* Form */}
              <form onSubmit={handleSearch} className="p-6 space-y-5">
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-foreground mb-2">
                    <Receipt className="w-4 h-4 text-primary" />
                    Kode Invoice
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={invoiceCode}
                      onChange={handleInputChange}
                      placeholder="Contoh: ZXPAB1234"
                      className={`w-full px-4 py-4 pl-12 rounded-xl border-2 ${
                        error
                          ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20'
                          : 'border-border focus:border-primary focus:ring-primary/20'
                      } bg-background/50 focus:ring-4 outline-none transition-all placeholder:text-muted-foreground/60 uppercase font-mono text-lg tracking-wider shadow-inner`}
                      autoFocus
                    />
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  </div>
                  
                  {error && (
                    <div className="flex items-center gap-2 mt-2 text-red-500 text-sm">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSearching || !invoiceCode.trim()}
                  className="w-full bg-gradient-to-r from-primary via-primary to-violet-600 text-white py-4 rounded-xl font-semibold hover:shadow-xl hover:shadow-primary/30 transition-all duration-300 hover:-translate-y-0.5 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 active:scale-[0.98]"
                >
                  {isSearching ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Mencari...
                    </>
                  ) : (
                    <>
                      <Search className="w-5 h-5" />
                      Cek Invoice
                    </>
                  )}
                </button>
              </form>

              {/* Info */}
              <div className="px-6 pb-6">
                <div className="bg-gradient-to-br from-muted/50 to-muted/30 rounded-xl p-4 border border-border/50">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center">
                      <AlertCircle className="w-3.5 h-3.5 text-primary" />
                    </div>
                    <h3 className="font-medium text-foreground text-sm">Format Kode Invoice</h3>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-background/80 rounded-lg p-2 text-center">
                      <p className="text-[10px] text-muted-foreground mb-1">Prefix</p>
                      <p className="font-mono font-bold text-primary text-sm">ZXP</p>
                    </div>
                    <div className="bg-background/80 rounded-lg p-2 text-center">
                      <p className="text-[10px] text-muted-foreground mb-1">Kode Unik</p>
                      <p className="font-mono font-bold text-foreground text-sm">6 Digit</p>
                    </div>
                    <div className="bg-background/80 rounded-lg p-2 text-center">
                      <p className="text-[10px] text-muted-foreground mb-1">Contoh</p>
                      <p className="font-mono font-bold text-primary text-sm">ZXP12AB</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Back to Home */}
              <div className="border-t border-border/50 p-4 bg-muted/20">
                <Link
                  to="/"
                  className="w-full flex items-center justify-center gap-2 text-muted-foreground hover:text-foreground transition-colors py-2 rounded-lg hover:bg-muted/50"
                >
                  <Home className="w-4 h-4" />
                  Kembali ke Beranda
                </Link>
              </div>
            </div>

            {/* Additional Help */}
            <div className="text-center mt-6 space-y-2 animate-fade-in-delay">
              <p className="text-sm text-muted-foreground">
                Tidak menemukan kode invoice?
              </p>
              <a
                href="https://wa.me/6285830277488"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-primary hover:text-primary/80 font-medium transition-colors"
              >
                Hubungi Customer Service
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>
        </main>

        <Footer />
      </div>
    </>
  );
}
