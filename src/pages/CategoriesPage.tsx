import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Header, Footer, SEO, seoConfigs } from "@/shared/components";
import { supabase } from "@/lib/supabase";
import { formatPrice } from "@/shared/utils";

interface CategoryWithProducts {
  name: string;
  slug: string;
  icon: string | null;
  products: {
    id: string;
    slug: string;
    name: string;
    image: string | null;
    product_variants: { price: number; is_active: boolean }[];
  }[];
}

// Icon mapping for categories
const iconMap: Record<string, string> = {
  "AI Tools": "🤖",
  "Apps Premium": "📱",
  "Streaming": "🎬",
  "Productivity": "💼",
  "Creative Tools": "🎨",
  "VPN": "🔒",
  "VPN & Security": "🔒",
  "Gaming": "🎮",
  "Education": "📚",
  "Voucher Digital": "🎟️",
  "Nomor Virtual": "📞",
  "Nokos": "📞",
};

export default function CategoriesPage() {
  const [categories, setCategories] = useState<CategoryWithProducts[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    window.scrollTo(0, 0);
    fetchAllCategories();
  }, []);

  const fetchAllCategories = async () => {
    try {
      // Fetch all active products with variants
      const { data: products, error } = await supabase
        .from('products')
        .select(`
          id, slug, name, image, category,
          product_variants (price, is_active)
        `)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Group by category
      const categoryMap = new Map<string, CategoryWithProducts>();

      for (const product of (products || [])) {
        const catName = product.category;
        if (!categoryMap.has(catName)) {
          const slug = catName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          categoryMap.set(catName, {
            name: catName,
            slug,
            icon: iconMap[catName] || null,
            products: [],
          });
        }
        categoryMap.get(catName)!.products.push(product as any);
      }

      // Sort categories by product count (most first)
      const sorted = Array.from(categoryMap.values()).sort((a, b) => b.products.length - a.products.length);
      setCategories(sorted);
    } catch (err) {
      console.error('Error fetching categories:', err);
    } finally {
      setLoading(false);
    }
  };

  const getLowestPrice = (variants: { price: number; is_active: boolean }[]): number | null => {
    const active = variants?.filter(v => v.is_active);
    if (!active || active.length === 0) return null;
    return Math.min(...active.map(v => v.price));
  };

  return (
    <>
      <SEO {...seoConfigs.categories} />
      <Header />
      <main className="pt-24 pb-20">
        <div className="container max-w-6xl">
          <Link to="/" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-8">
            <ArrowLeft className="h-4 w-4" /> Kembali ke Beranda
          </Link>

          <h1 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-4">
            Jelajahi <span className="text-gradient">Kategori</span>
          </h1>
          <p className="text-muted-foreground mb-10 max-w-2xl">
            Jelajahi berbagai kategori produk digital kami. Temukan produk yang tepat untuk kebutuhan Anda.
          </p>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : categories.length === 0 ? (
            <p className="text-muted-foreground text-center py-12">Belum ada kategori tersedia.</p>
          ) : (
            <div className="space-y-12">
              {categories.map((category) => (
                <section key={category.name} className="border-b border-border pb-12 last:border-0">
                  <div className="flex items-center gap-3 mb-6">
                    <span className="text-3xl">{category.icon || "📦"}</span>
                    <div>
                      <h2 className="font-display text-xl md:text-2xl font-bold text-foreground">
                        {category.name}
                      </h2>
                      <p className="text-sm text-muted-foreground">{category.products.length} produk</p>
                    </div>
                    <Link
                      to={`/category/${category.slug}`}
                      className="ml-auto px-4 py-2 rounded-lg font-display font-semibold text-sm text-primary-foreground bg-primary hover:bg-primary/90 transition-colors"
                    >
                      Lihat Semua
                    </Link>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {category.products.slice(0, 4).map((product) => {
                      const lowestPrice = getLowestPrice(product.product_variants || []);
                      return (
                        <Link
                          key={product.id}
                          to={`/product/${product.slug}`}
                          className="group rounded-2xl bg-card border border-card-border p-4 text-left hover:shadow-lg hover:-translate-y-0.5 transition-all block"
                        >
                          <div className="flex flex-col items-center text-center gap-2">
                            <img
                              src={product.image || `https://ui-avatars.com/api/?name=${encodeURIComponent(product.name)}&background=8B5CF6&color=fff&size=48`}
                              alt={product.name}
                              width={48}
                              height={48}
                              className="w-12 h-12 rounded-xl object-contain bg-secondary p-2"
                              loading="lazy"
                              onError={(e) => {
                                const img = e.target as HTMLImageElement;
                                img.onerror = null;
                                img.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(product.name)}&background=8B5CF6&color=fff&size=48`;
                              }}
                            />
                            <h3 className="font-display text-sm font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                              {product.name}
                            </h3>
                            {lowestPrice ? (
                              <p className="text-xs text-primary font-semibold">
                                {formatPrice(lowestPrice)}
                              </p>
                            ) : (
                              <p className="text-xs text-muted-foreground">Hubungi Kami</p>
                            )}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
