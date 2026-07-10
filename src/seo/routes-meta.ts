// src/seo/routes-meta.ts
// Konfigurasi SEO terpusat untuk semua route Zuxop

export interface RouteMeta {
  path: string
  title: string
  description: string
  keywords: string
  ogType?: string
  canonical?: string
  schema?: Record<string, unknown>
}

const BASE_URL = 'https://zuxop.com'
const OG_IMAGE = `${BASE_URL}/og-image.webp`

const orgSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Zuxop',
  url: BASE_URL,
  logo: `${BASE_URL}/icons/icon-512x512.png`,
  description: 'Marketplace digital untuk Apps Premium, Nomor Virtual, Top Up Game, dan Jasa Digital.',
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer service',
    availableLanguage: ['Indonesian', 'English'],
    areaServed: 'ID',
  },
  sameAs: ['https://twitter.com/zuxop'],
}

const websiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  url: BASE_URL,
  name: 'Zuxop',
  potentialAction: {
    '@type': 'SearchAction',
    target: {
      '@type': 'EntryPoint',
      urlTemplate: `${BASE_URL}/?search={search_term_string}`,
    },
    'query-input': 'required name=search_term_string',
  },
}

function breadcrumb(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  }
}

function serviceSchema(name: string, desc: string, url: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name,
    description: desc,
    url,
    provider: { '@type': 'Organization', name: 'Zuxop', url: BASE_URL },
    areaServed: { '@type': 'Country', name: 'Indonesia' },
    availableLanguage: 'Indonesian',
  }
}

export const ROUTES_META: RouteMeta[] = [
  {
    path: '/',
    title: 'Zuxop – Beli Apps Premium, Nokos & Top Up Game Murah',
    description: 'Marketplace digital terpercaya untuk Apps Premium, Nomor Virtual (Nokos), dan Top Up Game. Proses instant, harga murah, support 24 jam.',
    keywords: 'apps premium murah, beli akun premium, nokos indonesia, virtual number murah, top up game murah, diamond ml murah, jasa digital zuxop',
    ogType: 'website',
    canonical: `${BASE_URL}/`,
    schema: { '@context': 'https://schema.org', '@graph': [orgSchema, websiteSchema] },
  },
  {
    path: '/products',
    title: 'Beli Akun & Aplikasi Premium Murah | Zuxop',
    description: 'Beli akun premium Netflix, Spotify, Disney+, YouTube Premium, ChatGPT Plus, dan ratusan aplikasi lainnya dengan harga murah. Proses otomatis 1-3 menit, garansi resmi.',
    keywords: 'beli akun premium murah, netflix murah, spotify premium murah, youtube premium murah, chatgpt plus murah, disney plus murah, aplikasi premium indonesia',
    ogType: 'website',
    canonical: `${BASE_URL}/products`,
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        serviceSchema('Apps Premium', 'Jual beli akun dan aplikasi premium dengan harga terjangkau.', `${BASE_URL}/products`),
        breadcrumb([{ name: 'Beranda', url: BASE_URL }, { name: 'Apps Premium', url: `${BASE_URL}/products` }]),
      ],
    },
  },
  {
    path: '/nokos',
    title: 'Beli Nomor Virtual (Nokos) Murah untuk OTP | Zuxop',
    description: 'Beli nomor virtual untuk verifikasi OTP WhatsApp, Telegram, Instagram, TikTok, dan platform lainnya. Harga mulai ratusan rupiah, proses instant.',
    keywords: 'nomor virtual murah, virtual number indonesia, nokos murah, beli nomor OTP, verifikasi whatsapp murah, virtual number otp, sms verification murah',
    ogType: 'website',
    canonical: `${BASE_URL}/nokos`,
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        serviceSchema('Nomor Virtual (Nokos)', 'Layanan nomor virtual untuk verifikasi OTP berbagai platform.', `${BASE_URL}/nokos`),
        breadcrumb([{ name: 'Beranda', url: BASE_URL }, { name: 'Nomor Virtual', url: `${BASE_URL}/nokos` }]),
      ],
    },
  },
  {
    path: '/jasa',
    title: 'Jasa Digital Terpercaya: Akun, Boost, dan Layanan Online | Zuxop',
    description: 'Layanan jasa digital profesional: pembuatan akun, jasa boost followers, jasa desain, pengelolaan media sosial, dan berbagai layanan digital lainnya.',
    keywords: 'jasa digital murah, jasa boost followers, jasa pembuatan akun, jasa desain digital, layanan digital indonesia',
    ogType: 'website',
    canonical: `${BASE_URL}/jasa`,
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        serviceSchema('Jasa Digital', 'Layanan jasa digital profesional untuk kebutuhan online Anda.', `${BASE_URL}/jasa`),
        breadcrumb([{ name: 'Beranda', url: BASE_URL }, { name: 'Jasa Digital', url: `${BASE_URL}/jasa` }]),
      ],
    },
  },
  {
    path: '/info',
    title: 'Tentang Zuxop – Marketplace Digital Terpercaya | Zuxop',
    description: 'Kenali Zuxop lebih dekat. Marketplace digital terpercaya yang menyediakan apps premium, nomor virtual, dan top up game dengan harga terjangkau.',
    keywords: 'tentang zuxop, about zuxop, marketplace digital indonesia',
    canonical: `${BASE_URL}/info`,
  },
  {
    path: '/privacy',
    title: 'Kebijakan Privasi | Zuxop',
    description: 'Kebijakan privasi Zuxop. Pelajari bagaimana kami melindungi data dan privasi Anda sesuai UU PDP Indonesia.',
    keywords: 'kebijakan privasi zuxop, privacy policy zuxop',
    canonical: `${BASE_URL}/privacy`,
  },
  {
    path: '/terms',
    title: 'Syarat & Ketentuan | Zuxop',
    description: 'Syarat dan ketentuan penggunaan layanan Zuxop. Baca sebelum menggunakan platform kami.',
    keywords: 'syarat ketentuan zuxop, terms of service zuxop',
    canonical: `${BASE_URL}/terms`,
  },
  {
    path: '/faq',
    title: 'FAQ – Pertanyaan yang Sering Ditanyakan | Zuxop',
    description: 'Temukan jawaban atas pertanyaan umum tentang layanan Zuxop: cara pembelian, pembayaran, refund, dan lainnya.',
    keywords: 'faq zuxop, pertanyaan zuxop, cara beli di zuxop, bantuan zuxop',
    canonical: `${BASE_URL}/faq`,
    schema: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        { '@type': 'Question', name: 'Berapa lama proses pembelian di Zuxop?', acceptedAnswer: { '@type': 'Answer', text: 'Proses pembelian di Zuxop berlangsung otomatis dalam 1-3 menit setelah pembayaran dikonfirmasi.' } },
        { '@type': 'Question', name: 'Apakah Zuxop aman?', acceptedAnswer: { '@type': 'Answer', text: 'Ya, Zuxop adalah marketplace digital terpercaya dengan sistem keamanan berlapis dan ribuan transaksi sukses.' } },
        { '@type': 'Question', name: 'Apa saja metode pembayaran yang tersedia?', acceptedAnswer: { '@type': 'Answer', text: 'Zuxop menerima pembayaran via transfer bank, QRIS, dompet digital (GoPay, OVO, Dana), dan kartu kredit melalui Midtrans.' } },
      ],
    },
  },
  {
    path: '/articles',
    title: 'Artikel & Tips Digital | Zuxop',
    description: 'Baca artikel terbaru tentang tips digital, panduan AI tools, review produk premium, dan informasi marketplace terkini dari Zuxop.',
    keywords: 'artikel teknologi, tips digital, panduan ai tools, blog zuxop, tutorial apps premium, review produk digital',
    ogType: 'website',
    canonical: `${BASE_URL}/articles`,
    schema: breadcrumb([{ name: 'Beranda', url: BASE_URL }, { name: 'Artikel', url: `${BASE_URL}/articles` }]),
  },
  {
    path: '/sale',
    title: 'Flash Sale Produk Digital Murah | Zuxop',
    description: 'Dapatkan diskon besar di flash sale Zuxop. Promo apps premium, top up game, dan produk digital lainnya dengan harga terbaik.',
    keywords: 'flash sale zuxop, promo produk digital, diskon apps premium, sale top up game, promo harian',
    ogType: 'website',
    canonical: `${BASE_URL}/sale`,
  },
  {
    path: '/affiliate',
    title: 'Program Affiliate Zuxop — Komisi hingga 10% | Zuxop',
    description: 'Bergabung program afiliasi Zuxop dan dapatkan komisi hingga 10% per transaksi. Bagikan link referral, earn passive income.',
    keywords: 'affiliate zuxop, program afiliasi, komisi referral, passive income digital, referral link zuxop',
    ogType: 'website',
    canonical: `${BASE_URL}/affiliate`,
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        serviceSchema('Program Affiliate Zuxop', 'Dapatkan komisi hingga 10% per transaksi melalui program afiliasi Zuxop.', `${BASE_URL}/affiliate`),
        breadcrumb([{ name: 'Beranda', url: BASE_URL }, { name: 'Affiliate', url: `${BASE_URL}/affiliate` }]),
      ],
    },
  },
  {
    path: '/cara-order',
    title: 'Cara Order & Panduan Pembelian Produk Digital | Zuxop',
    description: 'Panduan lengkap cara order produk digital di Zuxop. Mudah, cepat, aman. Dari pilih produk hingga terima akun dalam hitungan menit.',
    keywords: 'cara order zuxop, panduan beli produk digital, cara belanja zuxop, tutorial pembelian',
    ogType: 'website',
    canonical: `${BASE_URL}/cara-order`,
    schema: {
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: 'Cara Order di Zuxop',
      description: 'Panduan lengkap cara membeli produk digital di Zuxop.',
      totalTime: 'PT3M',
      step: [
        { '@type': 'HowToStep', position: 1, name: 'Pilih Produk', text: 'Pilih produk digital yang diinginkan di katalog Zuxop.' },
        { '@type': 'HowToStep', position: 2, name: 'Masukkan Data', text: 'Isi data akun atau nomor tujuan yang diperlukan.' },
        { '@type': 'HowToStep', position: 3, name: 'Bayar', text: 'Pilih metode pembayaran dan selesaikan transaksi.' },
        { '@type': 'HowToStep', position: 4, name: 'Terima Produk', text: 'Produk dikirim otomatis dalam 1–3 menit ke email atau dashboard.' },
      ],
    },
  },
  {
    path: '/nokos/negara',
    title: 'Daftar 180+ Negara Nomor Virtual Murah | Zuxop Nokos',
    description: 'Pilih dari 180+ negara untuk beli nomor virtual (nokos). Harga mulai Rp 2.000, aktif instan, garansi uang kembali.',
    keywords: 'nokos semua negara, daftar negara nokos, nomor virtual indonesia, nomor virtual malaysia, virtual number countries, nokos murah semua negara',
    ogType: 'website',
    canonical: `${BASE_URL}/nokos/negara`,
    schema: breadcrumb([
      { name: 'Beranda', url: BASE_URL },
      { name: 'Nokos', url: `${BASE_URL}/nokos` },
      { name: 'Semua Negara', url: `${BASE_URL}/nokos/negara` },
    ]),
  },
  {
    path: '/nokos/apps',
    title: 'Daftar 500+ Aplikasi Nokos untuk Verifikasi OTP | Zuxop',
    description: '500+ aplikasi dan platform yang didukung untuk verifikasi OTP via nomor virtual. WhatsApp, Telegram, Google, Facebook, TikTok, dan lainnya.',
    keywords: 'nokos whatsapp, nokos telegram, nokos google, verifikasi otp semua app, daftar aplikasi nokos, nokos facebook instagram',
    ogType: 'website',
    canonical: `${BASE_URL}/nokos/apps`,
    schema: breadcrumb([
      { name: 'Beranda', url: BASE_URL },
      { name: 'Nokos', url: `${BASE_URL}/nokos` },
      { name: 'Semua Aplikasi', url: `${BASE_URL}/nokos/apps` },
    ]),
  },
  {
    path: '/compare',
    title: 'Bandingkan Produk Digital — Temukan yang Terbaik | Zuxop',
    description: 'Bandingkan harga, fitur, dan review produk digital Zuxop. Temukan apps premium yang paling sesuai kebutuhan dan budget Anda.',
    keywords: 'bandingkan produk digital, perbandingan apps premium, compare netflix spotify, pilih apps terbaik',
    canonical: `${BASE_URL}/compare`,
  },
  {
    path: '/best-sellers',
    title: 'Produk Digital Terlaris | Zuxop',
    description: 'Daftar produk digital terlaris di Zuxop. Netflix, Spotify, ChatGPT Plus, Mobile Legends Diamond, dan masih banyak lagi.',
    keywords: 'produk terlaris zuxop, best seller digital, apps premium terpopuler, top up game terlaris',
    canonical: `${BASE_URL}/best-sellers`,
  },
  {
    path: '/coin-cashback',
    title: 'ZUX Coin Cashback — Reward untuk Setiap Pembelian | Zuxop',
    description: 'Dapatkan ZUX Coin di setiap transaksi Zuxop. Tukar koin dengan diskon menarik dan reward eksklusif untuk pelanggan setia.',
    keywords: 'zux coin, cashback zuxop, reward belanja digital, coin cashback marketplace, program loyalitas zuxop',
    canonical: `${BASE_URL}/coin-cashback`,
  },
]

export function getRouteMeta(pathname: string): RouteMeta {
  const exact = ROUTES_META.find((r) => r.path === pathname)
  if (exact) return exact
  const prefix = ROUTES_META.find((r) => r.path !== '/' && pathname.startsWith(r.path))
  if (prefix) return prefix
  return ROUTES_META[0]
}

export { OG_IMAGE, BASE_URL }
