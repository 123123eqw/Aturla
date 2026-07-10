import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Header, Footer } from "@/shared/components";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  Sparkles,
  Star,
  ShoppingCart,
  ChevronRight,
  Clock,
  ArrowRight,
  Zap,
  TrendingUp,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

const BASE_URL = 'https://zuxop.com';

const newArrivalsSchema = {
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'Produk Baru — New Arrivals Digital Zuxop',
  description: 'Produk digital terbaru di Zuxop. Apps Premium, Top Up Game, dan Nokos terbaru dengan harga terjangkau.',
  url: `${BASE_URL}/new-arrivals`,
  provider: { '@type': 'Organization', '@id': `${BASE_URL}/#organization`, name: 'Zuxop' },
};

export default function NewArrivalsPage() {
  const [selectedPeriod, setSelectedPeriod] = useState<"week" | "month" | "all">("week");

  useEffect(() => { window.scrollTo(0, 0); }, []);

  // Fetch new products from Supabase
  const { data: products = [], isLoading } = useQuery({
    queryKey: ['new-arrivals', selectedPeriod],
    queryFn: async () => {
      // Fetch products
      let query = supabase
        .from('products')
        .select('id, name, slug, category, image, created_at, product_variants(price, original_price)')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(20);

      if (selectedPeriod === 'week') {
        const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
        query = query.gte('created_at', weekAgo);
      } else if (selectedPeriod === 'month') {
        const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
        query = query.gte('created_at', monthAgo);
      }

      const { data: productsData } = await query;

      const mappedProducts = (productsData || []).map((p: any) => {
        const variants = p.product_variants || [];
        const minPrice = variants.length > 0 ? Math.min(...variants.map((v: any) => v.price)) : 0;
        const maxOriginal = variants.length > 0 ? Math.max(...variants.map((v: any) => v.original_price || v.price)) : 0;
        return {
          id: p.id,
          name: p.name,
          slug: p.slug,
          category: p.category,
          imageUrl: p.image,
          price: minPrice,
          originalPrice: maxOriginal,
          createdAt: p.created_at,
          type: 'product' as const,
        };
      });

      // Sort by created_at
      mappedProducts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return mappedProducts;
    },
    staleTime: 1000 * 60 * 5,
  });

  const getTimeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours < 1) return 'Baru saja';
    if (hours < 24) return `${hours} jam lalu`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days} hari lalu`;
    return `${Math.floor(days / 7)} minggu lalu`;
  };

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Produk Baru Zuxop Store",
    description: "Produk digital terbaru di Zuxop Store. Selalu update dengan produk premium terkini.",
    numberOfItems: products.length,
    itemListElement: products.slice(0, 10).map((product, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "Product",
        name: product.name,
        url: `https://zuxop.com/product/${product.slug}`,
        offers: { "@type": "Offer", priceCurrency: "IDR", price: product.price },
      },
    })),
  };

  const breadcrumbData = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://zuxop.com/" },
      { "@type": "ListItem", position: 2, name: "New Arrivals", item: "https://zuxop.com/new-arrivals" },
    ],
  };

  return (
    <>
      <Helmet>
        <title>Produk Baru — New Arrivals Digital Zuxop | Update Harian</title>
        <meta name="description" content="Produk digital terbaru di Zuxop. Netflix, Spotify, AI Tools, ChatGPT Plus, VPN, dan akun premium terbaru. Update setiap hari, harga termurah, garansi resmi." />
        <meta name="keywords" content="produk baru, new arrivals, akun premium terbaru, produk digital baru, update terbaru zuxop, chatgpt plus baru, netflix baru" />
        <link rel="canonical" href="https://zuxop.com/new-arrivals" />
        <link rel="alternate" hrefLang="id" href="https://zuxop.com/id/new-arrivals" />
        <link rel="alternate" hrefLang="x-default" href="https://zuxop.com/new-arrivals" />
        <meta property="og:title" content="Produk Baru — New Arrivals | Zuxop" />
        <meta property="og:description" content="Produk digital terbaru di Zuxop. Update harian, harga termurah, garansi resmi." />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://zuxop.com/new-arrivals" />
        <meta property="og:image" content="https://zuxop.com/og-image.webp" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@zuxopstore" />
        <script type="application/ld+json">{JSON.stringify(newArrivalsSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(structuredData)}</script>
        <script type="application/ld+json">{JSON.stringify(breadcrumbData)}</script>
      </Helmet>

      <Header />
      <main className="min-h-screen bg-gray-50/50 dark:bg-gray-950">
        {/* Breadcrumb */}
        <div className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
          <div className="container py-3">
            <nav className="flex items-center gap-2 text-sm text-muted-foreground">
              <Link to="/" className="hover:text-[#685AFF] transition-colors">Home</Link>
              <ChevronRight className="h-4 w-4" />
              <span className="text-foreground font-medium">New Arrivals</span>
            </nav>
          </div>
        </div>

        {/* Hero */}
        <section className="bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 py-12 lg:py-16">
          <div className="container text-center">
            <div className="flex items-center justify-center gap-2 mb-4">
              <Sparkles className="h-8 w-8 text-yellow-200" />
              <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white">Produk Terbaru</h1>
              <Zap className="h-8 w-8 text-yellow-200" />
            </div>
            <p className="text-emerald-100 text-lg max-w-2xl mx-auto">
              Selalu update dengan produk digital premium terkini. Jangan sampai ketinggalan!
            </p>
            <div className="flex justify-center gap-6 mt-6">
              <div className="text-center"><p className="text-2xl font-bold text-white">{products.length}+</p><p className="text-sm text-emerald-200">Produk Baru</p></div>
              <div className="text-center"><p className="text-2xl font-bold text-white">Daily</p><p className="text-sm text-emerald-200">Update</p></div>
              <div className="text-center"><p className="text-2xl font-bold text-white">-70%</p><p className="text-sm text-emerald-200">Hemat</p></div>
            </div>
          </div>
        </section>

        <div className="container py-8">
          {/* Period Filter */}
          <div className="flex gap-2 mb-8">
            {[
              { id: 'week' as const, label: 'Minggu Ini', icon: '🆕' },
              { id: 'month' as const, label: 'Bulan Ini', icon: '📅' },
              { id: 'all' as const, label: 'Semua', icon: '📦' },
            ].map((period) => (
              <button key={period.id} onClick={() => setSelectedPeriod(period.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full transition-all ${selectedPeriod === period.id ? "bg-[#685AFF] text-white" : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:border-[#685AFF]/50"}`}>
                <span>{period.icon}</span><span className="text-sm font-medium">{period.label}</span>
              </button>
            ))}
          </div>

          {/* Loading */}
          {isLoading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="p-4">
                    <div className="h-32 bg-gray-200 dark:bg-gray-700 rounded-xl mb-3" />
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded mb-2 w-3/4" />
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Product Grid */}
          {!isLoading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {products.map((product) => (
                <Link key={product.id} to={`/product/${product.slug}`}>
                  <Card className="h-full hover:shadow-lg hover:border-[#685AFF]/30 transition-all group overflow-hidden">
                    <CardContent className="p-4">
                      {/* New Badge */}
                      <div className="flex items-center justify-between mb-3">
                        <Badge className="text-xs bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                          <Sparkles className="h-3 w-3 mr-1" />NEW
                        </Badge>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="h-3 w-3" />{getTimeAgo(product.createdAt)}
                        </span>
                      </div>

                      {/* Product Image */}
                      <div className="h-32 bg-gray-50 dark:bg-gray-800/50 rounded-xl mb-3 flex items-center justify-center overflow-hidden group-hover:scale-105 transition-transform">
                        {product.imageUrl ? (
                          <img src={product.imageUrl} alt={product.name} className="h-full w-full object-cover rounded-xl" loading="lazy" />
                        ) : (
                          <Sparkles className="h-12 w-12 text-emerald-400" />
                        )}
                      </div>

                      {/* Product Info */}
                      <p className="text-xs text-muted-foreground mb-1 capitalize">{product.category}</p>
                      <h3 className="font-semibold text-sm mb-2 line-clamp-2 group-hover:text-[#685AFF] transition-colors">{product.name}</h3>
                      
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-lg font-bold text-[#685AFF]">Rp {product.price.toLocaleString()}</span>
                      </div>

                      {product.originalPrice > product.price && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground line-through">Rp {product.originalPrice.toLocaleString()}</span>
                          <Badge className="bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400 text-xs">
                            -{Math.round((1 - product.price / product.originalPrice) * 100)}%
                          </Badge>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}

          {/* Empty State */}
          {!isLoading && products.length === 0 && (
            <div className="text-center py-16">
              <Sparkles className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">Belum ada produk baru</h3>
              <p className="text-muted-foreground mb-4">Produk baru akan segera hadir. Stay tuned!</p>
              <Link to="/products">
                <Button variant="outline">Lihat Semua Produk</Button>
              </Link>
            </div>
          )}

          {/* CTA */}
          {products.length > 0 && (
            <div className="text-center mt-12">
              <Link to="/products">
                <Button size="lg" variant="outline" className="border-[#685AFF] text-[#685AFF] hover:bg-[#685AFF] hover:text-white">
                  Lihat Semua Produk <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </Link>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
