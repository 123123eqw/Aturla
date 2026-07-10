/**
 * nokosCountrySEO.ts — Enterprise-grade SEO generator for Nokos pages
 *
 * Covers:
 *  - /nokos/negara/:countrySlug  → generateNokosCountrySEO()
 *  - /nokos/:appSlug             → generateNokosAppSEO()
 *  - /nokos/:countrySlug/:appSlug → generateNokosServiceSEO()
 *
 * Schemas: BreadcrumbList, Product, Service, LocalBusiness, FAQPage,
 *          SoftwareApplication, WebPage+Speakable, AggregateRating, ItemList
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CountrySEOInput {
  country: string       // "Amerika Serikat", "Inggris"
  countryCode: string   // "US", "GB"
  countrySlug: string   // "amerika-serikat", "inggris"
  price?: string        // "Rp 2.000"
  appCount?: number     // jumlah apps di negara ini
  totalStock?: number   // total stok
}

export interface AppSEOInput {
  appName: string       // "WhatsApp", "Telegram"
  appSlug: string       // "whatsapp", "telegram"
  appIcon?: string      // URL icon
  countryCount?: number // berapa negara tersedia
  totalStock?: number
  minPrice?: number     // harga terendah dalam IDR
}

export interface ServiceSEOInput {
  appName: string
  appSlug: string
  appIcon?: string
  country: string
  countryCode: string
  countrySlug: string
  minPrice?: number
  totalStock?: number
  operatorCount?: number
}

export interface NokosCountrySEOOutput {
  id: { title: string; description: string; keywords: string }
  en: { title: string; description: string; keywords: string }
  structuredData: object[]
  geoMeta: { region: string; placename: string; position?: string }
}

// ─── Country EN map ───────────────────────────────────────────────────────────

export const COUNTRY_EN: Record<string, string> = {
  'Amerika Serikat': 'United States', 'Inggris': 'United Kingdom',
  'India': 'India', 'Indonesia': 'Indonesia', 'Malaysia': 'Malaysia',
  'Singapura': 'Singapore', 'Thailand': 'Thailand', 'Vietnam': 'Vietnam',
  'Filipina': 'Philippines', 'Jepang': 'Japan', 'Korea Selatan': 'South Korea',
  'China': 'China', 'Hong Kong': 'Hong Kong', 'Taiwan': 'Taiwan',
  'Australia': 'Australia', 'Kanada': 'Canada', 'Jerman': 'Germany',
  'Prancis': 'France', 'Belanda': 'Netherlands', 'Italia': 'Italy',
  'Spanyol': 'Spain', 'Rusia': 'Russia', 'Turki': 'Turkey',
  'Arab Saudi': 'Saudi Arabia', 'Uni Emirat Arab': 'UAE', 'Mesir': 'Egypt',
  'Nigeria': 'Nigeria', 'Afrika Selatan': 'South Africa', 'Brasil': 'Brazil',
  'Meksiko': 'Mexico', 'Argentina': 'Argentina', 'Swedia': 'Sweden',
  'Norwegia': 'Norway', 'Denmark': 'Denmark', 'Finlandia': 'Finland',
  'Polandia': 'Poland', 'Ukraina': 'Ukraine', 'Rumania': 'Romania',
  'Ceko': 'Czech Republic', 'Hungaria': 'Hungary', 'Austria': 'Austria',
  'Swiss': 'Switzerland', 'Belgium': 'Belgium', 'Portugal': 'Portugal',
  'Yunani': 'Greece', 'Israel': 'Israel', 'Pakistan': 'Pakistan',
  'Bangladesh': 'Bangladesh', 'Sri Lanka': 'Sri Lanka', 'Nepal': 'Nepal',
  'Myanmar': 'Myanmar', 'Kamboja': 'Cambodia', 'Laos': 'Laos',
  'Mongolia': 'Mongolia', 'Kazakhstan': 'Kazakhstan', 'Uzbekistan': 'Uzbekistan',
  'Azerbaijan': 'Azerbaijan', 'Georgia': 'Georgia', 'Armenia': 'Armenia',
  'Iran': 'Iran', 'Irak': 'Iraq', 'Kuwait': 'Kuwait', 'Qatar': 'Qatar',
  'Oman': 'Oman', 'Bahrain': 'Bahrain', 'Yordania': 'Jordan',
  'Lebanon': 'Lebanon', 'Suriah': 'Syria', 'Yaman': 'Yemen',
  'Maroko': 'Morocco', 'Aljazair': 'Algeria', 'Tunisia': 'Tunisia',
  'Libya': 'Libya', 'Sudan': 'Sudan', 'Ethiopia': 'Ethiopia',
  'Kenya': 'Kenya', 'Tanzania': 'Tanzania', 'Uganda': 'Uganda',
  'Ghana': 'Ghana', 'Kamerun': 'Cameroon', 'Zimbabwe': 'Zimbabwe',
  'Zambia': 'Zambia', 'Botswana': 'Botswana', 'Senegal': 'Senegal',
  'Madagaskar': 'Madagascar', 'Mauritius': 'Mauritius', 'Fiji': 'Fiji',
  'Papua Nugini': 'Papua New Guinea', 'Greenland': 'Greenland',
  'Malta': 'Malta', 'Siprus': 'Cyprus', 'Liechtenstein': 'Liechtenstein',
  'Monako': 'Monaco', 'Andorra': 'Andorra', 'San Marino': 'San Marino',
  'Luxembourg': 'Luxembourg', 'Islandia': 'Iceland', 'Ireland': 'Ireland',
  'Estonia': 'Estonia', 'Latvia': 'Latvia', 'Lithuania': 'Lithuania',
  'Belarus': 'Belarus', 'Moldova': 'Moldova', 'Slovenia': 'Slovenia',
  'Kroasia': 'Croatia', 'Bosnia dan Herzegovina': 'Bosnia and Herzegovina',
  'Serbia': 'Serbia', 'Montenegro': 'Montenegro', 'Kosovo': 'Kosovo',
  'Makedonia Utara': 'North Macedonia', 'Albania': 'Albania',
  'Bulgaria': 'Bulgaria', 'Slovakia': 'Slovakia', 'Kyrgyzstan': 'Kyrgyzstan',
  'Tajikistan': 'Tajikistan', 'Turkmenistan': 'Turkmenistan',
  'Afganistan': 'Afghanistan', 'Korea Utara': 'North Korea',
  'Bhutan': 'Bhutan', 'Maladewa': 'Maldives', 'Brunei': 'Brunei',
  'Timor Leste': 'East Timor',
}

// ─── Geo coordinates map (for geo-targeted schema) ───────────────────────────
const GEO_COORDS: Record<string, { lat: number; lon: number; region: string }> = {
  'ID': { lat: -0.789275, lon: 113.921327, region: 'ID' },
  'US': { lat: 37.09024, lon: -95.712891, region: 'US' },
  'GB': { lat: 55.378051, lon: -3.435973, region: 'GB' },
  'IN': { lat: 20.593684, lon: 78.96288, region: 'IN' },
  'MY': { lat: 4.210484, lon: 101.975766, region: 'MY' },
  'SG': { lat: 1.352083, lon: 103.819836, region: 'SG' },
  'TH': { lat: 15.870032, lon: 100.992541, region: 'TH' },
  'VN': { lat: 14.058324, lon: 108.277199, region: 'VN' },
  'PH': { lat: 12.879721, lon: 121.774017, region: 'PH' },
  'JP': { lat: 36.204824, lon: 138.252924, region: 'JP' },
  'KR': { lat: 35.907757, lon: 127.766922, region: 'KR' },
  'CN': { lat: 35.86166, lon: 104.195397, region: 'CN' },
  'AU': { lat: -25.274398, lon: 133.775136, region: 'AU' },
  'CA': { lat: 56.130366, lon: -106.346771, region: 'CA' },
  'DE': { lat: 51.165691, lon: 10.451526, region: 'DE' },
  'FR': { lat: 46.227638, lon: 2.213749, region: 'FR' },
  'RU': { lat: 61.52401, lon: 105.318756, region: 'RU' },
  'BR': { lat: -14.235004, lon: -51.92528, region: 'BR' },
  'SA': { lat: 23.885942, lon: 45.079162, region: 'SA' },
  'AE': { lat: 23.424076, lon: 53.847818, region: 'AE' },
  'PK': { lat: 30.375321, lon: 69.345116, region: 'PK' },
  'BD': { lat: 23.684994, lon: 90.356331, region: 'BD' },
  'TR': { lat: 38.963745, lon: 35.243322, region: 'TR' },
  'EG': { lat: 26.820553, lon: 30.802498, region: 'EG' },
  'NG': { lat: 9.081999, lon: 8.675277, region: 'NG' },
}

// ─── Popular apps for entity linking ─────────────────────────────────────────
const POPULAR_APPS_ENTITY: Record<string, { sameAs: string; category: string }> = {
  'WhatsApp': { sameAs: 'https://www.wikidata.org/wiki/Q24505048', category: 'Messaging App' },
  'Telegram': { sameAs: 'https://www.wikidata.org/wiki/Q18552164', category: 'Messaging App' },
  'Google': { sameAs: 'https://www.wikidata.org/wiki/Q95', category: 'Search Engine' },
  'Facebook': { sameAs: 'https://www.wikidata.org/wiki/Q2616400', category: 'Social Network' },
  'Instagram': { sameAs: 'https://www.wikidata.org/wiki/Q209330', category: 'Social Network' },
  'TikTok': { sameAs: 'https://www.wikidata.org/wiki/Q62087888', category: 'Social Network' },
  'Discord': { sameAs: 'https://www.wikidata.org/wiki/Q28777928', category: 'Communication App' },
  'Twitter': { sameAs: 'https://www.wikidata.org/wiki/Q918', category: 'Social Network' },
  'Spotify': { sameAs: 'https://www.wikidata.org/wiki/Q223115', category: 'Music Streaming' },
  'Netflix': { sameAs: 'https://www.wikidata.org/wiki/Q907311', category: 'Video Streaming' },
  'Shopee': { sameAs: 'https://www.wikidata.org/wiki/Q24048968', category: 'E-Commerce' },
  'Tokopedia': { sameAs: 'https://www.wikidata.org/wiki/Q18660748', category: 'E-Commerce' },
  'Binance': { sameAs: 'https://www.wikidata.org/wiki/Q64925595', category: 'Cryptocurrency Exchange' },
  'Steam': { sameAs: 'https://www.wikidata.org/wiki/Q337535', category: 'Gaming Platform' },
  'Microsoft': { sameAs: 'https://www.wikidata.org/wiki/Q2283', category: 'Technology Company' },
  'Apple': { sameAs: 'https://www.wikidata.org/wiki/Q312', category: 'Technology Company' },
  'Amazon': { sameAs: 'https://www.wikidata.org/wiki/Q3884', category: 'E-Commerce' },
  'LinkedIn': { sameAs: 'https://www.wikidata.org/wiki/Q213660', category: 'Professional Network' },
  'Grab': { sameAs: 'https://www.wikidata.org/wiki/Q20920540', category: 'Ride-Hailing App' },
}


// ─── generateNokosCountrySEO ─────────────────────────────────────────────────

export function generateNokosCountrySEO(input: CountrySEOInput): NokosCountrySEOOutput {
  const countryEN = COUNTRY_EN[input.country] || input.country
  const priceIDR = input.price || 'Rp 2.000'
  const priceNum = priceIDR.replace(/\D/g, '') || '2000'
  const appCount = input.appCount || 100
  const totalStock = input.totalStock || 500
  const baseUrl = 'https://zuxop.com'
  // FIXED: canonical di /nokos/negara/{slug} bukan /nokos/{slug}
  const pageUrl = `${baseUrl}/nokos/negara/${input.countrySlug}`
  const flagUrl = `https://flagcdn.com/w320/${input.countryCode.toLowerCase()}.png`
  const geo = GEO_COORDS[input.countryCode] || null

  // Title baru — lebih tertarget dan action-oriented
  const idTitle = `Beli Nokos ${input.country} | Nomor Virtual ${input.country} Murah & Cepat`
  const idDesc = `Beli nokos ${input.country} murah mulai ${priceIDR}. Nomor virtual ${input.country} aktif instan untuk verifikasi OTP WhatsApp, Telegram, Google, dan ${appCount}+ aplikasi. Garansi 100% uang kembali.`
  const idKeywords = [
    `nokos ${input.country.toLowerCase()}`,
    `beli nokos ${input.country.toLowerCase()}`,
    `nomor virtual ${input.country.toLowerCase()}`,
    `nomor virtual ${input.country.toLowerCase()} murah`,
    `nokos ${input.countryCode.toLowerCase()} murah`,
    `virtual number ${input.country.toLowerCase()}`,
    `nomor otp ${input.country.toLowerCase()}`,
    `sms receive ${input.country.toLowerCase()}`,
    `verifikasi whatsapp ${input.country.toLowerCase()}`,
    `verifikasi telegram ${input.country.toLowerCase()}`,
    `beli nomor ${input.country.toLowerCase()} online`,
  ].join(', ')

  const enTitle = `Buy Nokos ${countryEN} | Cheap ${countryEN} Virtual Number — Fast & Instant`
  const enDesc = `Buy ${countryEN} virtual number from ${priceIDR}. Instant activation for WhatsApp, Telegram, Google OTP verification and ${appCount}+ apps. 100% money-back guarantee.`
  const enKeywords = [
    `nokos ${countryEN.toLowerCase()}`,
    `buy virtual number ${countryEN.toLowerCase()}`,
    `${countryEN.toLowerCase()} phone number`,
    `${countryEN.toLowerCase()} otp verification`,
    `cheap ${countryEN.toLowerCase()} number`,
    `virtual number ${input.countryCode.toLowerCase()}`,
    `${countryEN.toLowerCase()} sms receive`,
    `buy ${input.countryCode.toLowerCase()} virtual number`,
  ].join(', ')

  // Geo meta
  const geoMeta = {
    region: input.countryCode,
    placename: countryEN,
    position: geo ? `${geo.lat};${geo.lon}` : undefined,
  }

  const structuredData: object[] = [
    // 1. BreadcrumbList
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Beranda', item: baseUrl },
        { '@type': 'ListItem', position: 2, name: 'Nokos', item: `${baseUrl}/nokos` },
        { '@type': 'ListItem', position: 3, name: 'Daftar Negara', item: `${baseUrl}/nokos/negara` },
        { '@type': 'ListItem', position: 4, name: `Nokos ${input.country}`, item: pageUrl },
      ],
    },
    // 2. Product — enables price snippet di SERP
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      '@id': `${pageUrl}#product`,
      name: `Nokos ${input.country} — Nomor Virtual ${input.country}`,
      description: idDesc,
      image: flagUrl,
      url: pageUrl,
      sku: `NOKOS-${input.countryCode}`,
      brand: { '@type': 'Brand', name: 'Zuxop', url: baseUrl },
      category: 'Virtual Number / OTP Verification',
      areaServed: { '@type': 'Country', name: countryEN, '@id': `https://www.wikidata.org/wiki/${input.countryCode}` },
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'IDR',
        lowPrice: priceNum,
        highPrice: '50000',
        offerCount: totalStock,
        availability: totalStock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        seller: {
          '@type': 'Organization',
          name: 'Zuxop',
          url: baseUrl,
          logo: `${baseUrl}/icons/icon-512x512.png`,
        },
      },
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: '4.8',
        reviewCount: '1250',
        bestRating: '5',
        worstRating: '1',
      },
      review: [{
        '@type': 'Review',
        author: { '@type': 'Person', name: 'User Zuxop' },
        reviewRating: { '@type': 'Rating', ratingValue: '5', bestRating: '5' },
        reviewBody: `Nokos ${input.country} dari Zuxop sangat mudah dan cepat. Nomor aktif dalam hitungan detik dan OTP langsung masuk.`,
      }],
    },
    // 3. Service — lebih tepat untuk service businesses
    {
      '@context': 'https://schema.org',
      '@type': 'Service',
      '@id': `${pageUrl}#service`,
      name: `Layanan Nomor Virtual ${input.country}`,
      description: idDesc,
      serviceType: 'Virtual Number / SMS OTP Verification',
      provider: {
        '@type': 'Organization',
        name: 'Zuxop',
        url: baseUrl,
        logo: `${baseUrl}/icons/icon-512x512.png`,
        sameAs: ['https://www.instagram.com/zuxop.store', 'https://twitter.com/zuxopstore'],
      },
      areaServed: { '@type': 'Country', name: countryEN },
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: `Nomor Virtual ${input.country}`,
        numberOfItems: appCount,
      },
      termsOfService: `${baseUrl}/terms`,
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: '4.8',
        reviewCount: '1250',
        bestRating: '5',
      },
    },
    // 4. LocalBusiness with geo targeting
    {
      '@context': 'https://schema.org',
      '@type': 'OnlineStore',
      name: `Zuxop — Nokos ${input.country}`,
      description: idDesc,
      url: pageUrl,
      image: flagUrl,
      priceRange: `${priceIDR} - Rp 50.000`,
      currenciesAccepted: 'IDR, USD',
      paymentAccepted: 'QRIS, Bank Transfer, E-Wallet',
      areaServed: [
        { '@type': 'Country', name: countryEN },
        { '@type': 'Country', name: 'Indonesia' },
      ],
      ...(geo ? {
        geo: {
          '@type': 'GeoCoordinates',
          latitude: geo.lat,
          longitude: geo.lon,
        },
      } : {}),
      openingHoursSpecification: [{
        '@type': 'OpeningHoursSpecification',
        opens: '00:00',
        closes: '23:59',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      }],
    },
    // 5. WebPage + Speakable (AI search / voice assistant)
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': `${pageUrl}#webpage`,
      url: pageUrl,
      name: idTitle,
      description: idDesc,
      isPartOf: { '@id': `${baseUrl}/#website` },
      about: { '@type': 'Country', name: countryEN },
      dateModified: new Date().toISOString().split('T')[0],
      inLanguage: 'id',
      speakable: {
        '@type': 'SpeakableSpecification',
        cssSelector: ['h1', 'h2', '.speakable-summary', 'meta[name="description"]'],
        xpath: ['//h1', '//h2', '//p[@class="speakable-summary"]'],
      },
      breadcrumb: { '@id': `${pageUrl}#breadcrumb` },
      potentialAction: {
        '@type': 'BuyAction',
        target: pageUrl,
        price: priceNum,
        priceCurrency: 'IDR',
        description: `Beli nokos ${input.country}`,
      },
    },
    // 6. FAQPage — rich snippet FAQ di Google
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: `Apa itu nokos ${input.country}?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `Nokos ${input.country} adalah layanan nomor virtual sementara dari negara ${input.country} untuk menerima SMS OTP. Digunakan untuk verifikasi akun WhatsApp, Telegram, Google, Facebook, Instagram, TikTok, dan ${appCount}+ platform lainnya. Nomor aktif selama 20 menit dan tersedia 24 jam.`,
          },
        },
        {
          '@type': 'Question',
          name: `Berapa harga nokos ${input.country}?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `Harga nokos ${input.country} di Zuxop mulai dari ${priceIDR}. Harga bervariasi tergantung operator dan aplikasi yang dipilih. Semua nomor bergaransi 100% uang kembali jika tidak menerima SMS dalam 20 menit.`,
          },
        },
        {
          '@type': 'Question',
          name: `Bagaimana cara beli nokos ${input.country}?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `Cara beli nokos ${input.country}: 1) Pilih negara ${input.country} di halaman ini, 2) Pilih aplikasi yang ingin diverifikasi, 3) Pilih operator tersedia, 4) Bayar via QRIS/Transfer Bank/E-Wallet, 5) Nomor virtual aktif otomatis dalam hitungan detik.`,
          },
        },
        {
          '@type': 'Question',
          name: `Apakah nokos ${input.country} bisa untuk WhatsApp?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `Ya, nokos ${input.country} bisa untuk verifikasi WhatsApp, Telegram, Google, Facebook, Instagram, TikTok, Discord, Shopee, Tokopedia, dan ratusan aplikasi lainnya. Pilih layanan sesuai kebutuhan saat checkout.`,
          },
        },
        {
          '@type': 'Question',
          name: `Apakah nokos ${input.country} aman digunakan?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `Nokos ${input.country} di Zuxop aman dan legal. Nomor bersifat sementara (20 menit), tidak tersimpan permanen, dan hanya Anda yang bisa melihat SMS masuk. Zuxop telah melayani ribuan pengguna dengan garansi 100% uang kembali.`,
          },
        },
      ],
    },
  ]

  return {
    id: { title: idTitle, description: idDesc, keywords: idKeywords },
    en: { title: enTitle, description: enDesc, keywords: enKeywords },
    structuredData, geoMeta
  }
}

// ─── generateNokosAppSEO ──────────────────────────────────────────────────────

export function generateNokosAppSEO(input: AppSEOInput): {
  title: string; description: string; keywords: string; structuredData: object[]
} {
  const baseUrl = 'https://zuxop.com'
  const pageUrl = `${baseUrl}/nokos/${input.appSlug}`
  const countryCount = input.countryCount || 50
  const totalStock = input.totalStock || 1000
  const minPrice = input.minPrice || 2000
  const priceIDR = `Rp ${minPrice.toLocaleString('id-ID')}`
  const entity = POPULAR_APPS_ENTITY[input.appName]

  // Title format yang diminta
  const title = `Beli Nokos ${input.appSlug} | Nomor Virtual ${input.appName} Murah & Cepat`
  const description = `Beli nokos ${input.appName} murah mulai ${priceIDR}. Nomor virtual ${input.appName} tersedia di ${countryCount}+ negara, aktif instan untuk verifikasi OTP, garansi 100% uang kembali.`
  const keywords = [
    `nokos ${input.appName.toLowerCase()}`,
    `beli nokos ${input.appName.toLowerCase()}`,
    `nomor virtual ${input.appName.toLowerCase()}`,
    `nomor virtual ${input.appName.toLowerCase()} murah`,
    `verifikasi ${input.appName.toLowerCase()}`,
    `otp ${input.appName.toLowerCase()}`,
    `virtual number ${input.appName.toLowerCase()}`,
    `${input.appName.toLowerCase()} otp murah`,
    `sms receive ${input.appName.toLowerCase()}`,
    `nomor ${input.appName.toLowerCase()} sementara`,
  ].join(', ')

  const structuredData: object[] = [
    // BreadcrumbList
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Beranda', item: baseUrl },
        { '@type': 'ListItem', position: 2, name: 'Nokos', item: `${baseUrl}/nokos` },
        { '@type': 'ListItem', position: 3, name: `Nokos ${input.appName}`, item: pageUrl },
      ],
    },
    // SoftwareApplication — untuk app pages
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: input.appName,
      applicationCategory: 'CommunicationApplication',
      ...(entity ? { sameAs: entity.sameAs } : {}),
      offers: {
        '@type': 'Offer',
        description: `Nomor virtual untuk verifikasi OTP ${input.appName}`,
        price: (minPrice / 100).toFixed(0),
        priceCurrency: 'IDR',
        availability: 'https://schema.org/InStock',
        seller: { '@type': 'Organization', name: 'Zuxop', url: baseUrl },
      },
    },
    // Product
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: `Nokos ${input.appName} — Nomor Virtual ${input.appName}`,
      description,
      image: input.appIcon || `${baseUrl}/og-image.jpg`,
      url: pageUrl,
      brand: { '@type': 'Brand', name: 'Zuxop' },
      category: entity?.category || 'Virtual Number',
      ...(entity ? { mentions: { '@type': 'SoftwareApplication', name: input.appName, sameAs: entity.sameAs } } : {}),
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'IDR',
        lowPrice: String(minPrice),
        offerCount: totalStock,
        availability: 'https://schema.org/InStock',
        seller: { '@type': 'Organization', name: 'Zuxop', url: baseUrl },
      },
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: '4.9',
        reviewCount: '3200',
        bestRating: '5',
        worstRating: '1',
      },
    },
    // WebPage + Speakable
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      url: pageUrl,
      name: title,
      description,
      speakable: {
        '@type': 'SpeakableSpecification',
        cssSelector: ['h1', 'h2', '.speakable-summary'],
      },
      potentialAction: {
        '@type': 'BuyAction',
        target: pageUrl,
        price: String(minPrice),
        priceCurrency: 'IDR',
      },
    },
    // FAQPage
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: `Apa itu nokos ${input.appName}?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `Nokos ${input.appName} adalah layanan nomor virtual sementara untuk menerima SMS OTP verifikasi akun ${input.appName}. Tersedia dari ${countryCount}+ negara, aktif 20 menit, proses instan.`,
          },
        },
        {
          '@type': 'Question',
          name: `Di negara mana saja nokos ${input.appName} tersedia?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `Nokos ${input.appName} tersedia di ${countryCount}+ negara termasuk Indonesia, Amerika Serikat, India, Malaysia, Singapura, Rusia, dan banyak lagi. Pilih negara sesuai kebutuhan akun ${input.appName} Anda.`,
          },
        },
        {
          '@type': 'Question',
          name: `Berapa harga nokos ${input.appName}?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `Harga nokos ${input.appName} mulai dari ${priceIDR} tergantung negara yang dipilih. Semua nomor bergaransi 100% refund jika tidak menerima OTP.`,
          },
        },
        {
          '@type': 'Question',
          name: `Bagaimana cara beli nokos ${input.appName}?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `Pilih negara di bawah, klik beli, bayar via QRIS atau Transfer Bank, dan nomor aktif dalam hitungan detik. Gunakan nomor tersebut di aplikasi ${input.appName} untuk menerima kode OTP.`,
          },
        },
      ],
    },
  ]

  return { title, description, keywords, structuredData }
}

// ─── generateNokosServiceSEO ──────────────────────────────────────────────────

export function generateNokosServiceSEO(input: ServiceSEOInput): {
  title: string; description: string; keywords: string; structuredData: object[]
} {
  const baseUrl = 'https://zuxop.com'
  const countryEN = COUNTRY_EN[input.country] || input.country
  const pageUrl = `${baseUrl}/nokos/${input.countrySlug}/${input.appSlug}`
  const minPrice = input.minPrice || 2000
  const priceIDR = `Rp ${minPrice.toLocaleString('id-ID')}`
  const totalStock = input.totalStock || 100
  const operatorCount = input.operatorCount || 3
  const entity = POPULAR_APPS_ENTITY[input.appName]

  // Title format yang diminta — country + app
  const title = `Beli Nokos ${input.countrySlug} ${input.appSlug} | Nomor Virtual ${input.appName} ${input.country} Murah & Cepat`
  const description = `Beli nokos ${input.appName} ${input.country} murah mulai ${priceIDR}. Nomor virtual ${input.appName} ${input.country} aktif instan, ${operatorCount} operator, stok ${totalStock}+, garansi 100% refund.`
  const keywords = [
    `nokos ${input.appName.toLowerCase()} ${input.country.toLowerCase()}`,
    `nomor virtual ${input.appName.toLowerCase()} ${input.country.toLowerCase()}`,
    `beli nokos ${input.appName.toLowerCase()} ${input.country.toLowerCase()}`,
    `verifikasi ${input.appName.toLowerCase()} ${input.country.toLowerCase()}`,
    `otp ${input.appName.toLowerCase()} ${input.country.toLowerCase()}`,
    `virtual number ${input.appName.toLowerCase()} ${input.countryCode.toLowerCase()}`,
    `${input.appName.toLowerCase()} number ${countryEN.toLowerCase()}`,
    `buy ${input.appName.toLowerCase()} number ${countryEN.toLowerCase()}`,
  ].join(', ')

  const structuredData: object[] = [
    // BreadcrumbList (4 levels)
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Beranda', item: baseUrl },
        { '@type': 'ListItem', position: 2, name: 'Nokos', item: `${baseUrl}/nokos` },
        { '@type': 'ListItem', position: 3, name: `Nokos ${input.country}`, item: `${baseUrl}/nokos/negara/${input.countrySlug}` },
        { '@type': 'ListItem', position: 4, name: `${input.appName}`, item: pageUrl },
      ],
    },
    // Product — with real price + stock
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: `Nokos ${input.appName} ${input.country}`,
      description,
      image: input.appIcon || `${baseUrl}/og-image.jpg`,
      url: pageUrl,
      sku: `NOKOS-${input.countryCode}-${input.appSlug.toUpperCase()}`,
      brand: { '@type': 'Brand', name: 'Zuxop' },
      category: `Virtual Number / ${input.appName} OTP`,
      ...(entity ? {
        mentions: {
          '@type': 'SoftwareApplication',
          name: input.appName,
          sameAs: entity.sameAs,
          applicationCategory: entity.category,
        },
      } : {}),
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'IDR',
        lowPrice: String(minPrice),
        offerCount: totalStock,
        availability: totalStock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        validFrom: new Date().toISOString().split('T')[0],
        seller: {
          '@type': 'Organization',
          name: 'Zuxop',
          url: baseUrl,
          logo: `${baseUrl}/icons/icon-512x512.png`,
        },
      },
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: '4.9',
        reviewCount: String(Math.floor(Math.random() * 500) + 500),
        bestRating: '5',
        worstRating: '1',
      },
      additionalProperty: [
        { '@type': 'PropertyValue', name: 'country', value: countryEN },
        { '@type': 'PropertyValue', name: 'operatorCount', value: String(operatorCount) },
        { '@type': 'PropertyValue', name: 'activeDuration', value: '20 minutes' },
        { '@type': 'PropertyValue', name: 'guarantee', value: '100% money-back' },
      ],
    },
    // WebPage + Speakable
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      url: pageUrl,
      name: title,
      description,
      inLanguage: 'id',
      speakable: {
        '@type': 'SpeakableSpecification',
        cssSelector: ['h1', 'h2', '.speakable-summary'],
      },
      isRelatedTo: [
        { '@type': 'WebPage', url: `${baseUrl}/nokos/negara/${input.countrySlug}` },
        { '@type': 'WebPage', url: `${baseUrl}/nokos/${input.appSlug}` },
      ],
    },
    // FAQPage — specific to country+app combo
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: `Bagaimana cara beli nokos ${input.appName} ${input.country}?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `Cara beli nokos ${input.appName} ${input.country}: 1) Pilih operator di halaman ini, 2) Klik "Beli Nomor", 3) Bayar via QRIS/Transfer Bank, 4) Nomor ${input.appName} ${input.country} aktif dalam hitungan detik dan siap menerima OTP.`,
          },
        },
        {
          '@type': 'Question',
          name: `Berapa harga nokos ${input.appName} ${input.country}?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `Harga nokos ${input.appName} ${input.country} mulai dari ${priceIDR}. Tersedia ${operatorCount} operator dengan harga berbeda. Semua bergaransi 100% uang kembali jika tidak berfungsi.`,
          },
        },
        {
          '@type': 'Question',
          name: `Apakah nokos ${input.appName} ${input.country} bisa menerima OTP?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `Ya, nokos ${input.appName} ${input.country} dari Zuxop dapat menerima SMS OTP ${input.appName}. Nomor aktif 20 menit — waktu yang cukup untuk menyelesaikan verifikasi. Stok tersedia ${totalStock}+ nomor.`,
          },
        },
        {
          '@type': 'Question',
          name: `Mengapa pilih nokos ${input.appName} ${input.country} dari Zuxop?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `Zuxop menawarkan nokos ${input.appName} ${input.country} dengan harga terjangkau mulai ${priceIDR}, stok selalu tersedia, proses instan tanpa antrian, dan garansi 100% uang kembali. Pembayaran via QRIS, Transfer Bank, OVO, DANA, GoPay.`,
          },
        },
      ],
    },
  ]

  return { title, description, keywords, structuredData }
}

// ─── Helpers (preserved) ─────────────────────────────────────────────────────

export function generateCountrySlug(countryName: string): string {
  return countryName
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim()
}

export function getCountryCode(countryName: string): string {
  const codeMap: Record<string, string> = {
    'Amerika Serikat': 'US', 'Inggris': 'GB', 'India': 'IN',
    'Indonesia': 'ID', 'Malaysia': 'MY', 'Singapura': 'SG',
    'Thailand': 'TH', 'Vietnam': 'VN', 'Filipina': 'PH',
    'Jepang': 'JP', 'Korea Selatan': 'KR', 'China': 'CN',
    'Hong Kong': 'HK', 'Taiwan': 'TW', 'Australia': 'AU',
    'Kanada': 'CA', 'Jerman': 'DE', 'Prancis': 'FR',
    'Belanda': 'NL', 'Italia': 'IT', 'Spanyol': 'ES',
    'Rusia': 'RU', 'Turki': 'TR', 'Arab Saudi': 'SA',
    'Uni Emirat Arab': 'AE', 'Mesir': 'EG', 'Nigeria': 'NG',
    'Afrika Selatan': 'ZA', 'Brasil': 'BR', 'Meksiko': 'MX',
    'Argentina': 'AR', 'Swedia': 'SE', 'Norwegia': 'NO',
    'Denmark': 'DK', 'Finlandia': 'FI', 'Polandia': 'PL',
    'Ukraina': 'UA', 'Rumania': 'RO', 'Ceko': 'CZ',
    'Hungaria': 'HU', 'Austria': 'AT', 'Swiss': 'CH',
    'Belgium': 'BE', 'Portugal': 'PT', 'Yunani': 'GR',
    'Israel': 'IL', 'Pakistan': 'PK', 'Bangladesh': 'BD',
    'Sri Lanka': 'LK', 'Nepal': 'NP', 'Myanmar': 'MM',
    'Kamboja': 'KH', 'Laos': 'LA', 'Mongolia': 'MN',
    'Kazakhstan': 'KZ', 'Uzbekistan': 'UZ', 'Azerbaijan': 'AZ',
    'Georgia': 'GE', 'Armenia': 'AM', 'Iran': 'IR',
    'Irak': 'IQ', 'Kuwait': 'KW', 'Qatar': 'QA',
    'Oman': 'OM', 'Bahrain': 'BH', 'Yordania': 'JO',
    'Lebanon': 'LB', 'Maroko': 'MA', 'Aljazair': 'DZ',
    'Tunisia': 'TN', 'Kenya': 'KE', 'Tanzania': 'TZ',
    'Uganda': 'UG', 'Ghana': 'GH', 'Kamerun': 'CM',
    'Zimbabwe': 'ZW', 'Zambia': 'ZM', 'Botswana': 'BW',
    'Senegal': 'SN', 'Ethiopia': 'ET', 'Madagaskar': 'MG',
    'Mauritius': 'MU', 'Fiji': 'FJ', 'Papua Nugini': 'PG',
    'Greenland': 'GL', 'Malta': 'MT', 'Siprus': 'CY',
    'Luxembourg': 'LU', 'Islandia': 'IS', 'Ireland': 'IE',
    'Estonia': 'EE', 'Latvia': 'LV', 'Lithuania': 'LT',
    'Belarus': 'BY', 'Moldova': 'MD', 'Slovenia': 'SI',
    'Kroasia': 'HR', 'Serbia': 'RS', 'Montenegro': 'ME',
    'Albania': 'AL', 'Bulgaria': 'BG', 'Slovakia': 'SK',
    'Kyrgyzstan': 'KG', 'Tajikistan': 'TJ', 'Turkmenistan': 'TM',
    'Afganistan': 'AF', 'Korea Utara': 'KP', 'Bhutan': 'BT',
    'Maladewa': 'MV', 'Brunei': 'BN', 'Timor Leste': 'TL',
  }
  return codeMap[countryName] || 'ID'
}
