// JSON-LD Schema helpers for rich results

export const serviceSchema = (params: {
  name: string;
  description: string;
  url: string;
  image?: string;
}) => ({
  '@context': 'https://schema.org',
  '@type': 'Service',
  name: params.name,
  description: params.description,
  url: params.url,
  image: params.image || 'https://zuxop.com/og-image.jpg',
  provider: {
    '@type': 'Organization',
    name: 'Zuxop',
    url: 'https://zuxop.com',
  },
  areaServed: {
    '@type': 'Country',
    name: 'Indonesia',
  },
  inLanguage: 'id',
});

export const productSchema = (params: {
  name: string;
  description: string;
  url: string;
  price?: string;
  image?: string;
  sku?: string;
  category?: string;
}) => ({
  '@context': 'https://schema.org',
  '@type': 'Product',
  name: params.name,
  description: params.description,
  url: params.url,
  image: params.image || 'https://zuxop.com/og-image.jpg',
  sku: params.sku,
  category: params.category,
  brand: {
    '@type': 'Brand',
    name: 'Zuxop',
  },
  offers: params.price
    ? {
        '@type': 'Offer',
        priceCurrency: 'IDR',
        price: params.price,
        availability: 'https://schema.org/InStock',
        seller: {
          '@type': 'Organization',
          name: 'Zuxop',
        },
      }
    : undefined,
});

export const breadcrumbSchema = (items: { name: string; url: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.name,
    item: item.url,
  })),
});

export const faqSchema = (faqs: { question: string; answer: string }[]) => ({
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
});

export const organizationSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': 'https://zuxop.com/#organization',
  name: 'Zuxop',
  url: 'https://zuxop.com',
  logo: {
    '@type': 'ImageObject',
    url: 'https://zuxop.com/icons/icon-512x512.png',
    width: 512,
    height: 512,
  },
  description:
    'Marketplace digital terpercaya untuk Apps Premium, Nomor Virtual, Top Up Game, dan Jasa Digital.',
  areaServed: {
    '@type': 'Country',
    name: 'Indonesia',
  },
  inLanguage: 'id',
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer service',
    telephone: '+62-858-3027-7488',
    availableLanguage: ['Indonesian', 'English'],
  },
  sameAs: [
    'https://instagram.com/zuxopstore',
    'https://twitter.com/zuxopstore',
  ],
});

export const websiteSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': 'https://zuxop.com/#website',
  url: 'https://zuxop.com',
  name: 'Zuxop',
  description:
    'Toko digital terlengkap untuk semua kebutuhan digital Indonesia.',
  publisher: {
    '@id': 'https://zuxop.com/#organization',
  },
  inLanguage: 'id',
  potentialAction: {
    '@type': 'SearchAction',
    target: {
      '@type': 'EntryPoint',
      urlTemplate: 'https://zuxop.com/?search={search_term_string}',
    },
    'query-input': 'required name=search_term_string',
  },
});
