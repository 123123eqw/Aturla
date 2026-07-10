import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { Header, Footer } from "@/shared/components";
import {
  Coins,
  Sparkles,
  Gift,
  ShoppingBag,
  ArrowRight,
  CheckCircle,
  Clock,
  Wallet,
  TrendingUp,
  Zap,
  Shield,
  ArrowDownToLine,
  Info,
} from "lucide-react";

const COIN_BENEFITS = [
  { icon: Gift, text: "Cashback otomatis di setiap transaksi" },
  { icon: Zap, text: "Proses instan, langsung masuk ke akun" },
  { icon: TrendingUp, text: "Coin bisa dipakai untuk bayar checkout" },
  { icon: Shield, text: "Tidak ada biaya admin atau potongan" },
];

const HOW_TO_EARN = [
  {
    title: "Beli Produk",
    desc: "Dapatkan cashback 1-5% dari setiap pembelian produk digital. Semakin sering beli, semakin banyak coin yang didapat!",
    icon: ShoppingBag,
    color: "from-emerald-500 to-teal-500",
  },
  {
    title: "Pakai Promo",
    desc: "Gunakan kode voucher cashback untuk mendapatkan extra coin. Promo cashback berlaku di produk tertentu.",
    icon: Sparkles,
    color: "from-violet-500 to-purple-500",
  },
  {
    title: "Referral",
    desc: "Undang teman untuk bergabung di Zuxop dan dapatkan bonus coin setiap teman melakukan transaksi.",
    icon: Gift,
    color: "from-amber-500 to-orange-500",
  },
];

const HOW_TO_USE = [
  {
    step: "1",
    title: "Checkout Barang",
    desc: "Pilih produk yang ingin dibeli dan masuk ke halaman checkout.",
  },
  {
    step: "2",
    title: "Pilih Pakai Coin",
    desc: "Pada bagian pembayaran, pilih opsi 'Gunakan ZUX Coin' untuk memotong total harga.",
  },
  {
    step: "3",
    title: "Bayar Lebih Murah",
    desc: "Total pembayaran berkurang sesuai jumlah coin yang digunakan. 1 Coin = Rp 1!",
  },
];

const FAQ_ITEMS = [
  {
    q: "Berapa nilai 1 ZUX Coin?",
    a: "1 ZUX Coin setara dengan Rp 1. Jadi jika kamu punya 10.000 coin, itu bernilai Rp 10.000 yang bisa dipakai untuk checkout.",
  },
  {
    q: "Apakah coin bisa dicairkan jadi uang?",
    a: "Saat ini coin hanya bisa digunakan untuk pembayaran produk di Zuxop. Coin tidak bisa dicairkan ke rekening bank atau e-wallet.",
  },
  {
    q: "Berapa lama masa berlaku coin?",
    a: "ZUX Coin memiliki masa berlaku 90 hari sejak diterima. Pastikan gunakan coin sebelum expired!",
  },
  {
    q: "Berapa maksimal coin yang bisa dipakai?",
    a: "Maksimal penggunaan coin adalah 20% dari total transaksi. Misalnya, untuk pembelian Rp 100.000, maksimal bisa pakai 20.000 coin.",
  },
];

const COIN_RULES = [
  { label: "Nilai Coin", value: "1 Coin = Rp 1" },
  { label: "Masa Berlaku", value: "90 Hari" },
  { label: "Max Penggunaan", value: "20% per Transaksi" },
  { label: "Cashback Rate", value: "1-5%" },
];

export default function CoinCashbackPage() {
  const BASE_URL = 'https://zuxop.com';

  // Schema untuk ZUX Coin loyalty program
  const loyaltySchema = {
    '@context': 'https://schema.org',
    '@type': 'LoyaltyProgram',
    name: 'ZUX Coin',
    alternateName: 'ZUX Coin Cashback Program',
    description: 'Program cashback Zuxop. Dapatkan ZUX Coin dari setiap pembelian. 1 Coin = Rp 1 yang bisa dipakai untuk bayar produk lebih murah.',
    url: `${BASE_URL}/coin-cashback`,
    provider: {
      '@type': 'Organization',
      '@id': `${BASE_URL}/#organization`,
      name: 'Zuxop',
    },
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map(item => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Beranda', item: BASE_URL },
      { '@type': 'ListItem', position: 2, name: 'ZUX Coin Cashback', item: `${BASE_URL}/coin-cashback` },
    ],
  };

  return (
    <>
      <Helmet>
        <title>ZUX Coin - Program Cashback & Rewards | Zuxop Store</title>
        <meta name="description" content="Program cashback ZUX Coin Zuxop. Dapatkan coin di setiap transaksi, gunakan untuk bayar produk lebih murah. 1 Coin = Rp 1. Berlaku untuk semua produk digital." />
        <meta name="keywords" content="zux coin, cashback zuxop, program loyalitas, reward belanja digital, coin cashback marketplace, diskon zuxop" />
        <link rel="canonical" href={`${BASE_URL}/coin-cashback`} />
        <link rel="alternate" hrefLang="id" href={`${BASE_URL}/id/coin-cashback`} />
        <link rel="alternate" hrefLang="en" href={`${BASE_URL}/en/coin-cashback`} />
        <link rel="alternate" hrefLang="x-default" href={`${BASE_URL}/coin-cashback`} />
        <meta property="og:title" content="ZUX Coin — Program Cashback Zuxop" />
        <meta property="og:description" content="Kumpulkan ZUX Coin dari setiap belanja. 1 Coin = Rp 1 untuk diskon produk digital." />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={`${BASE_URL}/coin-cashback`} />
        <meta property="og:image" content={`${BASE_URL}/og-image.webp`} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@zuxopstore" />
        <script type="application/ld+json">{JSON.stringify(loyaltySchema)}</script>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>
      </Helmet>

      <Header />

      <main className="min-h-screen bg-gray-50 dark:bg-gray-950 pt-20 pb-12">
        <div className="container mx-auto px-4 max-w-6xl">
          {/* Hero Section */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 p-8 md:p-12 mb-12 shadow-2xl">
            {/* Decorative elements */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2 blur-2xl" />

            <div className="relative z-10 grid md:grid-cols-2 gap-8 items-center">
              <div>
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/20 text-white text-sm font-medium mb-6">
                  <Coins className="w-4 h-4" />
                  Program ZUX Coin
                </div>
                <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-4 leading-tight">
                  Dapatkan <span className="text-amber-100">Cashback</span>
                  <br />
                  di Setiap Belanja!
                </h1>
                <p className="text-amber-100 text-lg mb-6 max-w-md">
                  Kumpulkan ZUX Coin dari setiap transaksi dan gunakan untuk
                  bayar produk lebih murah. 1 Coin = Rp 1!
                </p>
                <div className="flex flex-wrap gap-3">
                  {COIN_BENEFITS.map((benefit, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 text-white/90 text-sm"
                    >
                      <benefit.icon className="w-4 h-4" />
                      <span>{benefit.text}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Coin Card */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 md:p-8 shadow-xl">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-lg">
                    <Coins className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                      ZUX Coin
                    </h2>
                    <p className="text-gray-500 dark:text-gray-400 text-sm">
                      Rewards Program
                    </p>
                  </div>
                </div>

                {/* Rules */}
                <div className="grid grid-cols-2 gap-3 mb-6">
                  {COIN_RULES.map((rule, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800"
                    >
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {rule.label}
                      </p>
                      <p className="text-sm font-semibold text-gray-900 dark:text-white">
                        {rule.value}
                      </p>
                    </div>
                  ))}
                </div>

                <Link
                  to="/products"
                  className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-gradient-to-r from-amber-600 to-orange-600 text-white rounded-xl font-semibold hover:shadow-lg hover:shadow-amber-500/25 transition-all"
                >
                  <ShoppingBag className="w-5 h-5" />
                  Mulai Belanja & Dapatkan Coin
                  <ArrowRight className="w-5 h-5" />
                </Link>
              </div>
            </div>
          </div>

          {/* How to Earn Section */}
          <div className="mb-12">
            <div className="text-center mb-8">
              <h2 className="font-heading text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-2">
                Cara Mendapatkan <span className="text-[#685AFF]">ZUX Coin</span>
              </h2>
              <p className="text-gray-500 dark:text-gray-400 max-w-lg mx-auto">
                Kumpulkan coin dengan mudah melalui berbagai aktivitas di Zuxop
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              {HOW_TO_EARN.map((item, idx) => (
                <div
                  key={idx}
                  className="group relative overflow-hidden rounded-2xl bg-white dark:bg-slate-800 p-6 border border-gray-100 dark:border-slate-700 hover:border-[#685AFF]/30 dark:hover:border-[#685AFF]/30 transition-all hover:shadow-lg hover:-translate-y-1"
                >
                  <div
                    className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-br ${item.color} opacity-5 dark:opacity-10 rounded-bl-full`}
                  />
                  <div
                    className={`w-12 h-12 rounded-xl bg-gradient-to-br ${item.color} flex items-center justify-center mb-4 shadow-md group-hover:scale-110 transition-transform`}
                  >
                    <item.icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="font-heading text-lg font-bold text-gray-900 dark:text-white mb-2">
                    {item.title}
                  </h3>
                  <p className="text-gray-500 dark:text-gray-400 text-sm leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* How to Use Section */}
          <div className="mb-12">
            <div className="text-center mb-8">
              <h2 className="font-heading text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-2">
                Cara Menggunakan <span className="text-[#685AFF]">ZUX Coin</span>
              </h2>
              <p className="text-gray-500 dark:text-gray-400 max-w-lg mx-auto">
                Gunakan coin untuk bayar produk lebih murah di checkout
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              {HOW_TO_USE.map((item, idx) => (
                <div
                  key={idx}
                  className="relative p-6 rounded-2xl bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700"
                >
                  {/* Connector line */}
                  {idx < HOW_TO_USE.length - 1 && (
                    <div className="hidden md:block absolute top-1/2 -right-2 w-4 h-0.5 bg-gradient-to-r from-[#685AFF] to-[#685AFF]/30" />
                  )}

                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#685AFF] to-[#574AE2] flex items-center justify-center mb-4 shadow-lg">
                    <span className="text-white font-bold">{item.step}</span>
                  </div>
                  <h3 className="font-heading text-lg font-bold text-gray-900 dark:text-white mb-2">
                    {item.title}
                  </h3>
                  <p className="text-gray-500 dark:text-gray-400 text-sm leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Benefits Grid */}
          <div className="mb-12">
            <div className="rounded-2xl bg-gradient-to-br from-gray-900 to-slate-800 p-8 md:p-10">
              <div className="text-center mb-8">
                <h2 className="font-heading text-2xl md:text-3xl font-bold text-white mb-2">
                  Keuntungan Menggunakan <span className="text-amber-400">ZUX Coin</span>
                </h2>
                <p className="text-gray-400 max-w-lg mx-auto">
                  Nikmati berbagai keuntungan sebagai pengguna ZUX Coin
                </p>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    icon: Wallet,
                    title: "Hemat Biaya",
                    desc: "Potong harga produk hingga 20% dengan coin",
                  },
                  {
                    icon: Clock,
                    title: "Instan",
                    desc: "Coin langsung masuk setelah transaksi selesai",
                  },
                  {
                    icon: CheckCircle,
                    title: "Tanpa Minimum",
                    desc: "Gunakan coin kapan saja, tanpa minimum transaksi",
                  },
                  {
                    icon: ArrowDownToLine,
                    title: "Mudah Digunakan",
                    desc: "Tinggal pilih pakai coin saat checkout",
                  },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="p-5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
                  >
                    <item.icon className="w-8 h-8 text-amber-400 mb-3" />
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
                Temukan jawaban atas pertanyaan seputar ZUX Coin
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
                      <Info className="w-4 h-4 text-[#685AFF]" />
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
                Mulai Kumpulkan ZUX Coin Sekarang!
              </h2>
              <p className="text-white/80 max-w-lg mx-auto mb-6">
                Setiap transaksi adalah kesempatan untuk mendapatkan cashback.
                Belanja lebih hemat dengan ZUX Coin!
              </p>
              <Link
                to="/products"
                className="inline-flex items-center gap-2 px-8 py-4 bg-white text-[#685AFF] rounded-xl font-semibold hover:bg-white/90 transition-all shadow-lg"
              >
                <ShoppingBag className="w-5 h-5" />
                Jelajahi Produk
                <ArrowRight className="w-5 h-5" />
              </Link>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
