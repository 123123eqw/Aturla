import { useState } from "react";
import { Link } from "react-router-dom";
import SEO from "@/shared/components/SEO";
import { Header, Footer } from "@/shared/components";
import MobileBottomNav from "@/components/MobileBottomNav";
import { useLocale } from "@/context/LocaleContext";
import { ChevronRight, Home, Check, MessageCircle, ArrowRight } from "lucide-react";

const STEPS = [
  { n: 1, title: "Pilih Jenis Bunga",     desc: "Mawar, lily, tulip, gerbera, baby breath, eucalyptus, dll." },
  { n: 2, title: "Tentukan Warna",         desc: "Pink, merah, putih, kuning, ungu, atau mix color." },
  { n: 3, title: "Pilih Ukuran",           desc: "Small (5–7 tangkai), Medium (10–15 tangkai), Large (20+ tangkai)." },
  { n: 4, title: "Tema & Wrapping",        desc: "Korean style, vintage, minimalist, boho, atau custom." },
  { n: 5, title: "Tambahan Aksesori",      desc: "Greeting card, ribbon, glitter, lampu LED, boneka, dll." },
];

const SIZES = [
  { id: "s",  label: "Small",  price: "Rp 75.000 – 120.000",  desc: "5–7 tangkai bunga segar" },
  { id: "m",  label: "Medium", price: "Rp 150.000 – 250.000", desc: "10–15 tangkai bunga segar" },
  { id: "l",  label: "Large",  price: "Rp 275.000 – 450.000", desc: "20–25 tangkai bunga segar" },
  { id: "xl", label: "XL",     price: "Rp 500.000+",           desc: "30+ tangkai bunga segar" },
];

const THEMES = ["Korean Style", "Vintage", "Minimalist", "Boho", "Rustic", "Elegant", "Colorful", "Pastel"];

export default function CustomBouquetPage() {
  const { locale } = useLocale();
  const base = `/${locale}`;
  const [selSize,  setSelSize]  = useState("m");
  const [selTheme, setSelTheme] = useState("Korean Style");

  const waLink = `https://wa.me/6285830277488?text=${encodeURIComponent(
    `Halo Aturla! Saya ingin custom bouquet:\n- Ukuran: ${SIZES.find(s=>s.id===selSize)?.label}\n- Tema: ${selTheme}\n\nBisa bantu saya?`
  )}`;

  return (
    <>
      <SEO
        title="Custom Bouquet – Aturla"
        description="Buat buket bunga sesuai keinginanmu bersama Aturla. Pilih bunga, warna, ukuran, tema, dan aksesori yang kamu mau."
        keywords="custom bouquet, buket custom, buket sesuai keinginan, order buket, aturla"
      />
      <Header />

      <main className="pt-16 pb-20 lg:pb-6 min-h-screen bg-[#fdf8f5] dark:bg-stone-950">
        <div className="container max-w-2xl py-5">

          {/* Breadcrumb */}
          <nav className="flex items-center gap-1.5 text-xs text-stone-400 mb-5">
            <Link to={base} className="flex items-center gap-1 hover:text-[#C8796A]">
              <Home className="w-3.5 h-3.5" /> Beranda
            </Link>
            <ChevronRight className="w-3 h-3" />
            <span className="text-stone-600 dark:text-stone-300 font-medium">Custom Bouquet</span>
          </nav>

          {/* Hero */}
          <div className="text-center mb-8">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#C8796A] mb-2">Create Your Own</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-stone-800 dark:text-stone-100 mb-2">
              Custom Bouquet <span className="text-[#C8796A]">Just For You</span>
            </h1>
            <p className="text-stone-500 text-sm max-w-md mx-auto">
              Rancang buket impianmu sendiri. Hubungi kami via WhatsApp dan kami akan bantu proses desain.
            </p>
          </div>

          {/* Process steps */}
          <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-100 dark:border-stone-800 shadow-sm p-5 mb-5">
            <h2 className="font-display text-sm font-bold text-stone-800 dark:text-stone-100 mb-4">Cara Pesan Custom Bouquet</h2>
            <div className="space-y-3">
              {STEPS.map(({ n, title, desc }) => (
                <div key={n} className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-[#C8796A] flex items-center justify-center text-white text-xs font-bold flex-shrink-0 mt-0.5">{n}</div>
                  <div>
                    <p className="text-sm font-semibold text-stone-700 dark:text-stone-200">{title}</p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Size picker */}
          <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-100 dark:border-stone-800 shadow-sm p-5 mb-5">
            <h2 className="font-display text-sm font-bold text-stone-800 dark:text-stone-100 mb-3">Pilih Ukuran</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SIZES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelSize(s.id)}
                  className={`p-3 rounded-xl border-2 text-left transition-all ${
                    selSize === s.id
                      ? "border-[#C8796A] bg-rose-50 dark:bg-rose-900/20"
                      : "border-stone-200 dark:border-stone-700 hover:border-stone-300"
                  }`}
                >
                  <p className={`text-sm font-bold mb-0.5 ${selSize === s.id ? "text-[#C8796A]" : "text-stone-700 dark:text-stone-200"}`}>{s.label}</p>
                  <p className="text-[10px] text-stone-500">{s.desc}</p>
                  <p className={`text-[10px] font-semibold mt-1 ${selSize === s.id ? "text-[#C8796A]" : "text-stone-600 dark:text-stone-400"}`}>{s.price}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Theme picker */}
          <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-100 dark:border-stone-800 shadow-sm p-5 mb-6">
            <h2 className="font-display text-sm font-bold text-stone-800 dark:text-stone-100 mb-3">Pilih Tema</h2>
            <div className="flex flex-wrap gap-2">
              {THEMES.map((t) => (
                <button
                  key={t}
                  onClick={() => setSelTheme(t)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-all ${
                    selTheme === t
                      ? "bg-[#C8796A] text-white border-[#C8796A]"
                      : "border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:border-[#C8796A]/50"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* CTA */}
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-3 w-full py-4 rounded-2xl bg-[#C8796A] text-white font-bold text-base hover:bg-[#b86a5b] shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all"
          >
            <MessageCircle className="w-5 h-5" />
            Pesan Custom Bouquet via WhatsApp
          </a>
          <p className="text-center text-xs text-stone-400 mt-3">
            Atau{" "}
            <Link to={`${base}/products`} className="text-[#C8796A] hover:underline">
              lihat koleksi ready stock →
            </Link>
          </p>
        </div>
      </main>

      <Footer />
      <MobileBottomNav />
    </>
  );
}
