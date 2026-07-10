import { useEffect, useState, lazy, Suspense } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  Star, Heart, Share2, ChevronRight, Home,
  Minus, Plus, Loader2, ShieldCheck, Truck, Sparkles, Check,
} from "lucide-react";
import { toast } from "sonner";
import SEO from "@/shared/components/SEO";
import { Header, Footer } from "@/shared/components";
import { useStore } from "@/store/useStore";
import { useProductDetail } from "@/hooks/useProductQuery";
import { useLocale } from "@/context/LocaleContext";
import MobileBottomNav from "@/components/MobileBottomNav";
import type { ProductVariant } from "@/hooks/useProductQuery";

const CartSidebar = lazy(() => import("@/features/cart/components/CartSidebar"));
const ProductReviews = lazy(() => import("@/components/ProductReviews"));
const ProductRecommendations = lazy(() => import("@/components/ProductRecommendations"));

// ─── CONSTANTS ───────────────────────────────────────────────────────────────

const WRAPPING_COLORS = [
  { id: "pink", label: "Pink", hex: "#F4A7B9" },
  { id: "cream", label: "Cream", hex: "#F5E6D3" },
  { id: "white", label: "White", hex: "#F7F7F7" },
  { id: "brown", label: "Brown", hex: "#8B6F4E" },
  { id: "black", label: "Black", hex: "#2C2C2C" },
];

const DEFAULT_SIZES = ["S", "M", "L", "XL"];

const TRUST_ITEMS = [
  { icon: Sparkles, text: "Bunga Segar" },
  { icon: ShieldCheck, text: "Handcrafted by Expert Florist" },
  { icon: Truck, text: "Same-day Delivery" },
  { icon: Check, text: "Premium Quality" },
];

const TABS = [
  { id: "desc", label: "Description" },
  { id: "detail", label: "Detail" },
  { id: "care", label: "Care Instructions" },
  { id: "reviews", label: "Reviews" },
] as const;
type TabId = typeof TABS[number]["id"];

// ─── HELPERS ─────────────────────────────────────────────────────────────────

function fmt(price: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency", currency: "IDR", minimumFractionDigits: 0,
  }).format(price);
}

function todayISO() {
  return new Date().toISOString().split("T")[0];
}

function fmtDate(iso: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric", month: "long", year: "numeric",
  });
}

// ─── COMPONENT ───────────────────────────────────────────────────────────────

export default function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { locale } = useLocale();
  const base = `/${locale}`;
  const { addToCart } = useStore();

  const { data: product, isLoading, error } = useProductDetail(slug);
  const variants: ProductVariant[] = product?.product_variants ?? [];

  // Local state
  const [selVariant, setSelVariant] = useState<ProductVariant | null>(null);
  const [selSize, setSelSize] = useState("M");
  const [selWrap, setSelWrap] = useState("pink");
  const [delivDate, setDelivDate] = useState("");
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState<TabId>("desc");
  const [cartOpen, setCartOpen] = useState(false);
  const [mainImg, setMainImg] = useState(0);

  // Auto-select first active variant
  useEffect(() => {
    if (variants.length > 0 && !selVariant) {
      const first = variants.find((v) => v.is_active) ?? variants[0];
      setSelVariant(first);
      setSelSize(first.name ?? "M");
    }
  }, [variants]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { window.scrollTo(0, 0); }, [slug]);

  // ── Loading / Error states ──────────────────────────────────────────────

  if (isLoading) {
    return (
      <>
        <Header />
        <div className="min-h-screen flex items-center justify-center bg-[#fdf8f5] dark:bg-stone-950 pt-16">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#C8796A]" />
            <p className="text-sm text-stone-500">Memuat produk...</p>
          </div>
        </div>
        <MobileBottomNav />
      </>
    );
  }

  if (error || !product) {
    return (
      <>
        <Header />
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#fdf8f5] dark:bg-stone-950 pt-16 px-4">
          <div className="w-16 h-16 rounded-full bg-rose-100 dark:bg-stone-800 flex items-center justify-center text-3xl">🌸</div>
          <p className="text-stone-600 dark:text-stone-400 font-medium">Produk tidak ditemukan</p>
          <button onClick={() => navigate(`${base}/products`)}
            className="px-5 py-2.5 rounded-xl bg-[#C8796A] text-white text-sm font-semibold hover:bg-[#b86a5b] transition-colors">
            Kembali ke Shop
          </button>
        </div>
        <MobileBottomNav />
      </>
    );
  }

  // ── Derived data ────────────────────────────────────────────────────────

  const rawImage = (product as any).image ?? (product as any).logo ?? "";
  const images = rawImage ? [rawImage] : [];
  const displayImg = images[mainImg] ?? rawImage;

  const activeVariants = variants.filter((v) => v.is_active);
  const prices = activeVariants.map((v) => v.price).filter(Boolean);
  const lowestPrice = prices.length > 0 ? Math.min(...prices) : ((product as any).price ?? 0);
  const displayPrice = selVariant?.price ?? lowestPrice;
  const rating = (product as any).average_rating ?? 4.8;
  const reviewCount = (product as any).total_reviews ?? 0;
  const wrapLabel = WRAPPING_COLORS.find((w) => w.id === selWrap)?.label ?? "Pink";

  // ── Handlers ────────────────────────────────────────────────────────────

  const buildCartItem = () => ({
    productId: product.id,
    productName: product.name,
    productSlug: product.slug,
    productImage: displayImg,
    packageDuration: `Size: ${selSize} | Wrapping: ${wrapLabel}`,
    price: displayPrice,
    email: "customer@aturla.com",
    notes: delivDate ? `Pengiriman: ${fmtDate(delivDate)}` : "",
    variantId: selVariant?.id,
    variantName: selVariant?.name ?? selSize,
  });

  const handleAddToCart = () => {
    if (!delivDate) { toast.error("Pilih tanggal pengiriman terlebih dahulu"); return; }
    const item = buildCartItem();
    for (let i = 0; i < qty; i++) addToCart(item);
    toast.success("Ditambahkan ke keranjang! 🌸");
    setCartOpen(true);
  };

  const handleBuyNow = () => {
    if (!delivDate) { toast.error("Pilih tanggal pengiriman terlebih dahulu"); return; }
    const item = buildCartItem();
    for (let i = 0; i < qty; i++) addToCart(item);
    navigate(`${base}/cart`);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({ title: product.name, url: window.location.href }).catch(() => { });
    } else {
      navigator.clipboard?.writeText(window.location.href);
      toast.success("Link disalin!");
    }
  };

  // ── JSX ─────────────────────────────────────────────────────────────────

  return (
    <>
      <SEO
        title={`${product.name} – Aturla`}
        description={
          (product as any).description ||
          `${product.name} buket bunga handmade premium dari Aturla. Mulai ${fmt(lowestPrice)}.`
        }
        ogImage={displayImg}
        ogType="product"
        productPrice={displayPrice.toString()}
        productCurrency="IDR"
      />
      <Header />

      {/* pt-16 = header height | pb-16 lg:pb-0 = mobile bottom nav */}
      <main className="pt-16 pb-16 lg:pb-0 bg-[#fdf8f5] dark:bg-stone-950 min-h-screen">

        {/* ── Breadcrumb ── */}
        <div className="container py-3">
          <nav className="flex items-center gap-1 text-xs text-stone-400 overflow-x-auto scrollbar-hide whitespace-nowrap">
            <Link to={base} className="flex items-center gap-1 hover:text-[#C8796A] transition-colors flex-shrink-0">
              <Home className="w-3.5 h-3.5" /> Beranda
            </Link>
            <ChevronRight className="w-3 h-3 flex-shrink-0" />
            <Link to={`${base}/products`} className="hover:text-[#C8796A] transition-colors flex-shrink-0">Shop</Link>
            <ChevronRight className="w-3 h-3 flex-shrink-0" />
            <span className="text-stone-600 dark:text-stone-300 truncate">{product.name}</span>
          </nav>
        </div>

        {/* ── Product Layout ── */}
        <div className="container pb-8">
          <div className="flex flex-col lg:grid lg:grid-cols-2 gap-6 lg:gap-12 mb-10">

            {/* ── LEFT: Images ── */}
            <div className="flex flex-col gap-3">
              {/* Main image */}
              <div className="relative aspect-square rounded-2xl sm:rounded-3xl overflow-hidden bg-rose-50 dark:bg-stone-800 shadow-md">
                <img
                  src={displayImg}
                  alt={product.name}
                  className="w-full h-full object-cover"
                  loading="eager"
                  fetchPriority="high"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Crect fill='%23fce9e6' width='400' height='400'/%3E%3Ctext x='50%25' y='50%25' font-size='60' text-anchor='middle' dy='.3em'%3E🌸%3C/text%3E%3C/svg%3E";
                  }}
                />
                {/* Action buttons top-right */}
                <div className="absolute top-3 right-3 flex flex-col gap-2">
                  <button
                    className="w-9 h-9 rounded-full bg-white/85 dark:bg-stone-900/85 backdrop-blur-sm flex items-center justify-center text-stone-500 hover:text-[#C8796A] transition-colors shadow-sm"
                    aria-label="Tambah wishlist"
                  >
                    <Heart className="h-4 w-4" />
                  </button>
                  <button
                    onClick={handleShare}
                    className="w-9 h-9 rounded-full bg-white/85 dark:bg-stone-900/85 backdrop-blur-sm flex items-center justify-center text-stone-500 hover:text-[#C8796A] transition-colors shadow-sm"
                    aria-label="Bagikan"
                  >
                    <Share2 className="h-4 w-4" />
                  </button>
                </div>
                {/* Image counter */}
                {images.length > 1 && (
                  <div className="absolute bottom-3 right-3 bg-black/40 text-white text-[10px] px-2 py-0.5 rounded-full backdrop-blur-sm">
                    {mainImg + 1}/{images.length}
                  </div>
                )}
              </div>

              {/* Thumbnail strip */}
              {images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
                  {images.map((img, i) => (
                    <button
                      key={i}
                      onClick={() => setMainImg(i)}
                      className={`w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 border-2 transition-all ${mainImg === i
                          ? "border-[#C8796A]"
                          : "border-transparent hover:border-stone-300 dark:hover:border-stone-600"
                        }`}
                    >
                      <img src={img} alt="" className="w-full h-full object-cover" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* ── RIGHT: Details ── */}
            <div className="flex flex-col gap-4">

              {/* Category + Name + Rating */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#C8796A] mb-1">
                  {(product as any).category || "Buket Bunga"}
                </p>
                <h1 className="font-display text-xl sm:text-2xl lg:text-3xl font-bold text-stone-800 dark:text-stone-100 leading-tight mb-2">
                  {product.name}
                </h1>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`h-4 w-4 ${s <= Math.round(rating) ? "fill-amber-400 text-amber-400" : "text-stone-300 dark:text-stone-600"}`}
                      />
                    ))}
                  </div>
                  <span className="text-sm font-semibold text-stone-700 dark:text-stone-300">{Number(rating).toFixed(1)}</span>
                  {reviewCount > 0 && (
                    <span className="text-sm text-stone-400">({reviewCount} reviews)</span>
                  )}
                </div>
              </div>

              {/* Price */}
              <p className="font-display text-2xl sm:text-3xl font-bold text-[#C8796A]">
                {fmt(displayPrice)}
              </p>

              {/* Trust strip */}
              <div className="grid grid-cols-2 gap-2">
                {TRUST_ITEMS.map(({ icon: Icon, text }) => (
                  <div key={text} className="flex items-center gap-1.5 text-xs text-stone-600 dark:text-stone-400">
                    <Icon className="w-3.5 h-3.5 text-[#C8796A] flex-shrink-0" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>

              <div className="h-px bg-stone-100 dark:bg-stone-800" />

              {/* Size selector */}
              <div>
                <p className="text-sm font-semibold text-stone-700 dark:text-stone-200 mb-2.5">Pilih Ukuran</p>
                <div className="flex gap-2 flex-wrap">
                  {(activeVariants.length > 0
                    ? activeVariants.map((v) => v.name)
                    : DEFAULT_SIZES
                  ).map((sz) => (
                    <button
                      key={sz}
                      onClick={() => {
                        setSelSize(sz);
                        const v = variants.find((vv) => vv.name === sz);
                        if (v) setSelVariant(v);
                      }}
                      className={`min-w-[44px] h-10 px-3 rounded-xl border-2 text-sm font-semibold transition-all ${selSize === sz
                          ? "border-[#C8796A] bg-rose-50 dark:bg-rose-900/20 text-[#C8796A]"
                          : "border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-400 hover:border-stone-300 dark:hover:border-stone-600"
                        }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              {/* Wrapping color */}
              <div>
                <p className="text-sm font-semibold text-stone-700 dark:text-stone-200 mb-2.5">
                  Pilih Warna Wrapping
                  <span className="text-xs font-normal text-stone-400 ml-2">{wrapLabel}</span>
                </p>
                <div className="flex gap-2.5">
                  {WRAPPING_COLORS.map(({ id, hex, label }) => (
                    <button
                      key={id}
                      onClick={() => setSelWrap(id)}
                      title={label}
                      className={`w-8 h-8 rounded-full border-2 transition-all ${selWrap === id
                          ? "border-[#C8796A] scale-110 shadow-md"
                          : "border-stone-200 dark:border-stone-600 hover:scale-105"
                        }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Delivery date */}
              <div>
                <p className="text-sm font-semibold text-stone-700 dark:text-stone-200 mb-2">Tanggal Pengiriman</p>
                <input
                  type="date"
                  min={todayISO()}
                  value={delivDate}
                  onChange={(e) => setDelivDate(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#C8796A]/30 focus:border-[#C8796A] transition-all"
                />
                {delivDate && (
                  <p className="text-xs text-stone-500 mt-1.5">
                    📅 Dikirim pada {fmtDate(delivDate)}
                  </p>
                )}
              </div>

              {/* Quantity */}
              <div>
                <p className="text-sm font-semibold text-stone-700 dark:text-stone-200 mb-2.5">Jumlah</p>
                <div className="flex items-center gap-3">
                  <div className="flex items-center bg-stone-100 dark:bg-stone-800 rounded-xl p-1">
                    <button
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="w-9 h-9 flex items-center justify-center hover:bg-white dark:hover:bg-stone-700 rounded-lg transition-colors"
                    >
                      <Minus className="w-4 h-4 text-stone-600 dark:text-stone-300" />
                    </button>
                    <span className="w-10 text-center text-base font-bold text-stone-800 dark:text-stone-100">
                      {qty}
                    </span>
                    <button
                      onClick={() => setQty((q) => q + 1)}
                      className="w-9 h-9 flex items-center justify-center hover:bg-white dark:hover:bg-stone-700 rounded-lg transition-colors"
                    >
                      <Plus className="w-4 h-4 text-stone-600 dark:text-stone-300" />
                    </button>
                  </div>
                  <span className="text-sm font-bold text-[#C8796A]">
                    {fmt(displayPrice * qty)}
                  </span>
                </div>
              </div>

              {/* CTA Buttons */}
              <div className="flex gap-3">
                <button
                  onClick={handleAddToCart}
                  className="flex-1 py-3.5 rounded-xl border-2 border-[#C8796A] text-[#C8796A] font-semibold text-sm hover:bg-rose-50 dark:hover:bg-rose-900/10 active:scale-95 transition-all"
                >
                  Add to Cart
                </button>
                <button
                  onClick={handleBuyNow}
                  className="flex-1 py-3.5 rounded-xl bg-[#C8796A] text-white font-semibold text-sm hover:bg-[#b86a5b] hover:-translate-y-0.5 shadow-md hover:shadow-lg active:scale-95 transition-all"
                >
                  Buy Now
                </button>
              </div>

              {delivDate && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 text-center -mt-1">
                  ✅ Order sekarang, diterima pada {fmtDate(delivDate)}
                </p>
              )}
            </div>
          </div>

          {/* ── Info Tabs ── */}
          <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-100 dark:border-stone-800 shadow-sm overflow-hidden mb-10">
            {/* Tab bar */}
            <div className="flex overflow-x-auto scrollbar-hide border-b border-stone-100 dark:border-stone-800">
              {TABS.map(({ id, label }) => {
                const fullLabel = id === "reviews" ? `Reviews (${reviewCount})` : label;
                return (
                  <button
                    key={id}
                    onClick={() => setTab(id)}
                    className={`px-4 sm:px-5 py-3.5 text-sm font-semibold whitespace-nowrap border-b-2 transition-all flex-shrink-0 ${tab === id
                        ? "border-[#C8796A] text-[#C8796A]"
                        : "border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                      }`}
                  >
                    {fullLabel}
                  </button>
                );
              })}
            </div>

            {/* Tab content */}
            <div className="p-5 sm:p-6">
              {tab === "desc" && (
                <div className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed space-y-3">
                  <p>
                    {(product as any).description ||
                      `${product.name} adalah buket bunga handmade premium dari Aturla, dibuat dengan tangan oleh florist profesional menggunakan bunga-bunga segar pilihan terbaik.`}
                  </p>
                  <div>
                    <p className="font-semibold text-stone-700 dark:text-stone-200 mb-2">Isi Buket:</p>
                    <ul className="space-y-1 ml-1">
                      {["12 Bunga Segar Pilihan", "Baby Breath", "Eucalyptus", "Premium Wrapping Paper", "Satin Ribbon", "Complimentary Greeting Card"].map((item) => (
                        <li key={item} className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#C8796A] flex-shrink-0" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {["Anniversary", "Birthday", "Graduation", "Love", "Thank You"].map((tag) => (
                      <span key={tag} className="px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-900/20 text-[#C8796A] text-xs font-medium">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {tab === "detail" && (
                <div className="space-y-3 text-sm">
                  {[
                    ["Kategori", (product as any).category || "Buket Bunga"],
                    ["Ukuran Tersedia", DEFAULT_SIZES.join(", ")],
                    ["Warna Wrapping", "Pink, Cream, White, Brown, Black"],
                    ["Pengiriman", "Same Day (order sebelum pukul 12.00 WIB)"],
                    ["Garansi", "Bunga segar & kualitas terjamin"],
                  ].map(([k, v]) => (
                    <div key={k} className="flex gap-4">
                      <span className="w-36 text-stone-400 dark:text-stone-500 flex-shrink-0">{k}</span>
                      <span className="text-stone-700 dark:text-stone-200 font-medium">{v}</span>
                    </div>
                  ))}
                </div>
              )}

              {tab === "care" && (
                <div className="space-y-3 text-sm text-stone-600 dark:text-stone-400">
                  {[
                    "Potong tangkai bunga secara diagonal sebelum diletakkan di vas.",
                    "Ganti air setiap 1–2 hari untuk menjaga kesegaran bunga.",
                    "Jauhkan dari sinar matahari langsung dan suhu panas.",
                    "Semprot sedikit air pada kelopak bunga agar tetap segar.",
                    "Buang daun yang berada di bawah permukaan air.",
                  ].map((tip, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-rose-50 dark:bg-rose-900/20 flex items-center justify-center text-[#C8796A] text-xs font-bold flex-shrink-0">
                        {i + 1}
                      </span>
                      <p>{tip}</p>
                    </div>
                  ))}
                </div>
              )}

              {tab === "reviews" && product?.id && (
                <Suspense fallback={<div className="py-8 text-center text-stone-400 text-sm">Memuat ulasan...</div>}>
                  <ProductReviews productId={product.id} productName={product.name} />
                </Suspense>
              )}
            </div>
          </div>

          {/* ── Recommendations ── */}
          {product?.id && (
            <Suspense fallback={null}>
              <ProductRecommendations
                productId={product.id}
                category={(product as any).category}
                variant="product-page"
              />
            </Suspense>
          )}
        </div>
      </main>

      <Footer />

      {/* Cart sidebar drawer */}
      <Suspense fallback={null}>
        <CartSidebar isOpen={cartOpen} onClose={() => setCartOpen(false)} />
      </Suspense>

      <MobileBottomNav />
    </>
  );
}
