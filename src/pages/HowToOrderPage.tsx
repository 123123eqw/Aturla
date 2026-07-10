import { Link } from "react-router-dom";
import SEO, { getSeoConfigs } from "@/shared/components/SEO";
import { Header, Footer } from "@/shared/components";
import { useTranslation } from "react-i18next";
import {
  ShoppingCart,
  ArrowRight,
  CheckCircle,
  CreditCard,
  FileText,
  Zap,
  Gift,
  Package,
  Clock,
  Shield,
  Download,
  HelpCircle,
} from "lucide-react";

const ORDER_CATEGORIES = [
  {
    icon: Package,
    title: "Produk Digital",
    desc: "Beli aplikasi premium, tools AI, software, dan produk digital lainnya",
    color: "from-violet-500 to-purple-500",
    bgColor: "bg-violet-50 dark:bg-violet-900/20",
    borderColor: "border-violet-200 dark:border-violet-800",
    href: "/products",
    steps: [
      "Pilih kategori produk digital",
      "Pilih produk yang diinginkan",
      "Pilih varian/paket",
      "Masukkan data akun",
      "Lanjut ke pembayaran",
    ],
  },
  {
    icon: Gift,
    title: "Voucher Digital",
    desc: "Beli voucher game, aplikasi, streaming, dan lainnya",
    color: "from-amber-500 to-orange-500",
    bgColor: "bg-amber-50 dark:bg-amber-900/20",
    borderColor: "border-amber-200 dark:border-amber-800",
    href: "/products",
    steps: [
      "Pilih kategori voucher",
      "Pilih voucher yang dibutuhkan",
      "Pilih nominal/region",
      "Masukkan email penerima",
      "Bayar dan terima kode voucher",
    ],
  },
];

const ORDER_STEPS = [
  {
    step: "1",
    title: "Pilih Produk",
    desc: "Jelajahi katalog produk kami dan pilih yang sesuai kebutuhan Anda.",
    icon: ShoppingCart,
    color: "from-blue-500 to-cyan-500",
  },
  {
    step: "2",
    title: "Isi Data",
    desc: "Masukkan informasi yang diperlukan seperti ID game, email, atau nomor pelanggan.",
    icon: FileText,
    color: "from-violet-500 to-purple-500",
  },
  {
    step: "3",
    title: "Pembayaran",
    desc: "Pilih metode pembayaran yang tersedia dan selesaikan transaksi.",
    icon: CreditCard,
    color: "from-emerald-500 to-teal-500",
  },
  {
    step: "4",
    title: "Proses Otomatis",
    desc: "Sistem kami akan memproses pesanan Anda secara otomatis dan instan.",
    icon: Zap,
    color: "from-amber-500 to-orange-500",
  },
  {
    step: "5",
    title: "Pesanan Selesai",
    desc: "Produk atau layanan langsung aktif/kirim. Cek email untuk detail.",
    icon: CheckCircle,
    color: "from-rose-500 to-pink-500",
  },
];

const WHY_CHOOSE = [
  {
    icon: Zap,
    title: "Proses Instan",
    desc: "Pesanan diproses otomatis dalam hitungan detik hingga menit",
  },
  {
    icon: Clock,
    title: "24/7 Online",
    desc: "Layanan tersedia kapan saja, bahkan di tengah malam",
  },
  {
    icon: Shield,
    title: "Aman & Terpercaya",
    desc: "Pembayaran aman dengan berbagai metode terpercaya",
  },
  {
    icon: Download,
    title: "Tanpa Ribet",
    desc: "Cukup beberapa klik, tidak perlu registrasi panjang",
  },
];

const FAQ_ITEMS = [
  {
    q: "Berapa lama proses pesanan?",
    a: "Sebagian besar pesanan diproses secara instan (1-5 menit). Beberapa layanan mungkin memerlukan waktu lebih lama tergantung jenis produk.",
  },
  {
    q: "Apa saja metode pembayaran yang tersedia?",
    a: "Kami menerima pembayaran via QRIS (semua e-wallet dan bank), Transfer Bank, serta metode pembayaran lainnya yang tersedia di halaman checkout.",
  },
  {
    q: "Bagaimana jika pesanan saya bermasalah?",
    a: "Anda dapat menghubungi customer service kami 24/7 melalui WhatsApp. Kami siap membantu menyelesaikan kendala Anda.",
  },
  {
    q: "Apakah perlu daftar akun untuk belanja?",
    a: "Tidak wajib! Anda bisa checkout sebagai guest. Namun, daftar akun memberi keuntungan seperti riwayat pesanan dan ZUX Coin cashback.",
  },
];

export default function HowToOrderPage() {
  const { i18n } = useTranslation();
  const lang = (i18n.language || 'id') as 'id' | 'en';
  const seoConfig = getSeoConfigs(lang).caraOrder;

  const BASE_URL = 'https://zuxop.com';

  // HowTo schema untuk Google Rich Results & AI citation
  const howToSchema = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: 'Cara Order di Zuxop — Panduan Lengkap Belanja Digital',
    description: 'Panduan langkah demi langkah cara memesan produk digital di Zuxop: Apps Premium dan Nomor Virtual.',
    totalTime: 'PT5M',
    supply: [
      { '@type': 'HowToSupply', name: 'Akun Zuxop (opsional)' },
      { '@type': 'HowToSupply', name: 'Metode Pembayaran (QRIS, Transfer Bank, E-Wallet, Pulsa)' },
    ],
    tool: [
      { '@type': 'HowToTool', name: 'Smartphone atau Komputer' },
      { '@type': 'HowToTool', name: 'Browser Web' },
    ],
    step: [
      {
        '@type': 'HowToStep',
        position: 1,
        name: 'Pilih Produk',
        text: 'Jelajahi katalog Zuxop dan pilih produk yang sesuai kebutuhan Anda — bisa Apps Premium atau Nomor Virtual.',
        url: `${BASE_URL}/products`,
      },
      {
        '@type': 'HowToStep',
        position: 2,
        name: 'Isi Data',
        text: 'Masukkan informasi yang diperlukan: untuk apps premium masukkan email, untuk nokos pilih negara dan layanan.',
      },
      {
        '@type': 'HowToStep',
        position: 3,
        name: 'Pilih Pembayaran',
        text: 'Pilih metode pembayaran yang tersedia: QRIS (semua bank & e-wallet), Transfer Bank (BCA/BNI/BRI/Mandiri), E-Wallet (GoPay/OVO/DANA/ShopeePay), Pulsa, atau Saldo Wallet.',
      },
      {
        '@type': 'HowToStep',
        position: 4,
        name: 'Bayar',
        text: 'Selesaikan pembayaran sesuai metode yang dipilih. Scan QRIS atau transfer ke rekening yang tertera.',
      },
      {
        '@type': 'HowToStep',
        position: 5,
        name: 'Terima Produk',
        text: 'Produk dikirim otomatis dalam 1-3 menit ke email dan dashboard akun Anda.',
        url: `${BASE_URL}/dashboard/orders`,
      },
    ],
    estimatedCost: {
      '@type': 'MonetaryAmount',
      currency: 'IDR',
      minValue: 2000,
      maxValue: 500000,
    },
  };

  // FAQ schema untuk pertanyaan cara order
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map(item => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };

  return (
    <>
      <SEO {...seoConfig} jsonLd={[howToSchema, faqSchema]} />

      <Header />

      <main className="min-h-screen bg-gray-50 dark:bg-gray-950 pt-20 pb-12">
        <div className="container mx-auto px-4 max-w-6xl">
          {/* Hero Section */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#685AFF] via-[#574AE2] to-[#685AFF] p-8 md:p-12 mb-12 shadow-2xl">
            {/* Decorative elements */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2 blur-2xl" />

            <div className="relative z-10 text-center">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/20 text-white text-sm font-medium mb-6">
                <Zap className="w-4 h-4" />
                Proses Cepat & Mudah
              </div>
              <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-4 leading-tight">
                Cara <span className="text-cyan-100">Order</span> di Zuxop
              </h1>
              <p className="text-cyan-100 text-lg mb-8 max-w-2xl mx-auto">
                Panduan lengkap untuk berbelanja produk digital dengan proses yang mudah, cepat, dan aman.
              </p>

              {/* Stats */}
              <div className="flex flex-wrap justify-center gap-6">
                {[
                  { label: "Produk Digital", value: "500+" },
                  { label: "Nokos Negara", value: "180+" },
                  { label: "Metode Bayar", value: "QRIS" },
                ].map((stat, idx) => (
                  <div key={idx} className="text-center">
                    <p className="text-2xl md:text-3xl font-bold text-white">{stat.value}</p>
                    <p className="text-white/70 text-sm">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* General Order Steps */}
          <div className="mb-12">
            <div className="text-center mb-8">
              <h2 className="font-heading text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-2">
                5 Langkah <span className="text-[#685AFF]">Mudah</span> Berbelanja
              </h2>
              <p className="text-gray-500 dark:text-gray-400 max-w-lg mx-auto">
                Ikuti langkah-langkah sederhana ini untuk melakukan pemesanan
              </p>
            </div>

            <div className="grid md:grid-cols-5 gap-4">
              {ORDER_STEPS.map((item, idx) => (
                <div
                  key={idx}
                  className="relative p-5 rounded-2xl bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 hover:border-[#685AFF]/30 dark:hover:border-[#685AFF]/30 transition-all hover:shadow-lg"
                >
                  {/* Connector line */}
                  {idx < ORDER_STEPS.length - 1 && (
                    <div className="hidden md:block absolute top-8 -right-2 w-4 h-0.5 bg-gradient-to-r from-[#685AFF] to-[#685AFF]/30" />
                  )}

                  <div
                    className={`w-12 h-12 rounded-xl bg-gradient-to-br ${item.color} flex items-center justify-center mb-4 shadow-lg`}
                  >
                    <item.icon className="w-6 h-6 text-white" />
                  </div>
                  <div className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#685AFF]/10 text-[#685AFF] text-xs font-bold mb-2">
                    {item.step}
                  </div>
                  <h3 className="font-heading text-base font-bold text-gray-900 dark:text-white mb-2">
                    {item.title}
                  </h3>
                  <p className="text-gray-500 dark:text-gray-400 text-xs leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Order Categories */}
          <div className="mb-12">
            <div className="text-center mb-8">
              <h2 className="font-heading text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-2">
                Panduan per <span className="text-[#685AFF]">Kategori</span>
              </h2>
              <p className="text-gray-500 dark:text-gray-400 max-w-lg mx-auto">
                Pilih kategori layanan untuk melihat panduan spesifik
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {ORDER_CATEGORIES.map((category, idx) => (
                <div
                  key={idx}
                  className={`group relative overflow-hidden rounded-2xl bg-white dark:bg-slate-800 p-5 border ${category.borderColor} hover:shadow-lg transition-all hover:-translate-y-1`}
                >
                  <div
                    className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-br ${category.color} opacity-5 dark:opacity-10 rounded-bl-full`}
                  />

                  <div className="flex items-start gap-3 mb-4">
                    <div
                      className={`w-10 h-10 rounded-xl bg-gradient-to-br ${category.color} flex items-center justify-center shadow-md`}
                    >
                      <category.icon className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h3 className="font-heading text-lg font-bold text-gray-900 dark:text-white">
                        {category.title}
                      </h3>
                      <p className="text-gray-500 dark:text-gray-400 text-xs">
                        {category.desc}
                      </p>
                    </div>
                  </div>

                  <ul className="space-y-2 mb-4">
                    {category.steps.map((step, stepIdx) => (
                      <li
                        key={stepIdx}
                        className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-400"
                      >
                        <span className="w-5 h-5 rounded-full bg-gray-100 dark:bg-slate-700 flex items-center justify-center text-[10px] font-bold text-gray-500 dark:text-gray-400 flex-shrink-0">
                          {stepIdx + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    to={category.href}
                    className={`flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-gradient-to-r ${category.color} text-white text-sm font-semibold hover:shadow-md transition-all`}
                  >
                    Pilih {category.title}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              ))}
            </div>
          </div>

          {/* Why Choose Zuxop */}
          <div className="mb-12">
            <div className="rounded-2xl bg-gradient-to-br from-gray-900 to-slate-800 p-8 md:p-10">
              <div className="text-center mb-8">
                <h2 className="font-heading text-2xl md:text-3xl font-bold text-white mb-2">
                  Kenapa Belanja di <span className="text-cyan-400">Zuxop</span>?
                </h2>
                <p className="text-gray-400 max-w-lg mx-auto">
                  Nikmati pengalaman berbelanja produk digital terbaik
                </p>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {WHY_CHOOSE.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
                  >
                    <item.icon className="w-8 h-8 text-cyan-400 mb-3" />
                    <h3 className="font-semibold text-white mb-1">
                      {item.title}
                    </h3>
                    <p className="text-gray-400 text-sm">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* FAQ Section */}
          <div className="mb-12">
            <div className="text-center mb-8">
              <h2 className="font-heading text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-2">
                Pertanyaan <span className="text-[#685AFF]">Umum</span>
              </h2>
              <p className="text-gray-500 dark:text-gray-400 max-w-lg mx-auto">
                Temukan jawaban atas pertanyaan seputar cara order
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              {FAQ_ITEMS.map((item, idx) => (
                <div
                  key={idx}
                  className="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#685AFF]/10 flex items-center justify-center flex-shrink-0">
                      <HelpCircle className="w-4 h-4 text-[#685AFF]" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                        {item.q}
                      </h3>
                      <p className="text-gray-500 dark:text-gray-400 text-sm leading-relaxed">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* CTA Section */}
          <div className="text-center">
            <div className="rounded-2xl bg-gradient-to-r from-[#685AFF] to-[#574AE2] p-8 md:p-12">
              <h2 className="font-heading text-2xl md:text-3xl font-bold text-white mb-4">
                Siap untuk Mulai Belanja?
              </h2>
              <p className="text-white/80 max-w-lg mx-auto mb-6">
                Jelajahi ribuan produk digital dengan harga terbaik. Proses cepat, aman, dan terpercaya!
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  to="/products"
                  className="inline-flex items-center gap-2 px-8 py-4 bg-white text-[#685AFF] rounded-xl font-semibold hover:bg-white/90 transition-all shadow-lg"
                >
                  <ShoppingCart className="w-5 h-5" />
                  Beli Produk Digital
                  <ArrowRight className="w-5 h-5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
