import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Header, Footer } from "@/shared/components";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  TrendingUp,
  Star,
  ShoppingCart,
  ChevronRight,
  Flame,
  Crown,
  Award,
  ArrowRight,
  Filter,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

const CATEGORIES = [
  { id: "all", name: "Semua", icon: "🔥" },
  { id: "streaming", name: "Streaming", icon: "📺" },
  { id: "productivity", name: "Produktivitas", icon: "💼" },
  { id: "gaming", name: "Gaming", icon: "🎮" },
  { id: "vpn", name: "VPN & Security", icon: "🔒" },
  { id: "education", name: "Edukasi", icon: "📚" },
];

const MOCK_BESTSELLERS = [
  { id: "1", name: "Netflix Premium 4K", slug: "netflix-premium", category: "streaming", price: 45000, originalPrice: 186000, sold: 12500, rating: 4.9, image: "🎬", badge: "🏆 #1 Best Seller" },
  { id: "2", name: "Spotify Premium Family", slug: "spotify-premium-family", category: "streaming", price: 25000, originalPrice: 79900, sold: 9800, rating: 4.8, image: "🎵", badge: "🔥 Hot" },
  { id: "3", name: "Canva Pro Lifetime", slug: "canva-pro", category: "productivity", price: 35000, originalPrice: 150000, sold: 8200, rating: 4.9, image: "🎨", badge: "⭐ Top Rated" },
  { id: "4", name: "ChatGPT Plus", slug: "chatgpt-plus", category: "productivity", price: 85000, originalPrice: 320000, sold: 7500, rating: 4.7, image: "🤖", badge: "🆕 Trending" },
  { id: "5", name: "NordVPN 2 Tahun", slug: "nordvpn-2year", category: "vpn", price: 55000, originalPrice: 250000, sold: 6300, rating: 4.8, image: "🔐", badge: "" },
  { id: "6", name: "Disney+ Hotstar", slug: "disney-hotstar", category: "streaming", price: 28000, originalPrice: 49000, sold: 5900, rating: 4.6, image: "✨", badge: "" },
  { id: "7", name: "YouTube Premium", slug: "youtube-premium", category: "streaming", price: 22000, originalPrice: 79000, sold: 5500, rating: 4.7, image: "▶️", badge: "" },
  { id: "8", name: "Microsoft 365", slug: "microsoft-365", category: "productivity", price: 45000, originalPrice: 200000, sold: 5200, rating: 4.8, image: "📊", badge: "" },
  { id: "9", name: "Grammarly Premium", slug: "grammarly-premium", category: "education", price: 35000, originalPrice: 180000, sold: 4800, rating: 4.7, image: "✍️", badge: "" },
  { id: "10", name: "Mobile Legends Diamonds", slug: "ml-diamonds", category: "gaming", price: 15000, originalPrice: 15000, sold: 15000, rating: 4.9, image: "💎", badge: "🏆 Terlaris" },
  { id: "11", name: "Zoom Pro 1 Bulan", slug: "zoom-pro", category: "productivity", price: 40000, originalPrice: 150000, sold: 4200, rating: 4.6, image: "📹", badge: "" },
  { id: "12", name: "Duolingo Plus", slug: "duolingo-plus", category: "education", price: 25000, originalPrice: 120000, sold: 3800, rating: 4.5, image: "🦉", badge: "" },
];

export default function BestSellersPage() {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [sortBy, setSortBy] = useState<"sold" | "rating" | "price">("sold");

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const filteredProducts = MOCK_BESTSELLERS
    .filter(p => selectedCategory === "all" || p.category === selectedCategory)
    .sort((a, b) => {
      if (sortBy === "sold") return b.sold - a.sold;
      if (sortBy === "rating") return b.rating - a.rating;
      return a.price - b.price;
    });

  // ItemList JSON-LD — links only.
  // We deliberately do NOT emit `aggregateRating` here because the underlying
  // `MOCK_BESTSELLERS` numbers are placeholders, not real review data.
  // Emitting fake ratings would violate Google's structured-data policy
  // ("Reviews can include only ratings from actual customers"). When real
  // review data is wired up, the rating block can be re-added per item.
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Produk Terlaris Zuxop Store",
    description: "Daftar produk digital terlaris di Zuxop Store. Netflix, Spotify, Canva, ChatGPT dan lainnya.",
    numberOfItems: filteredProducts.length,
    url: "https://zuxop.com/best-sellers",
    itemListElement: filteredProducts.slice(0, 10).map((product, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "Product",
        name: product.name,
        url: `https://zuxop.com/product/${product.slug}`,
        brand: { "@type": "Brand", name: "Zuxop" },
        offers: {
          "@type": "Offer",
          priceCurrency: "IDR",
          price: product.price,
          availability: "https://schema.org/InStock",
          seller: { "@type": "Organization", name: "Zuxop", url: "https://zuxop.com" },
        },
      },
    })),
  };

  const breadcrumbData = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://zuxop.com/" },
      { "@type": "ListItem", position: 2, name: "Best Sellers", item: "https://zuxop.com/best-sellers" },
    ],
  };

  // CollectionPage schema for AI understanding
  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Produk Digital Terlaris — Zuxop Best Sellers",
    description: "Koleksi produk digital terlaris di Zuxop. Apps Premium, Top Up Game, dan Nokos dengan rating tertinggi dan penjualan terbanyak.",
    url: "https://zuxop.com/best-sellers",
    provider: { "@type": "Organization", "@id": "https://zuxop.com/#organization", name: "Zuxop" },
    about: {
      "@type": "Thing",
      name: "Produk Digital Premium",
      description: "Netflix, Spotify, ChatGPT Plus, Canva Pro, Mobile Legends Diamond, dan 50+ produk digital terlaris",
    },
    mainEntity: structuredData,
  };

  return (
    <>
      <Helmet>
        <title>Produk Terlaris | Best Sellers Akun Premium Murah | Zuxop Store</title>
        <meta name="description" content="Produk digital terlaris di Zuxop Store. Netflix, Spotify, Canva Pro, ChatGPT Plus dengan harga termurah. Rating 4.9/5, sudah terjual 50.000+ akun." />
        <meta name="keywords" content="produk terlaris, best seller akun premium, netflix murah, spotify murah, canva pro murah, akun premium terlaris, chatgpt plus murah, diamond ml terlaris" />
        <link rel="canonical" href="https://zuxop.com/best-sellers" />
        <link rel="alternate" hrefLang="id" href="https://zuxop.com/id/best-sellers" />
        <link rel="alternate" hrefLang="en" href="https://zuxop.com/en/best-sellers" />
        <link rel="alternate" hrefLang="x-default" href="https://zuxop.com/best-sellers" />
        <meta property="og:title" content="Produk Terlaris | Best Sellers | Zuxop Store" />
        <meta property="og:description" content="Produk digital terlaris di Zuxop. Netflix, Spotify, Canva Pro, ChatGPT Plus dengan harga termurah!" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://zuxop.com/best-sellers" />
        <meta property="og:image" content="https://zuxop.com/og-image.webp" />
        <meta property="og:site_name" content="Zuxop Store" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@zuxopstore" />
        <script type="application/ld+json">{JSON.stringify(breadcrumbData)}</script>
        <script type="application/ld+json">{JSON.stringify(collectionSchema)}</script>
      </Helmet>

      <Header />
      <main className="min-h-screen bg-gray-50/50 dark:bg-gray-950">
        {/* Breadcrumb */}
        <div className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
          <div className="container py-3">
            <nav className="flex items-center gap-2 text-sm text-muted-foreground">
              <Link to="/" className="hover:text-[#685AFF] transition-colors">Home</Link>
              <ChevronRight className="h-4 w-4" />
              <span className="text-foreground font-medium">Best Sellers</span>
            </nav>
          </div>
        </div>

        {/* Hero */}
        <section className="bg-gradient-to-br from-amber-500 via-orange-500 to-red-500 py-12 lg:py-16">
          <div className="container text-center">
            <div className="flex items-center justify-center gap-2 mb-4">
              <Crown className="h-8 w-8 text-yellow-200" />
              <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white">Produk Terlaris</h1>
              <Flame className="h-8 w-8 text-yellow-200" />
            </div>
            <p className="text-orange-100 text-lg max-w-2xl mx-auto">
              Produk digital paling diminati oleh 50.000+ pelanggan Zuxop. Harga termurah, kualitas terjamin!
            </p>
            <div className="flex justify-center gap-6 mt-6">
              <div className="text-center"><p className="text-2xl font-bold text-white">50K+</p><p className="text-sm text-orange-200">Terjual</p></div>
              <div className="text-center"><p className="text-2xl font-bold text-white">4.8</p><p className="text-sm text-orange-200">Rating</p></div>
              <div className="text-center"><p className="text-2xl font-bold text-white">99%</p><p className="text-sm text-orange-200">Puas</p></div>
            </div>
          </div>
        </section>

        <div className="container py-8">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-4 mb-8">
            <div className="flex gap-2 overflow-x-auto pb-2">
              {CATEGORIES.map((cat) => (
                <button key={cat.id} onClick={() => setSelectedCategory(cat.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full whitespace-nowrap transition-all ${selectedCategory === cat.id ? "bg-[#685AFF] text-white" : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:border-[#685AFF]/50"}`}>
                  <span>{cat.icon}</span><span className="text-sm font-medium">{cat.name}</span>
                </button>
              ))}
            </div>
            <div className="flex gap-2 ml-auto">
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm">
                <option value="sold">Terlaris</option>
                <option value="rating">Rating Tertinggi</option>
                <option value="price">Harga Terendah</option>
              </select>
            </div>
          </div>

          {/* Product Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredProducts.map((product, idx) => (
              <Link key={product.id} to={`/product/${product.slug}`}>
                <Card className="h-full hover:shadow-lg hover:border-[#685AFF]/30 transition-all group overflow-hidden">
                  <CardContent className="p-4">
                    {/* Rank Badge */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        {idx < 3 && (
                          <span className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold ${idx === 0 ? "bg-yellow-500" : idx === 1 ? "bg-gray-400" : "bg-amber-600"}`}>
                            #{idx + 1}
                          </span>
                        )}
                        {product.badge && <Badge variant="secondary" className="text-xs">{product.badge}</Badge>}
                      </div>
                      <div className="flex items-center gap-1 text-yellow-500">
                        <Star className="h-3 w-3 fill-current" />
                        <span className="text-xs font-medium">{product.rating}</span>
                      </div>
                    </div>

                    {/* Product Image */}
                    <div className="text-5xl text-center py-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl mb-3 group-hover:scale-105 transition-transform">
                      {product.image}
                    </div>

                    {/* Product Info */}
                    <h3 className="font-semibold text-sm mb-2 line-clamp-2 group-hover:text-[#685AFF] transition-colors">{product.name}</h3>
                    
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-lg font-bold text-[#685AFF]">Rp {product.price.toLocaleString()}</span>
                      {product.originalPrice > product.price && (
                        <span className="text-xs text-muted-foreground line-through">Rp {product.originalPrice.toLocaleString()}</span>
                      )}
                    </div>

                    {product.originalPrice > product.price && (
                      <Badge className="bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400 text-xs mb-2">
                        Hemat {Math.round((1 - product.price / product.originalPrice) * 100)}%
                      </Badge>
                    )}

                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><TrendingUp className="h-3 w-3" />{product.sold.toLocaleString()} terjual</span>
                      <span className="flex items-center gap-1"><ShoppingCart className="h-3 w-3" />Beli</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>

          {/* CTA */}
          <div className="text-center mt-12">
            <Link to="/products">
              <Button size="lg" variant="outline" className="border-[#685AFF] text-[#685AFF] hover:bg-[#685AFF] hover:text-white">
                Lihat Semua Produk <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
