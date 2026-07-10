import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { useLocale, SUPPORTED_LOCALES } from '@/context/LocaleContext';

interface SEOProps {
  title?: string;
  description?: string;
  canonical?: string;
  ogImage?: string;
  ogType?: 'website' | 'article' | 'product';
  noIndex?: boolean;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
  keywords?: string;
  productPrice?: string;
  productCurrency?: string;
  productAvailability?: 'InStock' | 'OutOfStock' | 'PreOrder';
  canonicalPath?: string; // Path without locale prefix, e.g., "/products"
}

const SITE_NAME = 'Aturla';
const BASE_URL = 'https://aturla.com';
const DEFAULT_OG_IMAGE = `${BASE_URL}/og-image.jpg`;
const THEME_COLOR = '#C8796A';
const GOOGLE_VERIFICATION = '5V7TWMcvY1CO3wWPrDYA2WDDmlcawKAtthMr2QnTYnM';

// Helper to ensure absolute URL
const getAbsoluteUrl = (url: string): string => {
  if (!url) return DEFAULT_OG_IMAGE;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('//')) return `https:${url}`;
  if (url.startsWith('/')) return `${BASE_URL}${url}`;
  return `${BASE_URL}/${url}`;
};

export default function SEO({
  title,
  description,
  canonical,
  ogImage = DEFAULT_OG_IMAGE,
  ogType = 'website',
  noIndex = false,
  jsonLd,
  keywords,
  productPrice,
  productCurrency = 'IDR',
  productAvailability = 'InStock',
  canonicalPath,
}: SEOProps) {
  const { i18n } = useTranslation();
  const { locale } = useLocale();
  const location = useLocation();

  // Support 3 languages: id, en, ms
  const lang = locale || i18n.language || 'id';
  const isID = lang === 'id';
  const isMS = lang === 'ms';

  // Auto-detect canonicalPath from current URL if not explicitly provided
  // Strip locale prefix (e.g., /id/products → /products, /en/nokos/indonesia → /nokos/indonesia)
  const autoCanonicalPath = (() => {
    if (canonicalPath) return canonicalPath;
    const path = location.pathname;
    // Remove locale prefix if present
    const localePattern = /^\/(id|en|ms)(\/|$)/;
    const stripped = path.replace(localePattern, '/');
    // Normalize: root stays as "/", others get single leading slash, no trailing
    const normalized = stripped === '/' ? '/' : '/' + stripped.replace(/^\/+|\/+$/g, '');
    return normalized || '/';
  })();

  const defaultTitle = isID
    ? `Aturla – Buket Bunga Handmade Premium untuk Momen Spesial`
    : isMS
      ? `Aturla – Buket Bunga Handmade Premium untuk Momen Istimewa`
      : `Aturla – Premium Handmade Flower Bouquets for Every Special Moment`;

  const defaultDesc = isID
    ? 'Toko buket bunga handmade premium. Bunga segar pilihan, dibuat dengan cinta untuk wisuda, ulang tahun, anniversary, pernikahan, dan setiap momen spesialmu.'
    : isMS
      ? 'Kedai buket bunga handmade premium. Bunga segar pilihan, dibuat dengan penuh kasih untuk graduasi, hari lahir, anniversary, perkahwinan, dan setiap momen istimewa.'
      : 'Premium handmade flower bouquet shop. Fresh, curated blooms crafted with love for graduation, birthday, anniversary, weddings, and every special moment.';

  const titleTrimmed = title ? title.trim() : '';
  const fullTitle = titleTrimmed
    ? titleTrimmed.endsWith(` | ${SITE_NAME}`)
      ? titleTrimmed
      : `${titleTrimmed} | ${SITE_NAME}`
    : defaultTitle;
  const metaDesc = description || defaultDesc;

  // Canonical URL — use path without locale prefix for cleaner indexing
  // Google will use hreflang to determine language versions
  const canonicalUrl = canonical || `${BASE_URL}${autoCanonicalPath}`;
  const absoluteOgImage = getAbsoluteUrl(ogImage);

  const schemas = jsonLd
    ? Array.isArray(jsonLd)
      ? jsonLd
      : [jsonLd]
    : [];

  return (
    <Helmet>
      {/* === PRIMARY SEO === */}
      <title>{fullTitle}</title>
      <meta name="description" content={metaDesc} />
      <meta name="robots" content={noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'} />
      <meta name="googlebot" content={noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1'} />
      <link rel="canonical" href={canonicalUrl} />

      {/* === LANGUAGE & REGION === */}
      <html lang={lang} />
      <meta name="language" content={isID ? 'Indonesian' : isMS ? 'Malay' : 'English'} />

      {/* Hreflang tags for all supported locales */}
      {SUPPORTED_LOCALES.map(({ code }) => (
        <link
          key={code}
          rel="alternate"
          hrefLang={code}
          href={`${BASE_URL}/${code}${autoCanonicalPath}`}
        />
      ))}
      {/* [AUDIT-S2] Modified for SEO optimization — x-default now points to the primary locale (/id) instead of root.
          Google best practice: x-default should be the default-language version when you have a clear primary market.
          See: https://developers.google.com/search/docs/specialty/international/localized-versions#xdefault */}
      <link rel="alternate" hrefLang="x-default" href={`${BASE_URL}/id${autoCanonicalPath}`} />

      {/* === SITE IDENTITY === */}
      <meta name="author" content="Aturla" />
      <meta name="google-site-verification" content={GOOGLE_VERIFICATION} />
      <meta name="msvalidate.01" content="239D5B55F52980549ED332A84267E36A" />
      <meta name="yandex-verification" content="6d8bc0983180f87f" />
      {keywords && <meta name="keywords" content={keywords} />}

      {/* AI Search Discovery */}
      <link rel="alternate" type="text/plain" href={`${BASE_URL}/llms.txt`} title="LLMs.txt" />
      <link rel="alternate" type="text/plain" href={`${BASE_URL}/llms-full.txt`} title="LLMs-Full.txt" />
      <link rel="alternate" type="application/ld+json" href={`${BASE_URL}/entity.json`} title="Entity JSON-LD" />
      <link rel="alternate" type="application/json" href={`${BASE_URL}/context.json`} title="Site Context" />

      {/* Geo & International Targeting */}
      <meta name="geo.region" content="ID" />
      <meta name="geo.placename" content="Indonesia" />
      <meta name="content-language" content={lang} />
      <meta name="target" content="all" />
      <meta name="distribution" content="global" />
      <meta name="coverage" content="Worldwide" />

      {/* Open Graph */}
      <meta property="og:type" content={ogType} />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={metaDesc} />
      <meta property="og:image" content={absoluteOgImage} />
      <meta property="og:image:secure_url" content={absoluteOgImage} />
      <meta property="og:image:type" content={absoluteOgImage.endsWith('.webp') ? 'image/webp' : absoluteOgImage.endsWith('.png') ? 'image/png' : 'image/jpeg'} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={fullTitle} />
      <meta property="og:locale" content={isID ? 'id_ID' : isMS ? 'ms_MY' : 'en_US'} />
      {SUPPORTED_LOCALES.filter(l => l.code !== lang).map(({ code }) => (
        <meta
          key={code}
          property="og:locale:alternate"
          content={code === 'id' ? 'id_ID' : code === 'ms' ? 'ms_MY' : 'en_US'}
        />
      ))}

      {/* Twitter Card */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:site" content="@aturlastore" />
      <meta name="twitter:creator" content="@aturlastore" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={metaDesc} />
      <meta name="twitter:image" content={absoluteOgImage} />
      <meta name="twitter:image:alt" content={fullTitle} />

      {/* Product-specific OG (for product pages) */}
      {productPrice && ogType === 'product' && (
        <>
          <meta property="product:price:amount" content={productPrice} />
          <meta property="product:price:currency" content={productCurrency} />
          <meta property="product:availability" content={productAvailability} />
          <meta property="og:brand" content="Aturla" />
          {/* Facebook/WhatsApp Product Card */}
          <meta property="og:price:amount" content={productPrice} />
          <meta property="og:price:currency" content={productCurrency} />
          {/* Twitter Product Card Labels */}
          <meta name="twitter:label1" content="Harga" />
          <meta name="twitter:data1" content={`${productCurrency} ${productPrice}`} />
          <meta name="twitter:label2" content="Status" />
          <meta name="twitter:data2" content={productAvailability === 'InStock' ? 'Tersedia' : 'Habis'} />
        </>
      )}

      {/* === PWA & MOBILE === */}
      <meta name="theme-color" content={THEME_COLOR} />
      <meta name="mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-status-bar-style" content="default" />
      <meta name="apple-mobile-web-app-title" content={SITE_NAME} />
      <meta name="application-name" content={SITE_NAME} />
      <meta name="msapplication-TileColor" content={THEME_COLOR} />
      <meta name="msapplication-config" content="/browserconfig.xml" />

      {/* Structured Data */}
      {schemas.map((schema, i) => (
        <script key={i} type="application/ld+json">{JSON.stringify(schema)}</script>
      ))}
    </Helmet>
  );
}

// Trilingual SEO configs - returns config based on current language (id, en, ms)
// eslint-disable-next-line react-refresh/only-export-components
export const getSeoConfigs = (lang: 'id' | 'en' | 'ms' = 'id') => {
  const isID = lang === 'id';
  const isMS = lang === 'ms';

  return {
    home: {
      title: undefined,
      description: undefined,
      canonical: `${BASE_URL}/`,
      keywords: isID
        ? 'buket bunga, buket wisuda, buket ulang tahun, buket anniversary, buket pernikahan, toko bunga, custom bouquet, buket handmade premium, aturla'
        : isMS
          ? 'buket bunga, buket graduasi, buket hari lahir, buket anniversary, buket perkahwinan, kedai bunga, custom bouquet, buket handmade premium, aturla'
          : 'flower bouquet, graduation bouquet, birthday bouquet, anniversary bouquet, wedding bouquet, flower shop, custom bouquet, handmade premium bouquet, aturla',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'Aturla',
        url: BASE_URL,
        logo: `${BASE_URL}/icons/icon-512x512.png`,
        description: isID
          ? 'Toko buket bunga handmade premium untuk wisuda, ulang tahun, anniversary, dan setiap momen spesial.'
          : isMS
            ? 'Kedai buket bunga handmade premium untuk graduasi, hari lahir, anniversary, dan setiap momen istimewa.'
            : 'Premium handmade flower bouquet shop for graduation, birthday, anniversary, and every special moment.',
        sameAs: [
          'https://instagram.com/aturla.store',
          'https://tiktok.com/@aturla.store',
          'https://facebook.com/aturla.store',
        ],
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: isID ? 'layanan pelanggan' : isMS ? 'perkhidmatan pelanggan' : 'customer service',
          telephone: '+62-858-3027-7488',
          availableLanguage: ['Indonesian'],
        },
      },
    },
    products: {
      title: isID
        ? 'Semua Produk Buket Bunga'
        : isMS
          ? 'Semua Produk Buket Bunga'
          : 'All Flower Bouquet Products',
      description: isID
        ? 'Temukan koleksi lengkap buket bunga handmade premium Aturla. Buket wisuda, ulang tahun, anniversary, money bouquet, snack bouquet, dan lebih banyak lagi.'
        : isMS
          ? 'Temui koleksi lengkap buket bunga handmade premium Aturla. Buket graduasi, hari lahir, anniversary, money bouquet, snack bouquet, dan banyak lagi.'
          : 'Explore the full collection of Aturla premium handmade bouquets. Graduation, birthday, anniversary, money bouquet, snack bouquet, and more.',
      canonical: `${BASE_URL}/products`,
      keywords: isID
        ? 'buket bunga premium, buket wisuda, buket ulang tahun, money bouquet, snack bouquet, doll bouquet, hampers'
        : isMS
          ? 'buket bunga premium, buket graduasi, buket hari lahir, money bouquet, snack bouquet'
          : 'premium flower bouquet, graduation bouquet, birthday bouquet, money bouquet, snack bouquet',
    },
    categories: {
      title: isID ? 'Kategori Buket Bunga' : isMS ? 'Kategori Buket Bunga' : 'Bouquet Categories',
      description: isID
        ? 'Jelajahi kategori buket bunga Aturla: Buket Bunga, Money Bouquet, Snack Bouquet, Doll Bouquet, dan Hampers.'
        : isMS
          ? 'Jelajahi kategori buket bunga Aturla: Buket Bunga, Money Bouquet, Snack Bouquet, Doll Bouquet, dan Hampers.'
          : 'Explore Aturla bouquet categories: Flower Bouquet, Money Bouquet, Snack Bouquet, Doll Bouquet, and Hampers.',
      canonical: `${BASE_URL}/categories`,
    },
    cart: {
      title: isID ? 'Keranjang Belanja' : isMS ? 'Troli Beli-Belah' : 'Shopping Cart',
      description: isID
        ? 'Review pesanan buket bunga Anda sebelum checkout. Pembayaran aman dan pengiriman same day tersedia.'
        : isMS
          ? 'Semak pesanan buket bunga anda sebelum checkout. Pembayaran selamat dan penghantaran same day tersedia.'
          : 'Review your flower bouquet order before checkout. Secure payment and same day delivery available.',
      canonical: `${BASE_URL}/cart`,
      noIndex: true,
    },
    caraOrder: {
      title: isID ? 'Cara Order Buket Bunga' : 'How to Order a Bouquet',
      description: isID
        ? 'Panduan lengkap cara pesan buket bunga di Aturla. Mudah, cepat, dan terpercaya.'
        : 'Complete guide on how to order a flower bouquet at Aturla. Easy, fast, and trusted.',
      canonical: `${BASE_URL}/cara-order`,
    },
    faq: {
      title: isID ? 'FAQ – Pertanyaan Umum' : 'FAQ – Frequently Asked Questions',
      description: isID
        ? 'Temukan jawaban pertanyaan umum tentang pemesanan buket, pengiriman, custom bouquet, dan layanan Aturla.'
        : 'Find answers to common questions about bouquet orders, delivery, custom bouquet, and Aturla services.',
      canonical: `${BASE_URL}/faq`,
    },
    terms: {
      title: isID ? 'Syarat & Ketentuan' : 'Terms & Conditions',
      description: isID
        ? 'Baca syarat dan ketentuan layanan Aturla. Informasi lengkap tentang kebijakan pembelian dan pengiriman.'
        : 'Read Aturla terms and conditions. Complete information about purchase and delivery policies.',
      canonical: `${BASE_URL}/terms`,
    },
    privacy: {
      title: isID ? 'Kebijakan Privasi' : 'Privacy Policy',
      description: isID
        ? 'Pelajari bagaimana Aturla melindungi data dan privasi pelanggan kami.'
        : 'Learn how Aturla protects the data and privacy of our customers.',
      canonical: `${BASE_URL}/privacy`,
    },
    refund: {
      title: isID ? 'Kebijakan Pengembalian' : 'Return Policy',
      description: isID
        ? 'Ketahui kebijakan pengembalian dan klaim garansi buket bunga di Aturla.'
        : 'Know Aturla flower bouquet return and warranty claim policy.',
      canonical: `${BASE_URL}/refund`,
    },
    articles: {
      title: isID ? 'Blog & Tips Buket Bunga' : 'Flower Bouquet Blog & Tips',
      description: isID
        ? 'Baca artikel terbaru tentang tips merawat bunga, ide hadiah buket, dan inspirasi dekorasi dari Aturla.'
        : 'Read latest articles about flower care tips, bouquet gift ideas, and decoration inspiration from Aturla.',
      canonical: `${BASE_URL}/articles`,
    },
    login: {
      title: isID ? 'Masuk ke Akun' : 'Login to Account',
      description: isID
        ? 'Masuk ke akun Aturla Anda untuk melacak pesanan dan mengakses fitur eksklusif.'
        : 'Login to your Aturla account to track orders and access exclusive features.',
      canonical: `${BASE_URL}/login`,
      noIndex: true,
    },
    register: {
      title: isID ? 'Daftar Akun Gratis' : 'Free Account Registration',
      description: isID
        ? 'Buat akun Aturla gratis dan nikmati kemudahan berbelanja buket bunga premium.'
        : 'Create a free Aturla account and enjoy the convenience of shopping for premium flower bouquets.',
      canonical: `${BASE_URL}/register`,
      noIndex: true,
    },
    notFound: {
      title: isID ? 'Halaman Tidak Ditemukan' : 'Page Not Found',
      description: isID
        ? 'Maaf, halaman yang Anda cari tidak tersedia. Kembali ke beranda Aturla.'
        : 'Sorry, the page you are looking for is not available. Back to Aturla homepage.',
      noIndex: true,
    },
  };
};
// Keep old static export for backward compatibility (deprecated, use getSeoConfigs instead)
// eslint-disable-next-line react-refresh/only-export-components
export const seoConfigs = getSeoConfigs('id');
