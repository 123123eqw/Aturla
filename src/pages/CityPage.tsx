import { useEffect, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  MapPin,
  Zap,
  ShieldCheck,
  Headphones,
  ArrowRight,
  Package,
  Globe,
  CheckCircle,
} from 'lucide-react';
import SEO from '@/shared/components/SEO';
import { Header, Footer } from '@/shared/components';
import { getCityBySlug } from '@/data/cities';
import {
  buildBreadcrumbSchema,
  buildFAQSchema,
} from '@/utils/structuredData';

const BASE_URL = 'https://zuxop.com';

const SERVICES = [
  {
    icon: Package,
    title: 'Apps Premium',
    desc: 'Netflix, Spotify, ChatGPT Plus, Microsoft 365, Canva Pro, dan 50+ aplikasi premium bergaransi.',
    href: '/products',
    color: 'from-violet-500 to-purple-500',
  },
  {
    icon: Globe,
    title: 'Nomor Virtual (Nokos)',
    desc: 'Nomor virtual dari 180+ negara untuk verifikasi OTP. Aktif instan, harga mulai Rp 2.000.',
    href: '/nokos',
    color: 'from-blue-500 to-cyan-500',
  },
];

const ADVANTAGES = [
  { icon: Zap, title: 'Proses Instan', desc: 'Pesanan diproses otomatis dalam hitungan detik hingga menit.' },
  { icon: ShieldCheck, title: 'Garansi Resmi', desc: 'Semua produk bergaransi. Refund jika gagal diproses.' },
  { icon: Headphones, title: 'Support 24/7', desc: 'Tim kami siap membantu kapan pun via WhatsApp.' },
];

export default function CityPage() {
  const { citySlug } = useParams<{ citySlug: string }>();
  const city = getCityBySlug(citySlug);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [citySlug]);

  const canonicalPath = `/lokasi/${citySlug}`;

  const faqs = useMemo(
    () =>
      city
        ? [
            {
              question: `Apakah Zuxop melayani pembelian produk digital di ${city.name}?`,
              answer: `Ya. Zuxop melayani seluruh ${city.name}, ${city.province}, dan sekitarnya. Karena semua produk berbentuk digital, proses pembelian dan pengiriman dilakukan secara online dan otomatis, jadi bisa diakses dari mana saja di ${city.name} tanpa perlu datang ke toko.`,
            },
            {
              question: `Berapa lama proses pesanan untuk pelanggan di ${city.name}?`,
              answer: `Sebagian besar pesanan diproses instan dalam 1-5 menit setelah pembayaran terkonfirmasi, berlaku sama untuk semua pelanggan di ${city.name} maupun kota lain di Indonesia.`,
            },
            {
              question: `Metode pembayaran apa yang bisa dipakai dari ${city.name}?`,
              answer: `Pelanggan di ${city.name} bisa membayar via QRIS (semua e-wallet & bank), transfer bank, DANA, OVO, GoPay, dan ShopeePay. Semua metode diproses aman dan otomatis.`,
            },
            {
              question: `Apakah ada biaya pengiriman ke ${city.name}?`,
              answer: `Tidak ada. Semua produk Zuxop adalah produk digital yang dikirim via email/WhatsApp atau diproses otomatis ke akun Anda, sehingga tidak ada ongkos kirim ke ${city.name}.`,
            },
          ]
        : [],
    [city],
  );

  const structuredData = useMemo(() => {
    if (!city) return [];
    return [
      buildBreadcrumbSchema([
        { name: 'Beranda', url: '/' },
        { name: `Zuxop ${city.name}`, url: canonicalPath },
      ]),
      buildFAQSchema(faqs),
      {
        '@context': 'https://schema.org',
        '@type': 'OnlineStore',
        name: `Zuxop ${city.name}`,
        url: `${BASE_URL}${canonicalPath}`,
        description: `Toko digital terpercaya melayani ${city.name}, ${city.province}. Apps premium, nomor virtual, dan top up game.`,
        priceRange: 'Rp 2.000 - Rp 2.000.000',
        currenciesAccepted: 'IDR',
        paymentAccepted: ['QRIS', 'Bank Transfer', 'DANA', 'OVO', 'GoPay', 'ShopeePay'],
        areaServed: {
          '@type': 'City',
          name: city.name,
          containedInPlace: { '@type': 'AdministrativeArea', name: city.province },
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: city.lat,
          longitude: city.lng,
        },
        openingHoursSpecification: {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
          opens: '00:00',
          closes: '23:59',
        },
      },
    ];
  }, [city, faqs, canonicalPath]);

  // Unknown city → friendly not-found state (kept inside layout)
  if (!city) {
    return (
      <>
        <SEO
          title="Lokasi Tidak Ditemukan | Zuxop"
          description="Halaman lokasi yang Anda cari tidak tersedia."
          canonicalPath={canonicalPath}
          noIndex
        />
        <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col">
          <Header />
          <main className="flex-1 container mx-auto px-4 py-20 text-center">
            <p className="text-6xl mb-4">🗺️</p>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
              Lokasi tidak ditemukan
            </h1>
            <p className="text-gray-500 dark:text-gray-400 mb-6">
              Maaf, halaman lokasi yang Anda cari belum tersedia.
            </p>
            <Link
              to="/products"
              className="inline-flex items-center gap-2 px-6 py-3 bg-violet-600 text-white rounded-xl font-semibold hover:bg-violet-700 transition-colors"
            >
              Lihat Semua Produk <ArrowRight className="w-4 h-4" />
            </Link>
          </main>
          <Footer />
        </div>
      </>
    );
  }

  return (
    <>
      <SEO
        title={`Beli Software & Top Up Game Murah di ${city.name} | Zuxop`}
        description={`Toko digital terpercaya melayani ${city.name}, ${city.province}. Beli apps premium (Netflix, Microsoft Office, Canva), nomor virtual, dan top up game. Proses instan, harga murah, support 24 jam.`}
        keywords={`toko digital ${city.name.toLowerCase()}, beli software murah ${city.name.toLowerCase()}, top up game ${city.name.toLowerCase()}, nomor virtual ${city.name.toLowerCase()}, apps premium ${city.name.toLowerCase()}`}
        canonicalPath={canonicalPath}
        ogType="website"
        jsonLd={structuredData as Record<string, unknown>[]}
      />

      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col">
        <Header />

        <main className="flex-1">
          {/* Hero */}
          <section className="relative overflow-hidden bg-gradient-to-br from-violet-600 via-violet-700 to-indigo-800 text-white">
            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_30%_50%,white_1px,transparent_1px)] bg-[length:24px_24px]" />
            <div className="container mx-auto px-4 py-14 md:py-20 relative z-10">
              <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-white/70 mb-6">
                <Link to="/" className="hover:text-white transition-colors">Beranda</Link>
                <span aria-hidden>/</span>
                <span className="text-white font-medium">{city.name}</span>
              </nav>

              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 mb-5">
                <MapPin className="w-4 h-4 text-emerald-300" />
                <span className="text-sm font-medium">{city.name}, {city.province}</span>
              </div>

              <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-5 leading-tight max-w-3xl">
                Toko Digital Terpercaya di{' '}
                <span className="bg-gradient-to-r from-yellow-300 via-amber-300 to-orange-300 bg-clip-text text-transparent">
                  {city.name}
                </span>
              </h1>

              <p className="text-lg text-white/90 mb-8 max-w-2xl leading-relaxed">
                Melayani {city.blurb}. Beli apps premium, nomor virtual, dan top up game
                dengan proses instan dan harga termurah. Semua online, tanpa perlu keluar rumah.
              </p>

              <div className="flex flex-col sm:flex-row gap-3">
                <Link
                  to="/products"
                  className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-yellow-400 text-gray-900 rounded-xl font-bold hover:bg-yellow-300 transition-colors shadow-xl shadow-yellow-500/30"
                >
                  <Package className="w-5 h-5" />
                  Lihat Produk
                </Link>
                <Link
                  to="/nokos"
                  className="inline-flex items-center justify-center gap-2 px-8 py-3.5 border border-white/40 text-white bg-white/10 rounded-xl font-semibold hover:bg-white hover:text-violet-700 transition-colors backdrop-blur-sm"
                >
                  <Globe className="w-5 h-5" />
                  Nomor Virtual
                </Link>
              </div>
            </div>
          </section>

          {/* Services */}
          <section className="container mx-auto px-4 py-14">
            <div className="text-center mb-10 max-w-2xl mx-auto">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-3">
                Layanan Zuxop untuk Warga {city.name}
              </h2>
              <p className="text-gray-500 dark:text-gray-400">
                Semua kebutuhan digital Anda di {city.name}, tersedia dalam satu tempat.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {SERVICES.map((s) => (
                <Link
                  key={s.title}
                  to={s.href}
                  className="group relative overflow-hidden rounded-2xl bg-white dark:bg-slate-800 p-6 border border-gray-100 dark:border-slate-700 hover:shadow-lg hover:-translate-y-1 transition-all"
                >
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${s.color} flex items-center justify-center mb-4 shadow-md`}>
                    <s.icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="font-bold text-lg text-gray-900 dark:text-white mb-2">{s.title}</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-4 leading-relaxed">{s.desc}</p>
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-violet-600 dark:text-violet-400 group-hover:gap-2 transition-all">
                    Selengkapnya <ArrowRight className="w-4 h-4" />
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* Advantages */}
          <section className="bg-white dark:bg-slate-900 border-y border-gray-100 dark:border-slate-800 py-14">
            <div className="container mx-auto px-4">
              <div className="grid sm:grid-cols-3 gap-6 max-w-4xl mx-auto">
                {ADVANTAGES.map((a) => (
                  <div key={a.title} className="text-center">
                    <div className="w-14 h-14 rounded-2xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mx-auto mb-4">
                      <a.icon className="w-7 h-7 text-violet-600 dark:text-violet-400" />
                    </div>
                    <h3 className="font-bold text-gray-900 dark:text-white mb-1">{a.title}</h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{a.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Local copy block — text content for SEO/LLMO */}
          <section className="container mx-auto px-4 py-14 max-w-3xl">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
              Belanja Produk Digital di {city.name} Jadi Lebih Mudah
            </h2>
            <div className="prose prose-gray dark:prose-invert max-w-none text-gray-600 dark:text-gray-300 space-y-4">
              <p>
                Zuxop hadir untuk memenuhi kebutuhan produk digital warga {city.name}, {city.province}. Mulai dari
                langganan aplikasi premium seperti Netflix, Spotify, dan Microsoft Office, hingga nomor virtual untuk
                verifikasi OTP dan top up game.
              </p>
              <p>
                Karena seluruh layanan berbentuk digital, Anda tidak perlu datang ke toko fisik. Cukup pesan online,
                bayar via QRIS atau e-wallet, dan pesanan langsung diproses otomatis dalam hitungan menit, kapan pun
                dan di mana pun Anda berada di {city.name}.
              </p>
              <ul className="space-y-2 list-none pl-0">
                {[
                  `Harga termurah dan transparan untuk pelanggan di ${city.name}`,
                  'Proses otomatis 24 jam, termasuk hari libur',
                  'Garansi resmi dan refund untuk setiap pembelian',
                  'Dukungan pelanggan responsif via WhatsApp',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-2">
                    <CheckCircle className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* FAQ */}
          <section className="container mx-auto px-4 pb-16 max-w-3xl">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
              Pertanyaan Umum — Zuxop {city.name}
            </h2>
            <div className="space-y-4">
              {faqs.map((faq) => (
                <details
                  key={faq.question}
                  className="group rounded-2xl bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 p-5"
                >
                  <summary className="font-semibold text-gray-900 dark:text-white cursor-pointer list-none flex items-center justify-between gap-4">
                    {faq.question}
                    <ArrowRight className="w-4 h-4 text-violet-500 group-open:rotate-90 transition-transform flex-shrink-0" />
                  </summary>
                  <p className="mt-3 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{faq.answer}</p>
                </details>
              ))}
            </div>
          </section>
        </main>

        <Footer />
      </div>
    </>
  );
}
