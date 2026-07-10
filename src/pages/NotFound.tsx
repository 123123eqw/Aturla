import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import { 
  Search, 
  Home, 
  ArrowRight, 
  Package, 
  MessageCircle,
  FileQuestion,
  Ghost
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Header, Footer, ScrollToTop } from "@/shared/components";
import ProductGridOptimized from "@/features/product/components/ProductGridOptimized";
import SEO from "@/shared/components/SEO";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  const suggestedLinks = [
    { icon: Package, label: "Nomor Virtual", href: "/nokos", desc: "Verifikasi OTP 180+ negara" },
    { icon: MessageCircle, label: "Apps Premium", href: "/products", desc: "Layanan digital lainnya" },
  ];

  return (
    <>
      <SEO 
        title="Halaman Tidak Ditemukan - 404" 
        description="Maaf, halaman yang Anda cari tidak tersedia. Jelajahi produk digital premium kami atau hubungi customer service."
        noIndex={true}
      />
      <Header />
      
      <main className="min-h-screen bg-gradient-to-b from-background to-muted/30">
        {/* Hero 404 Section */}
        <section className="pt-20 pb-12 px-4">
          <div className="container max-w-4xl mx-auto text-center">
            {/* Animated Ghost Icon */}
            <div className="relative inline-flex items-center justify-center mb-8">
              <div className="absolute inset-0 bg-gradient-to-r from-purple-500/20 to-blue-500/20 rounded-full blur-3xl animate-pulse" />
              <div className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 flex items-center justify-center shadow-2xl">
                <Ghost className="w-16 h-16 sm:w-20 sm:h-20 text-slate-400 animate-bounce" />
              </div>
              <div className="absolute -top-2 -right-2 w-8 h-8 bg-red-500 rounded-full flex items-center justify-center text-white text-sm font-bold shadow-lg">
                404
              </div>
            </div>

            {/* Main Content */}
            <h1 className="text-5xl sm:text-6xl font-bold mb-4 bg-gradient-to-r from-slate-900 via-slate-700 to-slate-900 dark:from-white dark:via-slate-300 dark:to-white bg-clip-text text-transparent">
              Oops!
            </h1>
            <p className="text-xl sm:text-2xl text-muted-foreground mb-2 font-medium">
              Halaman Tidak Ditemukan
            </p>
            <p className="text-sm sm:text-base text-muted-foreground/80 max-w-lg mx-auto mb-8">
              Sepertinya halaman yang Anda cari telah dihapus, dipindahkan, atau tidak pernah ada. 
              Jangan khawatir, kami punya banyak produk digital menarik untuk Anda!
            </p>

            {/* Search Box */}
            <div className="max-w-md mx-auto mb-8">
              <form action="/products" method="GET" className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <input
                  type="text"
                  name="search"
                  placeholder="Cari produk digital..."
                  className="w-full pl-12 pr-4 py-3 rounded-xl border border-input bg-background shadow-sm focus:ring-2 focus:ring-ring focus:border-ring transition-all"
                />
                <Button type="submit" size="sm" className="absolute right-2 top-1/2 -translate-y-1/2">
                  Cari
                </Button>
              </form>
            </div>

            {/* Quick Links */}
            <div className="flex flex-wrap justify-center gap-3 mb-12">
              {suggestedLinks.map((link) => (
                <Link
                  key={link.label}
                  to={link.href}
                  className="group flex items-center gap-3 px-5 py-3 rounded-xl bg-white dark:bg-slate-900 border border-border hover:border-primary/50 hover:shadow-md transition-all"
                >
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <link.icon className="w-5 h-5 text-primary" />
                  </div>
                  <div className="text-left">
                    <p className="font-semibold text-sm">{link.label}</p>
                    <p className="text-xs text-muted-foreground">{link.desc}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-1 transition-transform" />
                </Link>
              ))}
            </div>

            {/* Decorative Divider */}
            <div className="flex items-center gap-4 max-w-xs mx-auto">
              <div className="flex-1 h-px bg-gradient-to-r from-transparent via-border to-transparent" />
              <FileQuestion className="w-5 h-5 text-muted-foreground" />
              <div className="flex-1 h-px bg-gradient-to-r from-transparent via-border to-transparent" />
            </div>
          </div>
        </section>

        {/* Products Section */}
        <section className="py-12 px-4">
          <div className="container mx-auto">
            <div className="text-center mb-8">
              <h2 className="text-2xl sm:text-3xl font-bold mb-2">
                Produk <span className="text-primary">Populer</span>
              </h2>
              <p className="text-muted-foreground max-w-md mx-auto">
                Jelajahi koleksi produk digital premium kami yang siap digunakan seketika
              </p>
            </div>
            
            <ProductGridOptimized 
              showLoadMore={false}
              hideHeader={true}
            />

            {/* View All CTA */}
            <div className="text-center mt-10">
              <Link to="/products">
                <Button size="lg" className="gap-2">
                  Lihat Semua Produk
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Help Section */}
        <section className="py-12 px-4 bg-muted/50">
          <div className="container max-w-2xl mx-auto text-center">
            <h3 className="text-xl font-semibold mb-3">Masih butuh bantuan?</h3>
            <p className="text-muted-foreground mb-6">
              Tim support kami siap membantu Anda 24/7. Hubungi kami via WhatsApp untuk respons cepat.
            </p>
            <a 
              href="https://wa.me/6285830277488" 
              target="_blank" 
              rel="noopener noreferrer"
            >
              <Button variant="outline" size="lg" className="gap-2">
                <MessageCircle className="w-5 h-5 text-green-500" />
                Chat WhatsApp
              </Button>
            </a>
          </div>
        </section>
      </main>
      
      <Footer />
      <ScrollToTop />
    </>
  );
};

export default NotFound;
