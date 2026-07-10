import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Header, Footer } from "@/shared/components";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import {
  Ticket,
  Percent,
  Gift,
  Tag,
  Clock,
  CheckCircle,
  ChevronRight,
  Copy,
  Sparkles,
  ArrowRight,
  Search,
  ShoppingCart,
} from "lucide-react";
import { useToast } from "@/shared/hooks";

// Voucher categories
const VOUCHER_CATEGORIES = [
  {
    id: "discount",
    name: "Diskon",
    icon: Percent,
    color: "bg-red-500",
    bgColor: "bg-red-50 dark:bg-red-950/30",
    borderColor: "border-red-200 dark:border-red-800",
    textColor: "text-red-600 dark:text-red-400",
  },
  {
    id: "cashback",
    name: "Cashback",
    icon: Gift,
    color: "bg-emerald-500",
    bgColor: "bg-emerald-50 dark:bg-emerald-950/30",
    borderColor: "border-emerald-200 dark:border-emerald-800",
    textColor: "text-emerald-600 dark:text-emerald-400",
  },
  {
    id: "bundle",
    name: "Bundle",
    icon: Tag,
    color: "bg-blue-500",
    bgColor: "bg-blue-50 dark:bg-blue-950/30",
    borderColor: "border-blue-200 dark:border-blue-800",
    textColor: "text-blue-600 dark:text-blue-400",
  },
  {
    id: "flash",
    name: "Flash Sale",
    icon: Clock,
    color: "bg-amber-500",
    bgColor: "bg-amber-50 dark:bg-amber-950/30",
    borderColor: "border-amber-200 dark:border-amber-800",
    textColor: "text-amber-600 dark:text-amber-400",
  },
];

// Active vouchers data
const ACTIVE_VOUCHERS = [
  {
    id: "WELCOME10",
    code: "WELCOME10",
    title: "Diskon New Member",
    description: "Diskon 10% untuk pembelian pertama",
    discount: "10%",
    minPurchase: 50000,
    maxDiscount: 25000,
    expiresAt: "31 Des 2026",
    usageLeft: 97,
    category: "discount",
    terms: ["Berlaku untuk user baru", "Min. pembelian Rp 50.000", "Maks. diskon Rp 25.000", "Berlaku untuk semua produk"],
    popular: true,
  },
  {
    id: "GAMEDISKON",
    code: "GAMEDISKON",
    title: "Diskon Top Up Game",
    description: "Diskon 5% untuk top up game",
    discount: "5%",
    minPurchase: 100000,
    maxDiscount: 50000,
    expiresAt: "31 Des 2026",
    usageLeft: 156,
    category: "discount",
    terms: ["Berlaku untuk semua game", "Min. pembelian Rp 100.000", "Maks. diskon Rp 50.000", "Tidak berlaku untuk game promo"],
    popular: false,
  },
  {
    id: "BUNDLE99",
    code: "BUNDLE99",
    title: "Bundle Hemat 3 Item",
    description: "Diskon 15% untuk pembelian 3 item atau lebih",
    discount: "15%",
    minPurchase: 150000,
    maxDiscount: 75000,
    expiresAt: "31 Agu 2026",
    usageLeft: 67,
    category: "bundle",
    terms: ["Min. 3 item dalam 1 transaksi", "Min. total Rp 150.000", "Maks. diskon Rp 75.000"],
    popular: true,
  },
  {
    id: "FLASH25",
    code: "FLASH25",
    title: "Flash Sale 25%",
    description: "Diskon 25% terbatas!",
    discount: "25%",
    minPurchase: 200000,
    maxDiscount: 100000,
    expiresAt: "2 jam lagi",
    usageLeft: 12,
    category: "flash",
    terms: ["Terbatas 50 voucher/hari", "Min. pembelian Rp 200.000", "Maks. diskon Rp 100.000", "Berlaku jam 12-14 WIB"],
    popular: true,
  },
];

// How to use steps
const HOW_TO_USE = [
  { step: "1", title: "Pilih Voucher", description: "Pilih voucher yang ingin digunakan" },
  { step: "2", title: "Copy Kode", description: "Salin kode voucher dengan klik tombol" },
  { step: "3", title: "Checkout", description: "Masukkan kode saat checkout" },
  { step: "4", title: "Hemat!", description: "Diskon otomatis diterapkan" },
];

export default function VoucherPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Filter vouchers
  const filteredVouchers = ACTIVE_VOUCHERS.filter((voucher) => {
    const matchesSearch = voucher.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         voucher.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory ? voucher.category === selectedCategory : true;
    return matchesSearch && matchesCategory;
  });

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast({
      title: "Kode disalin!",
      description: `Voucher ${code} telah disalin ke clipboard`,
    });
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleUseVoucher = (code: string) => {
    navigate(`/products?voucher=${code}`);
  };

  // JSON-LD structured data
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Offer",
    name: "Voucher & Promo Zuxop Store",
    description: "Dapatkan diskon, cashback, dan promo menarik untuk pembelian top up game dan produk digital lainnya.",
    url: "https://zuxop.com/voucher",
    seller: {
      "@type": "Organization",
      name: "Zuxop Store",
    },
  };

  return (
    <>
      <Helmet>
        <title>Voucher & Promo Diskon | Zuxop Store</title>
        <meta name="description" content="Dapatkan voucher diskon, cashback, dan promo menarik untuk pembelian top up game dan produk digital. Hemat hingga 25% dengan kode voucher!" />
        <meta name="keywords" content="voucher zuxop, cashback, kode voucher, diskon game, promo top up" />
        <link rel="canonical" href="https://zuxop.com/voucher" />
        
        <meta property="og:title" content="Voucher & Promo Diskon | Zuxop Store" />
        <meta property="og:description" content="Dapatkan diskon hingga 25% dengan voucher Zuxop. Promo top up game dan produk digital!" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://zuxop.com/voucher" />
        
        <script type="application/ld+json">
          {JSON.stringify(structuredData)}
        </script>
      </Helmet>

      <Header />

      <main className="min-h-screen bg-gray-50/50 dark:bg-gray-950">
        {/* Breadcrumb */}
        <div className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
          <div className="container py-3">
            <nav className="flex items-center gap-2 text-sm text-muted-foreground">
              <Link to="/" className="hover:text-[#685AFF] transition-colors">Home</Link>
              <ChevronRight className="h-4 w-4" />
              <span className="text-foreground font-medium">Voucher & Promo</span>
            </nav>
          </div>
        </div>

        {/* Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-br from-[#685AFF] via-violet-600 to-purple-700 py-16 lg:py-24">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PGNpcmNsZSBjeD0iMzAiIGN5PSIzMCIgcj0iMiIvPjwvZz48L2c+PC9zdmc+')] opacity-50" />
          <div className="container relative z-10">
            <div className="max-w-3xl mx-auto text-center">
              <Badge className="mb-4 bg-white/20 text-white border-white/30 backdrop-blur-sm">
                <Sparkles className="h-3 w-3 mr-1" />
                Promo Aktif
              </Badge>
              <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-4">
                Voucher & <span className="text-violet-200">Promo</span>
              </h1>
              <p className="text-violet-100 text-lg mb-8 max-w-xl mx-auto">
                Dapatkan diskon, cashback, dan promo menarik untuk pembelian top up game dan produk digital lainnya.
              </p>
              
              {/* Search Bar */}
              <div className="max-w-md mx-auto">
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <Input
                    type="text"
                    placeholder="Cari voucher..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-12 h-14 bg-white/10 backdrop-blur-md border-white/20 text-white placeholder:text-white/60"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Category Filter */}
        <section className="py-8 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
          <div className="container">
            <div className="flex flex-wrap justify-center gap-3">
              <button
                onClick={() => setSelectedCategory(null)}
                className={`px-5 py-2.5 rounded-full font-medium transition-all ${
                  selectedCategory === null
                    ? "bg-[#685AFF] text-white"
                    : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
                }`}
              >
                Semua
              </button>
              {VOUCHER_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-5 py-2.5 rounded-full font-medium transition-all flex items-center gap-2 ${
                    selectedCategory === cat.id
                      ? `${cat.bgColor} ${cat.textColor} ring-2 ring-offset-1 ${cat.borderColor}`
                      : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
                  }`}
                >
                  <cat.icon className="h-4 w-4" />
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Vouchers Grid */}
        <section className="py-12 lg:py-16">
          <div className="container">
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredVouchers.map((voucher) => {
                const category = VOUCHER_CATEGORIES.find(c => c.id === voucher.category);
                return (
                  <Card 
                    key={voucher.id} 
                    className={`group relative overflow-hidden border-2 transition-all hover:shadow-xl hover:-translate-y-1 ${
                      category?.borderColor || "border-gray-200 dark:border-gray-800"
                    }`}
                  >
                    {/* Popular Badge */}
                    {voucher.popular && (
                      <div className="absolute top-0 right-0">
                        <div className="bg-gradient-to-br from-amber-400 to-orange-500 text-white text-xs font-bold px-4 py-1 rounded-bl-xl">
                          POPULER
                        </div>
                      </div>
                    )}

                    <CardContent className="p-6">
                      {/* Header */}
                      <div className="flex items-start gap-4 mb-4">
                        <div className={`w-14 h-14 rounded-xl ${category?.color || "bg-gray-500"} flex items-center justify-center flex-shrink-0`}>
                          <Ticket className="h-7 w-7 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold text-lg text-gray-900 dark:text-white truncate">
                            {voucher.title}
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            {voucher.description}
                          </p>
                        </div>
                      </div>

                      {/* Discount Badge */}
                      <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg ${category?.bgColor} ${category?.textColor} mb-4`}>
                        <Percent className="h-4 w-4" />
                        <span className="font-bold text-lg">{voucher.discount}</span>
                      </div>

                      {/* Code */}
                      <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-3 mb-4 flex items-center justify-between">
                        <code className="text-lg font-mono font-bold text-[#685AFF]">
                          {voucher.code}
                        </code>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleCopyCode(voucher.code)}
                          className="flex-shrink-0"
                        >
                          {copiedCode === voucher.code ? (
                            <CheckCircle className="h-4 w-4 text-emerald-500" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </Button>
                      </div>

                      {/* Info */}
                      <div className="space-y-2 text-sm mb-4">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Min. Pembelian</span>
                          <span className="font-medium">Rp {voucher.minPurchase.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Berlaku Sampai</span>
                          <span className="font-medium">{voucher.expiresAt}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Sisa Kuota</span>
                          <span className={`font-medium ${voucher.usageLeft < 20 ? "text-red-500" : "text-emerald-500"}`}>
                            {voucher.usageLeft} voucher
                          </span>
                        </div>
                      </div>

                      {/* Terms */}
                      <div className="border-t pt-4">
                        <p className="text-xs text-muted-foreground mb-2">Syarat & Ketentuan:</p>
                        <ul className="space-y-1">
                          {voucher.terms.slice(0, 2).map((term, idx) => (
                            <li key={idx} className="text-xs text-muted-foreground flex items-start gap-1">
                              <span className="text-[#685AFF]">•</span>
                              {term}
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* CTA */}
                      <Button
                        className="w-full mt-4 bg-[#685AFF] hover:bg-[#574AE2]"
                        onClick={() => handleUseVoucher(voucher.code)}
                      >
                        <ShoppingCart className="h-4 w-4 mr-2" />
                        Gunakan Voucher
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {filteredVouchers.length === 0 && (
              <div className="text-center py-12">
                <Ticket className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                  Tidak ada voucher ditemukan
                </h3>
                <p className="text-muted-foreground">
                  Coba ubah kata kunci pencarian atau kategori
                </p>
              </div>
            )}
          </div>
        </section>

        {/* How to Use */}
        <section className="py-12 lg:py-16 bg-white dark:bg-gray-900">
          <div className="container">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-4">
                Cara <span className="text-[#685AFF]">Menggunakan</span> Voucher
              </h2>
              <p className="text-muted-foreground">
                Ikuti langkah-langkah sederhana ini untuk mendapatkan diskon
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-4xl mx-auto">
              {HOW_TO_USE.map((item, idx) => (
                <div key={idx} className="text-center">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#685AFF] to-violet-600 flex items-center justify-center mx-auto mb-4 shadow-lg">
                    <span className="text-white text-xl font-bold">{item.step}</span>
                  </div>
                  <h3 className="font-semibold text-gray-900 dark:text-white mb-2">{item.title}</h3>
                  <p className="text-sm text-muted-foreground">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-12 lg:py-16">
          <div className="container">
            <div className="max-w-4xl mx-auto">
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#685AFF] via-violet-600 to-purple-700 p-8 md:p-12 text-center">
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2 blur-2xl" />

                <div className="relative z-10">
                  <h2 className="text-2xl md:text-3xl font-bold text-white mb-4">
                    Siap Berhemat?
                  </h2>
                  <p className="text-violet-100 max-w-xl mx-auto mb-8">
                    Jelajahi produk kami dan gunakan voucher untuk mendapatkan diskon terbaik
                  </p>

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                    <Link
                      to="/products"
                      className="inline-flex items-center gap-2 px-8 py-4 bg-white text-[#685AFF] rounded-xl font-semibold hover:bg-violet-50 transition-all shadow-lg"
                    >
                      <ShoppingCart className="h-5 w-5" />
                      Lihat Produk
                      <ArrowRight className="h-5 w-5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
