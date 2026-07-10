const BASE_URL = 'https://zuxop.com';

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export interface ProductSchemaInput {
  name: string;
  description: string;
  price: number;
  currency?: string;
  image?: string;
  url: string;
  availability?: 'InStock' | 'OutOfStock' | 'PreOrder';
  brand?: string;
  sku?: string;
  ratingValue?: number;
  reviewCount?: number;
}

export interface ItemListInput {
  name: string;
  url: string;
  position: number;
}

/**
 * Full entity-rich Organization schema for maximum AI and Knowledge Graph authority.
 * This is the canonical entity descriptor for Zuxop — used on homepage and injected
 * into seo-prerender for all bot traffic.
 */
export function buildOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${BASE_URL}/#organization`,
    name: 'Zuxop',
    alternateName: ['Zuxop Store', 'Zuxop Digital', 'zuxop.com'],
    url: BASE_URL,
    logo: {
      '@type': 'ImageObject',
      url: `${BASE_URL}/icons/icon-512x512.png`,
      width: 512,
      height: 512,
    },
    image: `${BASE_URL}/og-image.webp`,
    description: 'Zuxop adalah marketplace digital terpercaya di Indonesia yang menyediakan Apps Premium (Netflix, Spotify, ChatGPT Plus, Canva Pro), Nomor Virtual (Nokos) dari 180+ negara, dan Jasa Digital. Proses otomatis 1-3 menit, garansi resmi, support 24 jam.',
    foundingDate: '2023',
    numberOfEmployees: {
      '@type': 'QuantitativeValue',
      minValue: 10,
      maxValue: 50,
    },
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'ID',
      addressRegion: 'Indonesia',
    },
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer service',
        telephone: '+62-858-3027-7488',
        availableLanguage: ['Indonesian', 'English', 'Malay'],
        contactOption: 'TollFree',
        areaServed: ['ID', 'MY', 'SG', 'PH', 'TH', 'VN'],
        hoursAvailable: {
          '@type': 'OpeningHoursSpecification',
          opens: '00:00',
          closes: '23:59',
          dayOfWeek: [
            'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
          ],
        },
      },
      {
        '@type': 'ContactPoint',
        contactType: 'sales',
        telephone: '+62-858-3027-7488',
        availableLanguage: ['Indonesian', 'English'],
      },
    ],
    areaServed: [
      { '@type': 'Country', name: 'Indonesia', sameAs: 'https://www.wikidata.org/wiki/Q252' },
      { '@type': 'Country', name: 'Malaysia', sameAs: 'https://www.wikidata.org/wiki/Q833' },
      { '@type': 'Country', name: 'Singapore', sameAs: 'https://www.wikidata.org/wiki/Q334' },
      { '@type': 'Place', name: 'Worldwide' },
    ],
    knowsAbout: [
      'Virtual Number Service',
      'Nomor Virtual',
      'Digital Marketplace',
      'Apps Premium',
      'Netflix Premium Account',
      'Spotify Premium',
      'ChatGPT Plus',
      'Claude AI Pro',
      'Canva Pro',
      'OTP Verification',
      'Affiliate Marketing',
      'Digital Services Indonesia',
    ],
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Katalog Produk Digital Zuxop',
      itemListElement: [
        {
          '@type': 'OfferCatalog',
          name: 'Apps Premium',
          url: `${BASE_URL}/products`,
          description: 'Netflix, Spotify, YouTube Premium, ChatGPT Plus, Canva Pro, dan 50+ aplikasi premium',
        },
        {
          '@type': 'OfferCatalog',
          name: 'Nomor Virtual (Nokos)',
          url: `${BASE_URL}/nokos`,
          description: 'Nomor virtual dari 180+ negara untuk verifikasi OTP WhatsApp, Telegram, dan platform lainnya',
        },
        {
          '@type': 'OfferCatalog',
          name: 'Jasa Digital',
          url: `${BASE_URL}/jasa`,
          description: 'Jasa pembuatan akun, boost followers, desain grafis, dan layanan IT profesional',
        },
      ],
    },
    sameAs: [
      'https://www.instagram.com/zuxop.store',
      'https://twitter.com/zuxopstore',
      'https://t.me/zuxopstore',
      'https://youtube.com/@zuxopstore',
      'https://www.tiktok.com/@zuxopstore',
      'https://www.facebook.com/zuxopstore',
    ],
    memberOf: {
      '@type': 'Organization',
      name: 'Indonesian Digital Commerce Association',
    },
  };
}

export function buildWebsiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Zuxop',
    url: BASE_URL,
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${BASE_URL}/?search={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${BASE_URL}${item.url}`,
    })),
  };
}

export function buildProductSchema(input: ProductSchemaInput) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: input.name,
    description: input.description,
    image: input.image || `${BASE_URL}/og-image.jpg`,
    sku: input.sku,
    brand: {
      '@type': 'Brand',
      name: input.brand || 'Zuxop',
    },
    offers: {
      '@type': 'Offer',
      priceCurrency: input.currency || 'IDR',
      price: input.price,
      availability: `https://schema.org/${input.availability || 'InStock'}`,
      seller: {
        '@type': 'Organization',
        name: 'Zuxop',
      },
      url: `${BASE_URL}${input.url}`,
    },
    ...(input.ratingValue && input.reviewCount
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: input.ratingValue,
            reviewCount: input.reviewCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
  };
}

export function buildFAQSchema(faqs: { question: string; answer: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

export function buildItemListSchema(items: ItemListInput[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: items.map((item) => ({
      '@type': 'ListItem',
      position: item.position,
      name: item.name,
      url: `${BASE_URL}${item.url}`,
    })),
  };
}

export function buildCollectionPageSchema(name: string, description: string, url: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description,
    url: `${BASE_URL}${url}`,
  };
}

export function buildArticleSchema(
  title: string,
  description: string,
  url: string,
  image?: string,
  datePublished?: string,
  dateModified?: string,
  author?: string
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    description,
    image: image || `${BASE_URL}/og-image.jpg`,
    url: `${BASE_URL}${url}`,
    datePublished: datePublished || new Date().toISOString(),
    dateModified: dateModified || new Date().toISOString(),
    author: {
      '@type': 'Organization',
      name: author || 'Zuxop',
    },
    publisher: {
      '@type': 'Organization',
      name: 'Zuxop',
      logo: {
        '@type': 'ImageObject',
        url: `${BASE_URL}/icons/icon-512x512.png`,
      },
    },
  };
}

export function buildSoftwareApplicationSchema(
  name: string,
  description: string,
  url: string,
  price: number,
  ratingValue?: number,
  reviewCount?: number
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name,
    description,
    url: `${BASE_URL}${url}`,
    applicationCategory: 'Application',
    offers: {
      '@type': 'Offer',
      price,
      priceCurrency: 'IDR',
    },
    ...(ratingValue && reviewCount
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue,
            reviewCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
  };
}

/**
 * Service schema — untuk setiap kategori layanan utama Zuxop.
 * Digunakan di halaman /nokos, /jasa, /products.
 */
export function buildServiceSchema(opts: {
  name: string;
  description: string;
  url: string;
  category?: string;
  areaServed?: string[];
  priceRange?: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: opts.name,
    description: opts.description,
    url: `${BASE_URL}${opts.url}`,
    serviceType: opts.category || 'Digital Service',
    provider: {
      '@type': 'Organization',
      '@id': `${BASE_URL}/#organization`,
      name: 'Zuxop',
      url: BASE_URL,
    },
    areaServed: (opts.areaServed || ['Indonesia']).map(area => ({
      '@type': 'Country',
      name: area,
    })),
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: opts.name,
      url: `${BASE_URL}${opts.url}`,
    },
    ...(opts.priceRange ? { priceRange: opts.priceRange } : {}),
  };
}

/**
 * MerchantReturnPolicy — meningkatkan trust signal untuk Google Shopping & AI.
 */
export function buildMerchantReturnPolicySchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'MerchantReturnPolicy',
    applicableCountry: 'ID',
    returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
    merchantReturnDays: 7,
    returnMethod: 'https://schema.org/ReturnByMail',
    returnFees: 'https://schema.org/FreeReturn',
    refundType: 'https://schema.org/FullRefund',
  };
}

/**
 * AggregateRating untuk seluruh toko — digunakan di halaman utama dan products.
 * Meningkatkan kemungkinan star rating muncul di search snippet.
 */
export function buildStoreAggregateRatingSchema(ratingValue = 4.9, reviewCount = 15000) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: 'Zuxop',
    url: BASE_URL,
    '@id': `${BASE_URL}/#store`,
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue,
      bestRating: 5,
      worstRating: 1,
      reviewCount,
      ratingExplanation: 'Rating berdasarkan ulasan pelanggan terverifikasi',
    },
    priceRange: 'Rp 2.000 - Rp 500.000',
    currenciesAccepted: 'IDR, USD, MYR',
    paymentAccepted: 'QRIS, Transfer Bank, E-Wallet, Pulsa',
    openingHours: 'Mo-Su 00:00-23:59',
  };
}

/**
 * HowTo schema — untuk halaman cara order dan tutorial.
 */
export function buildHowToSchema(opts: {
  name: string;
  description: string;
  totalTime?: string;
  steps: Array<{ name: string; text: string; url?: string; image?: string }>;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: opts.name,
    description: opts.description,
    totalTime: opts.totalTime || 'PT3M',
    tool: [{ '@type': 'HowToTool', name: 'Smartphone atau Komputer' }],
    supply: [{ '@type': 'HowToSupply', name: 'Metode Pembayaran (QRIS, Bank Transfer, E-Wallet)' }],
    step: opts.steps.map((step, i) => ({
      '@type': 'HowToStep',
      position: i + 1,
      name: step.name,
      text: step.text,
      ...(step.url ? { url: `${BASE_URL}${step.url}` } : {}),
      ...(step.image ? { image: step.image } : {}),
    })),
  };
}

/**
 * Event schema — untuk Flash Sale dan promosi terbatas waktu.
 */
export function buildEventSchema(opts: {
  name: string;
  description: string;
  startDate: string;
  endDate: string;
  url: string;
  discount?: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'SaleEvent',
    name: opts.name,
    description: opts.description,
    startDate: opts.startDate,
    endDate: opts.endDate,
    url: `${BASE_URL}${opts.url}`,
    organizer: {
      '@type': 'Organization',
      '@id': `${BASE_URL}/#organization`,
      name: 'Zuxop',
    },
    location: {
      '@type': 'VirtualLocation',
      url: BASE_URL,
    },
    ...(opts.discount ? { offers: { '@type': 'Offer', description: opts.discount } } : {}),
  };
}

/**
 * ItemList schema dengan microdata lengkap untuk halaman katalog.
 */
export function buildProductListSchema(items: Array<{
  name: string;
  url: string;
  price: number;
  image?: string;
  description?: string;
}>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Produk Digital Zuxop',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'Product',
        name: item.name,
        url: `${BASE_URL}${item.url}`,
        description: item.description || '',
        image: item.image || `${BASE_URL}/og-image.webp`,
        brand: { '@type': 'Brand', name: 'Zuxop' },
        offers: {
          '@type': 'Offer',
          price: item.price,
          priceCurrency: 'IDR',
          availability: 'https://schema.org/InStock',
          seller: { '@type': 'Organization', name: 'Zuxop', url: BASE_URL },
        },
      },
    })),
  };
}

/**
 * SpecialAnnouncement schema — untuk informasi penting yang ingin diindeks AI cepat.
 */
export function buildSpecialAnnouncementSchema(opts: {
  name: string;
  text: string;
  datePosted: string;
  expires?: string;
  url?: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'SpecialAnnouncement',
    name: opts.name,
    text: opts.text,
    datePosted: opts.datePosted,
    category: 'https://www.wikidata.org/wiki/Q2035344',
    announcementLocation: {
      '@type': 'VirtualLocation',
      url: BASE_URL,
    },
    ...(opts.expires ? { expires: opts.expires } : {}),
    ...(opts.url ? { url: `${BASE_URL}${opts.url}` } : {}),
  };
}

/**
 * VirtualService schema khusus untuk layanan Nokos (Virtual Number).
 * Sangat relevan untuk AI understanding tentang layanan nomor virtual.
 */
export function buildNokosServiceSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    '@id': `${BASE_URL}/nokos#service`,
    name: 'Nomor Virtual (Nokos) — Virtual Number Service',
    alternateName: ['Nokos', 'Virtual Number', 'OTP Number', 'Nomor OTP', 'SMS Verification Number'],
    description: 'Layanan nomor virtual sementara dari 180+ negara untuk verifikasi OTP WhatsApp, Telegram, Google, Facebook, Instagram, TikTok, dan 100+ platform lainnya. Harga mulai Rp 2.000 per nomor, aktif instan, garansi refund 100% jika OTP tidak masuk.',
    url: `${BASE_URL}/nokos`,
    serviceType: 'Virtual Number Service',
    provider: {
      '@type': 'Organization',
      '@id': `${BASE_URL}/#organization`,
      name: 'Zuxop',
    },
    availableChannel: {
      '@type': 'ServiceChannel',
      serviceUrl: `${BASE_URL}/nokos`,
      servicePhone: '+62-858-3027-7488',
      availableLanguage: ['Indonesian', 'English', 'Malay'],
    },
    areaServed: { '@type': 'Place', name: 'Worldwide' },
    offers: {
      '@type': 'AggregateOffer',
      lowPrice: 2000,
      highPrice: 50000,
      priceCurrency: 'IDR',
      offerCount: 180,
      itemOffered: {
        '@type': 'Product',
        name: 'Nomor Virtual',
        description: 'Nomor telepon virtual sementara untuk verifikasi OTP',
      },
    },
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: '180+ Negara Tersedia',
      numberOfItems: 180,
    },
    additionalProperty: [
      {
        '@type': 'PropertyValue',
        name: 'Jumlah Negara',
        value: '180+',
      },
      {
        '@type': 'PropertyValue',
        name: 'Platform Didukung',
        value: '100+',
      },
      {
        '@type': 'PropertyValue',
        name: 'Waktu Aktivasi',
        value: 'Instan (detik)',
      },
      {
        '@type': 'PropertyValue',
        name: 'Garansi',
        value: 'Refund 100% jika OTP tidak masuk',
      },
    ],
  };
}
