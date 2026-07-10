import { Link } from "react-router-dom";
import { ArrowRight, ChevronRight, Home } from "lucide-react";
import SEO from "@/shared/components/SEO";
import { Header, Footer } from "@/shared/components";
import MobileBottomNav from "@/components/MobileBottomNav";
import { useLocale } from "@/context/LocaleContext";

const CATEGORIES = [
  {
    id: "buket",
    label: "Buket Bunga",
    desc: "Rangkaian bunga segar handmade untuk setiap momen spesial",
    img: "/images/categories/buket-bunga.webp",
    emoji: "🌸",
    href: "/buket",
  },
  {
    id: "money-bouquet",
    label: "Money Bouquet",
    desc: "Buket unik dari uang kertas, hadiah yang tak terlupakan",
    img: "/images/categories/money-bouquet.webp",
    emoji: "💵",
    href: "/gift?type=money",
  },
  {
    id: "snack-bouquet",
    label: "Snack Bouquet",
    desc: "Bouquet kreatif dari snack & makanan favorit",
    img: "/images/categories/snack-bouquet.webp",
    emoji: "🍭",
    href: "/gift?type=snack",
  },
  {
    id: "doll-bouquet",
    label: "Doll Bouquet",
    desc: "Bouquet boneka lucu yang menggemaskan untuk berbagai kesempatan",
    img: "/images/categories/doll-bouquet.webp",
    emoji: "🧸",
    href: "/gift?type=doll",
  },
  {
    id: "hampers",
    label: "Hampers & Gift Box",
    desc: "Paket hadiah lengkap yang elegan dan berkesan",
    img: "/images/categories/hampers.webp",
    emoji: "🎁",
    href: "/hampers",
  },
  {
    id: "paperbag",
    label: "Paper Bag",
    desc: "Paperbag cantik dengan desain eksklusif Aturla",
    img: "/images/categories/paperbag.webp",
    emoji: "🛍️",
    href: "/paperbag",
  },
  {
    id: "akrilik",
    label: "Bunga Akrilik",
    desc: "Bunga akrilik premium yang tahan lama dan selalu indah",
    img: "/images/categories/akrilik.webp",
    emoji: "💎",
    href: "/akrilik",
  },
];

export default function AturlaCategoriesPage() {
  const { locale } = useLocale();
  const base = `/${locale}`;

  return (
    <>
      <SEO
        title="Kategori Produk – Aturla"
        description="Temukan semua kategori produk Aturla: Buket Bunga, Money Bouquet, Snack Bouquet, Doll Bouquet, Hampers, Paper Bag, dan Bunga Akrilik."
      />
      <Header />

      <main className="pt-16 pb-20 lg:pb-6 min-h-screen bg-[#fdf8f5] dark:bg-stone-950">
        <div className="container py-5">

          {/* Breadcrumb */}
          <nav className="flex items-center gap-1.5 text-xs text-stone-400 mb-5">
            <Link to={base} className="flex items-center gap-1 hover:text-[#C8796A]">
              <Home className="w-3.5 h-3.5" /> Beranda
            </Link>
            <ChevronRight className="w-3 h-3" />
            <span className="text-stone-600 dark:text-stone-300 font-medium">Kategori</span>
          </nav>

          <h1 className="font-display text-2xl font-bold text-stone-800 dark:text-stone-100 mb-1">Kategori</h1>
          <p className="text-stone-500 text-sm mb-6">Pilih kategori yang kamu suka</p>

          {/* Category cards */}
          <div className="space-y-3">
            {CATEGORIES.map(({ id, label, desc, img, emoji, href }) => (
              <Link
                key={id}
                to={`${base}${href}`}
                className="flex items-center gap-4 p-4 bg-white dark:bg-stone-900 rounded-2xl border border-stone-100 dark:border-stone-800 shadow-sm hover:shadow-md hover:border-rose-200 dark:hover:border-stone-600 transition-all group"
              >
                {/* Image */}
                <div className="w-20 h-20 rounded-2xl overflow-hidden bg-rose-50 dark:bg-stone-800 flex-shrink-0">
                  <img
                    src={img}
                    alt={label}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                    onError={(e) => {
                      const el = e.target as HTMLImageElement;
                      el.style.display = "none";
                      const parent = el.parentElement;
                      if (parent) parent.innerHTML = `<div class="w-full h-full flex items-center justify-center text-3xl">${emoji}</div>`;
                    }}
                  />
                </div>

                {/* Text */}
                <div className="flex-1 min-w-0">
                  <p className="font-display text-sm font-bold text-stone-800 dark:text-stone-100 mb-0.5">{label}</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2 leading-relaxed">{desc}</p>
                  <span className="inline-block mt-1.5 text-xs text-[#C8796A] font-medium group-hover:underline">
                    Lihat Koleksi →
                  </span>
                </div>

                <ArrowRight className="w-4 h-4 text-stone-300 group-hover:text-[#C8796A] transition-colors flex-shrink-0" />
              </Link>
            ))}
          </div>
        </div>
      </main>

      <Footer />
      <MobileBottomNav />
    </>
  );
}
