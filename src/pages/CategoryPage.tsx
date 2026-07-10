import { useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Header, Footer, SEO } from "@/shared/components";
import { supabase } from "@/lib/supabase";
import { formatPrice } from "@/shared/utils";
import { useTranslation } from 'react-i18next';

interface ProductWithVariants {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  category: string;
  product_variants: { id: string; price: number; is_active: boolean }[];
}

interface CategoryQueryResult {
  categoryName: string;
  products: ProductWithVariants[];
}

async function fetchCategoryWithProducts(categorySlug: string): Promise<CategoryQueryResult> {
  // Step 1 — try the categories table for the canonical name.
  const { data: catRow } = await supabase
    .from("categories")
    .select("name, slug")
    .eq("slug", categorySlug)
    .single();

  let categoryName = catRow?.name as string | undefined;
  if (!categoryName) {
    categoryName = categorySlug
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }

  // Step 2 — case-insensitive match on the products.category text column.
  let { data: prods } = await supabase
    .from("products")
    .select(`id, slug, name, image, category, product_variants (id, price, is_active)`)
    .eq("is_active", true)
    .ilike("category", categoryName)
    .order("created_at", { ascending: false });

  // Step 3 — last-resort exact match.
  if (!prods || prods.length === 0) {
    const { data: prodsExact } = await supabase
      .from("products")
      .select(`id, slug, name, image, category, product_variants (id, price, is_active)`)
      .eq("is_active", true)
      .eq("category", categoryName)
      .order("created_at", { ascending: false });
    prods = prodsExact || [];
  }

  return {
    categoryName: prods && prods.length > 0 ? prods[0].category : categoryName,
    products: (prods as ProductWithVariants[]) || [],
  };
}

export default function CategoryPage() {
  const { t } = useTranslation();
  const { slug } = useParams<{ slug: string }>();

  useEffect(() => { window.scrollTo(0, 0); }, [slug]);

  // Cached category fetch — replaces the previous 2-3 sequential effect-driven
  // queries that ran on every category click (perf audit P-Network).
  const { data, isLoading: loading } = useQuery<CategoryQueryResult>({
    queryKey: ["category", slug],
    queryFn: () => fetchCategoryWithProducts(slug!),
    enabled: !!slug,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const products = data?.products ?? [];
  const categoryName = data?.categoryName ?? "";

  const getLowestPrice = (variants: { price: number; is_active: boolean }[]): number | null => {
    const active = variants?.filter(v => v.is_active);
    if (!active || active.length === 0) return null;
    return Math.min(...active.map(v => v.price));
  };

  // Breadcrumb + CollectionPage + ItemList JSON-LD — enhanced for AI citation
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Beranda", item: "https://zuxop.com/" },
        { "@type": "ListItem", position: 2, name: "Kategori", item: "https://zuxop.com/categories" },
        {
          "@type": "ListItem",
          position: 3,
          name: categoryName || slug || "",
          item: `https://zuxop.com/category/${slug ?? ""}`,
        },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      "@id": `https://zuxop.com/category/${slug ?? ""}#collection`,
      name: `${categoryName || "Kategori"} Premium Murah`,
      description: `Beli ${categoryName || "produk"} murah dan terpercaya di Zuxop. ${products.length} produk tersedia. Garansi resmi, proses otomatis 1-3 menit.`,
      url: `https://zuxop.com/category/${slug ?? ""}`,
      provider: {
        "@type": "Organization",
        "@id": "https://zuxop.com/#organization",
        name: "Zuxop",
      },
      numberOfItems: products.length,
      mainEntity: {
        "@type": "ItemList",
        name: `${categoryName || "Kategori"} — Zuxop`,
        numberOfItems: products.length,
        itemListElement: products.slice(0, 15).map((p, i) => {
          const lowestPrice = getLowestPrice(p.product_variants || []);
          return {
            "@type": "ListItem",
            position: i + 1,
            item: {
              "@type": "Product",
              name: p.name,
              url: `https://zuxop.com/product/${p.slug}`,
              image: p.image || `https://zuxop.com/og-image.webp`,
              brand: { "@type": "Brand", name: "Zuxop" },
              category: categoryName,
              offers: lowestPrice ? {
                "@type": "Offer",
                price: lowestPrice,
                priceCurrency: "IDR",
                availability: "https://schema.org/InStock",
                seller: { "@type": "Organization", name: "Zuxop" },
              } : undefined,
            },
          };
        }),
      },
    },
  ];

  return (
    <>
      <SEO
        title={`Beli ${categoryName || "Produk"} Murah Bergaransi — ${products.length} Produk | Zuxop`}
        description={`Beli ${categoryName || "produk"} premium murah dan terpercaya di Zuxop. ${products.length} produk tersedia. Garansi resmi, proses otomatis 1-3 menit, harga terjangkau.`}
        keywords={`${(categoryName || "produk").toLowerCase()} murah, beli ${(categoryName || "produk").toLowerCase()} indonesia, ${(categoryName || "produk").toLowerCase()} premium bergaransi, harga ${(categoryName || "produk").toLowerCase()}`}
        canonicalPath={`/category/${slug ?? ""}`}
        jsonLd={jsonLd}
      />
      <Header />
      <main className="pt-24 pb-20">
        <div className="container max-w-6xl">
          <Link to="/categories" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-8">
            <ArrowLeft className="h-4 w-4" /> {t('categoryPage.backToCategories')}
          </Link>

          <h1 className="font-display text-3xl font-bold text-foreground mb-2">
            {categoryName || "Kategori"}
          </h1>
          <p className="text-muted-foreground mb-8">
            {t('categoryPage.productsAvailable', { count: products.length })}
          </p>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground text-lg mb-4">
                {t('categoryPage.noProducts')}
              </p>
              <Link
                to="/products"
                className="inline-flex px-6 py-3 rounded-xl bg-primary text-white font-semibold hover:bg-primary/90 transition-colors"
              >
                {t('categoryPage.viewAllProducts')}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
              {products.map((product) => {
                const lowestPrice = getLowestPrice(product.product_variants || []);
                return (
                  <Link
                    key={product.id}
                    to={`/product/${product.slug}`}
                    className="group rounded-2xl bg-card border border-card-border p-4 md:p-6 text-left hover:shadow-lg hover:-translate-y-0.5 transition-all block"
                  >
                    <div className="flex flex-col items-center text-center gap-3">
                      <img
                        src={product.image || `https://ui-avatars.com/api/?name=${encodeURIComponent(product.name)}&background=8B5CF6&color=fff&size=64`}
                        alt={product.name}
                        width={64}
                        height={64}
                        className="w-14 h-14 md:w-16 md:h-16 rounded-xl object-contain bg-secondary p-2"
                        loading="lazy"
                        onError={(e) => {
                          const img = e.target as HTMLImageElement;
                          img.onerror = null;
                          img.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(product.name)}&background=8B5CF6&color=fff&size=64`;
                        }}
                      />
                      <h3 className="font-display text-sm md:text-base font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-2">
                        {product.name}
                      </h3>
                      <div className="text-xs text-muted-foreground">
                        {lowestPrice ? (
                          <>
                            {t('categoryPage.startsFrom')}
                            <p className="text-primary font-semibold text-sm mt-0.5">
                              {formatPrice(lowestPrice)}
                            </p>
                          </>
                        ) : (
                          <p className="text-muted-foreground text-sm">{t('categoryPage.contactUs')}</p>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
