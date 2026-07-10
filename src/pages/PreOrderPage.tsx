import { useState } from "react";
import { Link } from "react-router-dom";
import SEO from "@/shared/components/SEO";
import { Header, Footer } from "@/shared/components";
import MobileBottomNav from "@/components/MobileBottomNav";
import { useLocale } from "@/context/LocaleContext";
import { ChevronRight, Home, CalendarCheck, Clock, MessageCircle, RefreshCw, CheckCircle2 } from "lucide-react";

const HOW_IT_WORKS = [
  { icon: CalendarCheck, title: "Pilih Tanggal Pengiriman",      desc: "Tentukan tanggal pasti buket diterima penerima." },
  { icon: MessageCircle, title: "Hubungi via WhatsApp",           desc: "Konfirmasi pesanan, jenis bunga, dan detail lainnya." },
  { icon: RefreshCw,     title: "Update Progress Real-time",      desc: "Kami kirim update pembuatan buket setiap tahap." },
  { icon: CheckCircle2,  title: "Terima Tepat Waktu",             desc: "Buket dikirim sesuai jadwal yang telah disepakati." },
];

const BENEFITS = [
  "Bunga dijamin segar karena diproses sesuai tanggal pengiriman",
  "Harga lebih hemat dibanding ready stock",
  "Bisa request bunga spesifik & warna pilihan",
  "Slot terbatas setiap harinya untuk kualitas terjaga",
  "Update progress produksi secara real-time via WhatsApp",
];

function getTodayISO() { return new Date().toISOString().split("T")[0]; }
function addDays(d: string, n: number) {
  const dt = new Date(d);
  dt.setDate(dt.getDate() + n);
  return dt.toISOString().split("T")[0];
}
function fmtDate(iso: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export default function PreOrderPage() {
  const { locale } = useLocale();
  const base = `/${locale}`;

  const minDate = addDays(getTodayISO(), 3); // min 3 hari dari sekarang
  const [delivDate,   setDelivDate]   = useState("");
  const [occasion,    setOccasion]    = useState("");
  const [notes,       setNotes]       = useState("");

  const waText = encodeURIComponent(
    `Halo Aturla! Saya ingin Pre Order buket:\n📅 Tanggal pengiriman: ${delivDate ? fmtDate(delivDate) : "-"}\n🎉 Acara: ${occasion || "-"}\n📝 Catatan: ${notes || "-"}\n\nBisa dibantu?`
  );

  return (
    <>
      <SEO
        title="Pre Order Buket Bunga – Aturla"
        description="Pre order buket bunga Aturla untuk momen spesial. Pesan lebih awal, bunga lebih segar, harga lebih hemat."
        keywords="pre order buket bunga, pesan buket bunga, pre order bunga, aturla pre order"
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
            <span className="text-stone-600 dark:text-stone-300 font-medium">Pre Order</span>
          </nav>

          {/* Hero */}
          <div className="text-center mb-7">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#C8796A] mb-2">Pre Order</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-stone-800 dark:text-stone-100 mb-2">
              Rencanakan Momen Spesial <span className="text-[#C8796A]">Tanpa Khawatir</span>
            </h1>
            <p className="text-stone-500 text-sm max-w-md mx-auto">
              Pesan buket bunga lebih awal. Kami pastikan buket siap tepat waktu dengan kualitas terbaik.
            </p>
          </div>

          {/* How it works */}
          <div className="grid sm:grid-cols-2 gap-3 mb-6">
            {HOW_IT_WORKS.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3 p-4 bg-white dark:bg-stone-900 rounded-2xl border border-stone-100 dark:border-stone-800 shadow-sm">
                <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-900/20 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4 text-[#C8796A]" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-stone-800 dark:text-stone-100">{title}</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Pre-order form */}
          <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-100 dark:border-stone-800 shadow-sm p-5 mb-5">
            <h2 className="font-display text-sm font-bold text-stone-800 dark:text-stone-100 mb-4">Form Pre Order</h2>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1.5 block">
                  📅 Tanggal Pengiriman <span className="text-[#C8796A]">*</span>
                </label>
                <input
                  type="date"
                  min={minDate}
                  value={delivDate}
                  onChange={(e) => setDelivDate(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#C8796A]/30 focus:border-[#C8796A] transition-all"
                />
                {delivDate && (
                  <p className="text-xs text-emerald-600 mt-1.5">✅ {fmtDate(delivDate)}</p>
                )}
                <p className="text-[10px] text-stone-400 mt-1">Minimal pemesanan 3 hari sebelum tanggal pengiriman</p>
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1.5 block">
                  🎉 Acara / Momen
                </label>
                <input
                  type="text"
                  value={occasion}
                  onChange={(e) => setOccasion(e.target.value)}
                  placeholder="Contoh: Wisuda, Ulang Tahun ke-20, Anniversary..."
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-sm placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#C8796A]/30 focus:border-[#C8796A] transition-all"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1.5 block">
                  📝 Catatan Tambahan
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Warna bunga favorit, tema, budget, dll."
                  rows={3}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-sm placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#C8796A]/30 focus:border-[#C8796A] transition-all resize-none"
                />
              </div>
            </div>
          </div>

          {/* Benefits */}
          <div className="bg-rose-50 dark:bg-rose-900/10 rounded-2xl border border-rose-100 dark:border-rose-900/30 p-4 mb-6">
            <p className="text-xs font-bold text-[#C8796A] uppercase tracking-wider mb-3">Keuntungan Pre Order</p>
            <ul className="space-y-2">
              {BENEFITS.map((b, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-stone-600 dark:text-stone-400">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#C8796A] flex-shrink-0 mt-0.5" />
                  {b}
                </li>
              ))}
            </ul>
          </div>

          {/* CTA */}
          <a
            href={`https://wa.me/6285830277488?text=${waText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-3 w-full py-4 rounded-2xl bg-[#C8796A] text-white font-bold text-base hover:bg-[#b86a5b] shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all"
          >
            <MessageCircle className="w-5 h-5" />
            Lanjutkan Pre Order via WhatsApp
          </a>
        </div>
      </main>

      <Footer />
      <MobileBottomNav />
    </>
  );
}
