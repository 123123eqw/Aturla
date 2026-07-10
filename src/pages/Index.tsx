import { Link } from "react-router-dom";
import SEO from "@/shared/components/SEO";
import { Header, Footer, ScrollToTop } from "@/shared/components";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { useInView } from "react-intersection-observer";
import { lazy, Suspense } from "react";
import { Star, Truck, HandHeart, Sparkles, ShieldCheck, ArrowRight, Instagram, CalendarCheck, Clock, RefreshCw } from "lucide-react";
import MobileBottomNav from "@/components/MobileBottomNav";
import { useLocale } from "@/context/LocaleContext";

const ProductGridOptimized = lazy(() => import("@/features/product/components/ProductGridOptimized"));

// Lazy-render below-the-fold sections once they scroll into view
function LazySection({ children, minH = 120 }: { children: React.ReactNode; minH?: number }) {
  const { ref, inView } = useInView({ triggerOnce: true, rootMargin: "400px 0px" });
  return (
    <div ref={ref} style={{ minHeight: `${minH}px` }}>
      {inView ? <Suspense fallback={null}>{children}</Suspense> : null}
    </div>
  );
}

// ─── STATIC DATA ─────────────────────────────────────────────────────────────

const TRUST_BADGES = [
  { icon: HandHeart, title: "Bunga Segar Premium", desc: "Dipilih oleh florist profesional" },
  { icon: Sparkles, title: "Handcrafted with Love", desc: "Dibuat dengan sepenuh hati" },
  { icon: Truck, title: "Same Day Delivery", desc: "Pengiriman hari yang sama" },
  { icon: ShieldCheck, title: "100% Satisfaction", desc: "Garansi kepuasan penuh" },
];

const OCCASIONS = [
  { label: "Wisuda", emoji: "🎓", slug: "wisuda" },
  { label: "Anniversary", emoji: "💍", slug: "anniversary" },
  { label: "Ulang Tahun", emoji: "🎂", slug: "ulang-tahun" },
  { label: "Congrats", emoji: "🎉", slug: "congratulations" },
  { label: "Love & Romance", emoji: "💝", slug: "love-romance" },
  { label: "Sympathy", emoji: "🕊️", slug: "sympathy" },
];

const CUSTOM_STEPS = [
  { n: 1, title: "Pilih Bunga", desc: "Pilih bunga segar favoritmu" },
  { n: 2, title: "Sesuaikan Desain", desc: "Atur ukuran, warna & wrapping" },
  { n: 3, title: "Tambahkan Detail", desc: "Kartu ucapan & aksesoris" },
  { n: 4, title: "Kami Rangkai", desc: "Florist kami merangkai dengan cinta" },
  { n: 5, title: "Kami Kirim", desc: "Sampai dengan sempurna" },
];

const PRE_ORDER_BENEFITS = [
  { icon: CalendarCheck, title: "Pilih Tanggal Pengiriman", desc: "Jadwalkan pengiriman sesuai acara spesialmu" },
  { icon: Clock, title: "Kapasitas Terbatas", desc: "Slot terbatas setiap harinya untuk kualitas terjaga" },
  { icon: RefreshCw, title: "Update Progress Real-time", desc: "Pantau status pesananmu dari mana saja" },
];

const TESTIMONIALS = [
  { name: "Dhiva Aula", rating: 5, text: "Bunganya cantik banget, masih segar saat sampai. Pengiriman premium dan pelayanan super ramah!" },
  { name: "Rizky Pratama", rating: 5, text: "Pesan untuk wisuda adik, hasilnya luar biasa! Rapi, elegan, dan sangat worth it!" },
  { name: "Amanda Putri", rating: 5, text: "Custom bouquet sesuai keinginan aku. Rekomen banget buat yang mau kasih hadiah spesial!" },
];

// ─── SECTIONS ────────────────────────────────────────────────────────────────

function HeroSection({ base }: { base: string }) {
  return (
    <section className="relative bg-[#fdf8f5] dark:bg-stone-950 overflow-hidden">
      <div className="container relative z-10">
        <div className="flex flex-col lg:grid lg:grid-cols-2 lg:items-center gap-0 lg:gap-12 pt-8 pb-10 lg:py-20">

          {/* Hero image — TOP on mobile, RIGHT on desktop */}
          <div className="order-1 lg:order-2 flex justify-center items-center mb-6 lg:mb-0">
            <div className="relative">
              {/* Blob bg */}
              <div className="absolute inset-0 -m-6 rounded-full bg-gradient-to-br from-rose-100 to-amber-50 dark:from-rose-900/20 dark:to-amber-900/10 blur-sm" />
              {/* Photo */}
              <div className="relative w-56 h-56 sm:w-72 sm:h-72 lg:w-80 lg:h-80 xl:w-[360px] xl:h-[360px] rounded-[40%_60%_55%_45%/45%_40%_60%_55%] overflow-hidden shadow-2xl shadow-rose-200/40">
                <img
                  src="/images/bouquets/hero-bouquet.webp"
                  alt="Buket bunga premium Aturla"
                  className="w-full h-full object-cover"
                  loading="eager"
                  fetchPriority="high"
                  onError={(e) => {
                    const el = e.target as HTMLImageElement;
                    el.style.background = "linear-gradient(135deg,#fce9e6,#fdf0ec)";
                    el.style.opacity = "0";
                  }}
                />
              </div>
              {/* Floating badge — bottom left */}
              <div className="absolute -bottom-3 -left-3 sm:-bottom-4 sm:-left-4 bg-white dark:bg-stone-800 rounded-2xl px-3 py-2 shadow-xl border border-rose-100 dark:border-stone-700">
                <p className="text-[11px] font-bold text-stone-700 dark:text-stone-200">🌸 Best Seller</p>
                <p className="text-[10px] text-stone-500 dark:text-stone-400">Premium Blush Bouquet</p>
              </div>
              {/* Floating badge — top right */}
              <div className="absolute -top-2 -right-2 sm:-top-3 sm:-right-3 bg-white dark:bg-stone-800 rounded-xl px-2.5 py-1.5 shadow-xl border border-rose-100 dark:border-stone-700">
                <p className="text-[11px] font-bold text-[#C8796A]">✨ Handmade</p>
              </div>
            </div>
          </div>

          {/* Text — BOTTOM on mobile, LEFT on desktop */}
          <div className="order-2 lg:order-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#C8796A] mb-3 sm:mb-4">
              Every Bouquet Tells a Story
            </p>

            <h1 className="font-display text-[2.1rem] sm:text-[2.8rem] lg:text-[3.2rem] xl:text-[3.6rem] font-bold leading-[1.1] text-stone-800 dark:text-stone-100 mb-3 sm:mb-4">
              Flowers That Speak
              <span className="block text-[#C8796A]">Without Words</span>
            </h1>

            <p className="text-stone-500 dark:text-stone-400 text-sm sm:text-base leading-relaxed mb-6 max-w-sm">
              Buket handmade premium untuk setiap momen berharga dalam hidup Anda.
            </p>

            {/* CTA Buttons */}
            <div className="flex items-center gap-3 mb-7 flex-wrap">
              <Link to={`${base}/products`}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C8796A] text-white font-semibold hover:bg-[#b86a5b] hover:-translate-y-0.5 shadow-md hover:shadow-lg transition-all text-sm">
                Shop Now
              </Link>
              <Link to={`${base}/custom-bouquet`}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border-2 border-stone-300 dark:border-stone-600 text-stone-700 dark:text-stone-300 font-semibold hover:border-[#C8796A] hover:text-[#C8796A] transition-all text-sm">
                Custom Bouquet
              </Link>
            </div>

            {/* Social proof */}
            <div className="flex items-center gap-3">
              <div className="flex -space-x-2">
                {["#e8b4a8", "#d4956e", "#c88070"].map((bg, i) => (
                  <div key={i} style={{ backgroundColor: bg }}
                    className="w-8 h-8 rounded-full border-2 border-white dark:border-stone-900 shadow-sm" />
                ))}
              </div>
              <div>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => <Star key={s} className="h-3 w-3 fill-amber-400 text-amber-400" />)}
                  <span className="text-sm font-bold text-stone-700 dark:text-stone-200 ml-1">4.9/5</span>
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400">(2.400+ reviews)</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Decorative blobs */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-rose-50 dark:bg-rose-900/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-48 h-48 bg-amber-50 dark:bg-amber-900/5 rounded-full blur-3xl pointer-events-none" />
    </section>
  );
}

function TrustBadgesSection() {
  return (
    <section className="bg-white dark:bg-stone-900 border-y border-stone-100 dark:border-stone-800 py-4 sm:py-6">
      <div className="container">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-6">
          {TRUST_BADGES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-rose-50 dark:bg-rose-900/20 flex items-center justify-center flex-shrink-0">
                <Icon className="h-4 w-4 text-[#C8796A]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-stone-800 dark:text-stone-100 leading-tight">{title}</p>
                <p className="text-[10px] text-stone-500 dark:text-stone-400 leading-tight mt-0.5 hidden sm:block truncate">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function OccasionSection({ base }: { base: string }) {
  return (
    <section className="py-8 sm:py-12 bg-[#fdf8f5] dark:bg-stone-950">
      <div className="container">
        <div className="flex items-center justify-between mb-5 sm:mb-7">
          <h2 className="font-display text-lg sm:text-2xl font-bold text-stone-800 dark:text-stone-100">Shop by Occasion</h2>
          <Link to={`${base}/products`} className="text-sm font-medium text-[#C8796A] hover:underline flex items-center gap-1">
            Lihat Semua <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-4">
          {OCCASIONS.map(({ label, emoji, slug }) => (
            <Link key={slug} to={`${base}/products?occasion=${slug}`}
              className="flex flex-col items-center gap-1.5 sm:gap-2 group">
              <div className="w-14 h-14 sm:w-16 sm:h-16 md:w-[72px] md:h-[72px] rounded-full overflow-hidden bg-rose-100 dark:bg-stone-800 border-2 border-white dark:border-stone-700 shadow-sm group-hover:shadow-md group-hover:scale-105 transition-all flex items-center justify-center text-2xl sm:text-3xl">
                {emoji}
              </div>
              <span className="text-[10px] sm:text-xs text-stone-600 dark:text-stone-400 text-center leading-tight font-medium">
                {label}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function BestSellerSection({ base }: { base: string }) {
  return (
    <section className="py-8 sm:py-12 bg-white dark:bg-stone-900">
      <div className="container">
        <div className="flex items-center justify-between mb-5 sm:mb-7">
          <h2 className="font-display text-lg sm:text-2xl font-bold text-stone-800 dark:text-stone-100">Best Seller</h2>
          <Link to={`${base}/products`} className="text-sm font-medium text-[#C8796A] hover:underline flex items-center gap-1">
            Lihat Semua <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <LazySection minH={300}>
          <ProductGridOptimized searchQuery="" />
        </LazySection>
      </div>
    </section>
  );
}

function CustomBouquetSection({ base }: { base: string }) {
  return (
    <section className="py-8 sm:py-12 bg-[#fdf0ec] dark:bg-stone-900">
      <div className="container">
        <div className="rounded-2xl sm:rounded-3xl overflow-hidden bg-white dark:bg-stone-800 border border-rose-100 dark:border-stone-700 shadow-sm">
          <div className="flex flex-col lg:grid lg:grid-cols-2">
            <div className="p-6 sm:p-8 lg:p-10 xl:p-12">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#C8796A] mb-2">Create Your Own</p>
              <h2 className="font-display text-xl sm:text-2xl lg:text-3xl font-bold text-stone-800 dark:text-stone-100 mb-3">
                Custom Bouquet <span className="text-[#C8796A]">Just For You</span>
              </h2>
              <p className="text-stone-500 dark:text-stone-400 text-sm leading-relaxed mb-6 max-w-sm">
                Rancang buket impianmu sendiri. Pilih bunga, ukuran, warna, tema, dan aksesori yang sesuai.
              </p>
              <Link to={`${base}/custom-bouquet`}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C8796A] text-white font-semibold hover:bg-[#b86a5b] shadow-md transition-all text-sm mb-6">
                Mulai Merancang
              </Link>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CUSTOM_STEPS.map(({ n, title, desc }) => (
                  <div key={n} className="flex items-start gap-2">
                    <div className="w-5 h-5 rounded-full bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-[9px] font-bold text-[#C8796A]">{n}</span>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">{title}</p>
                      <p className="text-[10px] text-stone-500 dark:text-stone-400">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="relative min-h-[200px] sm:min-h-[260px] lg:min-h-0 bg-gradient-to-br from-rose-50 to-amber-50 dark:from-rose-900/20 dark:to-stone-800 overflow-hidden">
              <img src="/images/bouquets/custom-bouquet.webp" alt="Custom bouquet Aturla"
                className="absolute inset-0 w-full h-full object-cover"
                loading="lazy"
                onError={(e) => { (e.target as HTMLImageElement).style.opacity = "0"; }} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function PreOrderSection({ base }: { base: string }) {
  return (
    <section className="py-8 sm:py-12 bg-[#fdf8f5] dark:bg-stone-950">
      <div className="container">
        <div className="flex flex-col lg:grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#C8796A] mb-2">Pre Order</p>
            <h2 className="font-display text-xl sm:text-2xl lg:text-3xl font-bold text-stone-800 dark:text-stone-100 mb-3">
              Rencanakan Momen Spesial <span className="text-[#C8796A]">Tanpa Khawatir</span>
            </h2>
            <p className="text-stone-500 dark:text-stone-400 text-sm leading-relaxed mb-6 max-w-sm">
              Pesan lebih awal untuk tanggal penting. Kami memastikan buket Anda siap tepat waktu.
            </p>
            <Link to={`${base}/pre-order`}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C8796A] text-white font-semibold hover:bg-[#b86a5b] shadow-md transition-all text-sm">
              Pesan Sekarang
            </Link>
          </div>
          <div className="grid gap-3 w-full">
            {PRE_ORDER_BENEFITS.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3 p-4 rounded-2xl bg-white dark:bg-stone-800 border border-stone-100 dark:border-stone-700 shadow-sm">
                <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-900/20 flex items-center justify-center flex-shrink-0">
                  <Icon className="h-4 w-4 text-[#C8796A]" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-stone-800 dark:text-stone-100">{title}</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
            <Link to={`${base}/pre-order`} className="text-sm text-[#C8796A] font-medium hover:underline flex items-center gap-1">
              Pelajari Pre Order <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function TestimonialsSection() {
  return (
    <section className="py-8 sm:py-12 bg-white dark:bg-stone-900">
      <div className="container">
        <h2 className="font-display text-lg sm:text-2xl font-bold text-stone-800 dark:text-stone-100 mb-5 sm:mb-7">What They Say</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          {TESTIMONIALS.map(({ name, rating, text }) => (
            <div key={name} className="p-4 sm:p-5 rounded-2xl bg-[#fdf8f5] dark:bg-stone-800 border border-rose-100/60 dark:border-stone-700">
              <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed italic mb-4">"{text}"</p>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#C8796A] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                  {name.charAt(0)}
                </div>
                <div>
                  <p className="text-sm font-semibold text-stone-800 dark:text-stone-100">{name}</p>
                  <div className="flex gap-0.5">
                    {Array.from({ length: rating }).map((_, i) => (
                      <Star key={i} className="h-3 w-3 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function InstagramSection() {
  return (
    <section className="py-8 sm:py-12 bg-[#fdf8f5] dark:bg-stone-950">
      <div className="container">
        <div className="flex items-center justify-between mb-5 sm:mb-7">
          <div>
            <h2 className="font-display text-lg sm:text-2xl font-bold text-stone-800 dark:text-stone-100">From Our Instagram</h2>
            <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
              Follow <a href="https://instagram.com/aturla.store" target="_blank" rel="noopener noreferrer"
                className="text-[#C8796A] hover:underline">@aturla.store</a>
            </p>
          </div>
          <a href="https://instagram.com/aturla.store" target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-sm font-medium text-[#C8796A] hover:underline flex-shrink-0">
            <Instagram className="h-4 w-4" /> Lihat Semua
          </a>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 sm:gap-3">
          {[1, 2, 3, 4, 5].map((n) => (
            <a key={n} href="https://instagram.com/aturla.store" target="_blank" rel="noopener noreferrer"
              className="relative aspect-square rounded-xl sm:rounded-2xl overflow-hidden bg-rose-100 dark:bg-stone-800 group">
              <img src={`/images/gallery/instagram-${n}.webp`} alt={`Aturla gallery ${n}`}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                loading="lazy"
                onError={(e) => { (e.target as HTMLImageElement).style.opacity = "0"; }} />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── PAGE ─────────────────────────────────────────────────────────────────────

export default function Index() {
  const { locale } = useLocale();
  const base = `/${locale}`;

  return (
    <>
      <SEO
        title="Aturla – Flowers That Speak Without Words"
        description="Toko buket bunga handmade premium. Bunga segar pilihan, dibuat dengan cinta untuk wisuda, ulang tahun, anniversary, pernikahan, dan setiap momen spesialmu."
        keywords="buket bunga, buket wisuda, buket ulang tahun, buket anniversary, custom bouquet, money bouquet, snack bouquet, aturla"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Florist",
          name: "Aturla",
          url: "https://aturla.com",
          description: "Toko buket bunga handmade premium untuk wisuda, ulang tahun, anniversary, dan setiap momen spesial.",
          aggregateRating: { "@type": "AggregateRating", ratingValue: 4.9, reviewCount: 2400, bestRating: 5 },
        }}
      />
      <Header />

      {/*
       * pt-16  → clears fixed header (64px)
       * pb-16  → clears MobileBottomNav (56px) on mobile
       * lg:pb-0 → no bottom pad on desktop (no bottom nav)
       */}
      <main id="main-content" className="pt-16 pb-16 lg:pb-0">
        <HeroSection base={base} />
        <TrustBadgesSection />
        <OccasionSection base={base} />
        <BestSellerSection base={base} />

        <LazySection minH={320}>
          <CustomBouquetSection base={base} />
        </LazySection>
        <LazySection minH={280}>
          <PreOrderSection base={base} />
        </LazySection>
        <LazySection minH={240}>
          <TestimonialsSection />
        </LazySection>
        <LazySection minH={220}>
          <InstagramSection />
        </LazySection>
      </main>

      <Footer />
      <ScrollToTop />
      <InstallPrompt />
      <MobileBottomNav />
    </>
  );
}
