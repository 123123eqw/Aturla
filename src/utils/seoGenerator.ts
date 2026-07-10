export type CategorySlug =
  | 'apps-premium'
  | 'topup-game'
  | 'nokos'
  | 'tagihan'
  | 'jasa';

export interface SeoInput {
  category: CategorySlug;
  name: string;
  country?: string;
  countryCode?: string;
  price?: string;
  customTitle?: string;
  customDescription?: string;
}

export interface SeoOutput {
  title: string;
  description: string;
  keywords: string;
  ogTitle: string;
  ogDescription: string;
}

// ============================================
// SMART SEO GENERATOR - Avoids Duplicate Words
// ============================================

/**
 * Normalizes product name by removing duplicate keywords that would appear in template
 * Examples:
 * - "iQIYI Premium" → "iQIYI" (remove "Premium" because template adds it)
 * - "Netflix Premium 4K" → "Netflix 4K"
 * - "Spotify Premium Family" → "Spotify Family"
 */
function normalizeProductName(name: string, category: CategorySlug): string {
  if (!name) return '';
  
  const lowerName = name.toLowerCase();
  let normalized = name.trim();
  
  // Keywords that templates might add - remove duplicates to avoid "Premium Premium"
  const redundantKeywords = ['premium', 'murah', 'termurah', 'terpercaya', 'original', 'resmi'];
  
  // For apps-premium category, remove "Premium" from name if present
  if (category === 'apps-premium') {
    // Remove "Premium" variations (case insensitive)
    normalized = normalized.replace(/\s+premium\b/gi, '');
    normalized = normalized.replace(/\bpremium\s+/gi, '');
  }
  
  // Clean up extra spaces
  normalized = normalized.replace(/\s+/g, ' ').trim();
  
  return normalized;
}

/**
 * Generates best SEO title with keyword optimization for Page 1 ranking
 * Uses Indonesian search trends and high-volume keywords
 */
function generateOptimizedTitle(name: string, category: CategorySlug): string {
  const normalizedName = normalizeProductName(name, category);
  const cleanName = normalizedName || name;
  
  // High-volume keywords for SEO (based on Indonesian search trends)
  const keywordModifiers: Record<CategorySlug, string[]> = {
    'apps-premium': ['Murah', 'Bergaransi', 'Legal', 'Aktif', 'Resmi'],
    'topup-game': ['Murah', 'Instant', 'Auto', 'All Server', 'Tanpa Potongan'],
    'nokos': ['Murah', 'Aktif', 'Instant', 'Terpercaya', '180 Negara'],
    'tagihan': ['Online', 'Cepat', 'Realtime', 'Aman', 'Terpercaya'],
    'jasa': ['Murah', 'Profesional', 'Bergaransi', 'Cepat', 'Terpercaya'],
  };
  
  const modifiers = keywordModifiers[category] || ['Murah', 'Terpercaya'];
  const [mod1, mod2] = [modifiers[0], modifiers[1]];
  
  switch (category) {
    case 'apps-premium':
      // Title: "Jual/Beli [Product] Premium [Modifier] & [Modifier] | Zuxop"
      return `Jual ${cleanName} Premium ${mod1} & ${mod2} | Zuxop`;
    
    case 'topup-game':
      return `Top Up ${cleanName} ${mod1} & ${mod2} | Zuxop`;
    
    case 'nokos':
      return `Beli Nomor Virtual ${cleanName} ${mod1} & ${mod2} | Zuxop`;
    
    case 'tagihan':
      return `Bayar ${cleanName} Online ${mod1} & ${mod2} | Zuxop`;
    
    case 'jasa':
      return `Jasa ${cleanName} ${mod1} & ${mod2} | Zuxop`;
    
    default:
      return `${cleanName} ${mod1} & ${mod2} | Zuxop`;
  }
}

/**
 * Generates optimized description with keywords
 */
function generateOptimizedDescription(name: string, category: CategorySlug, price?: string): string {
  const normalizedName = normalizeProductName(name, category);
  const cleanName = normalizedName || name;
  const priceSnippet = price ? ` Harga mulai ${price}.` : '';
  
  // Category-specific description templates with high-CTR keywords (max ~140 chars to stay under 155 with product names)
  const templates: Record<CategorySlug, string> = {
    'apps-premium': `Beli ${cleanName} Premium murah legal di Zuxop.${priceSnippet} Langganan instant, garansi 100%, bayar QRIS.`,

    'topup-game': `Top up ${cleanName} murah instant di Zuxop.${priceSnippet} Proses 1 menit, tanpa potongan, diamond langsung masuk.`,

    'nokos': `Beli nomor virtual ${cleanName} murah aktif di Zuxop. Verifikasi OTP WhatsApp, Telegram, Google.`,

    'tagihan': `Bayar ${cleanName} online cepat aman di Zuxop. Proses otomatis 24/7, bukti bayar langsung.`,

    'jasa': `Jasa ${cleanName} murah profesional di Zuxop. Hasil berkualitas, proses cepat, revisi gratis.`,
  };
  
  return templates[category] || `Dapatkan ${cleanName} murah di Zuxop.${priceSnippet} Proses cepat, aman, dan support 24 jam.`;
}

const CATEGORY_KEYWORDS: Record<CategorySlug, string> = {
  'apps-premium': 'apps premium murah, akun premium bergaransi, beli akun premium legal, langganan premium indonesia',
  'topup-game': 'top up game murah, isi diamond murah, voucher game instant, top up tanpa potongan',
  'nokos': 'nomor virtual murah, beli nokos, virtual number indonesia, nomor OTP sementara',
  'tagihan': 'bayar tagihan online, pembayaran digital, tagihan listrik bpjs pdam online',
  'jasa': 'jasa digital murah, jasa online profesional, layanan digital terpercaya',
};

export function generateSEO(input: SeoInput): SeoOutput {
  if (input.customTitle && input.customDescription) {
    return {
      title: input.customTitle,
      description: input.customDescription,
      keywords: CATEGORY_KEYWORDS[input.category],
      ogTitle: input.customTitle,
      ogDescription: input.customDescription,
    };
  }

  // Use optimized generator that avoids duplicate words
  const title = generateOptimizedTitle(input.name, input.category);
  const description = generateOptimizedDescription(input.name, input.category, input.price);

  // Validate lengths (Google best practices)
  if (title.length > 60) {
    console.warn(`[SEO] Title too long (${title.length} chars): ${title}`);
  }

  if (description.length > 155) {
    console.warn(`[SEO] Description too long (${description.length} chars)`);
  }

  // Build keyword string
  const normalizedName = normalizeProductName(input.name, input.category);
  const keywords = `${normalizedName.toLowerCase() || input.name.toLowerCase()} ${input.category === 'nokos' ? (input.country?.toLowerCase() || '') : ''}, ${CATEGORY_KEYWORDS[input.category]}`.trim();

  return {
    title,
    description,
    keywords,
    ogTitle: title,
    ogDescription: description,
  };
}

/**
 * Admin product SEO generator - called when creating new product
 * Returns SEO data for immediate preview
 */
export function generateProductSEO(name: string, category: string, price?: number): {
  title: string;
  description: string;
  keywords: string;
  slug: string;
} {
  // Map category names to slugs
  const categoryMap: Record<string, CategorySlug> = {
    'Apps Premium': 'apps-premium',
    'Streaming': 'apps-premium',
    'Productivity': 'apps-premium',
    'Design': 'apps-premium',
    'Gaming': 'apps-premium',
    'Education': 'apps-premium',
    'VPN': 'apps-premium',
    'Creative Tools': 'apps-premium',
    'AI Tools': 'apps-premium',
    'Game': 'topup-game',
    'Nokos': 'nokos',
    'Tagihan': 'tagihan',
    'Jasa': 'jasa',
  };
  
  const catSlug = categoryMap[category] || 'apps-premium';
  const priceStr = price && price > 0 ? `Rp${price.toLocaleString('id-ID')}` : undefined;
  
  const seo = generateSEO({
    category: catSlug,
    name,
    price: priceStr,
  });
  
  // Generate slug from name
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .substring(0, 50);
  
  return {
    title: seo.title,
    description: seo.description,
    keywords: seo.keywords,
    slug,
  };
}

export function generateNokosBilingualSEO(country: string, countryCode: string): {
  id: SeoOutput;
  en: SeoOutput;
} {
  const idTitle = `Beli Nomor Virtual ${country} Murah & Aktif | Zuxop`;
  const idDesc = `Beli nomor virtual ${country} murah di Zuxop. Aktif instant, cocok untuk verifikasi OTP semua platform. 180+ negara tersedia.`;

  const enTitle = `Buy Virtual Number ${country} – Cheap & Instant | Zuxop`;
  const enDesc = `Get a ${country} virtual number instantly at Zuxop. Works for OTP verification & SMS receive. 180+ countries available.`;

  return {
    id: {
      title: idTitle,
      description: idDesc,
      keywords: `nomor virtual ${country.toLowerCase()}, beli nokos ${country.toLowerCase()}, virtual number ${countryCode.toLowerCase()} murah, nomor OTP ${country.toLowerCase()}, ${CATEGORY_KEYWORDS.nokos}`,
      ogTitle: idTitle,
      ogDescription: idDesc,
    },
    en: {
      title: enTitle,
      description: enDesc,
      keywords: `virtual number ${country.toLowerCase()}, buy ${countryCode.toLowerCase()} number, sms receive ${country.toLowerCase()}, otp verification number, ${CATEGORY_KEYWORDS.nokos}`,
      ogTitle: enTitle,
      ogDescription: enDesc,
    },
  };
}

export const CATEGORY_LABELS: Record<CategorySlug, string> = {
  'apps-premium': 'Apps Premium',
  'topup-game': 'Top Up Game',
  'nokos': 'Nomor Virtual',
  'tagihan': 'Bayar Tagihan',
  'jasa': 'Jasa Digital',
};

export const CATEGORY_FAQS: Record<CategorySlug, { question: string; answer: string }[]> = {
  'apps-premium': [
    {
      question: 'Apakah akun premium di Zuxop aman dan legal?',
      answer: 'Ya, semua akun premium di Zuxop legal dan bergaransi. Kami memberikan garansi replace jika akun bermasalah.',
    },
    {
      question: 'Berapa lama proses pengiriman akun premium?',
      answer: 'Proses pengiriman akun premium bersifat instant otomatis setelah pembayaran terkonfirmasi.',
    },
  ],
  'topup-game': [
    {
      question: 'Apakah top up game di Zuxop langsung masuk?',
      answer: 'Ya, top up game di Zuxop diproses secara otomatis dan langsung masuk ke akun game Anda dalam hitungan menit.',
    },
    {
      question: 'Game apa saja yang bisa di-top up di Zuxop?',
      answer: 'Zuxop mendukung top up untuk Mobile Legends, Free Fire, PUBG Mobile, Genshin Impact, Honkai Star Rail, Valorant, dan masih banyak lagi.',
    },
  ],
  'nokos': [
    {
      question: 'Apa itu nomor virtual (nokos)?',
      answer: 'Nomor virtual atau nokos adalah nomor telepon sementara yang bisa digunakan untuk menerima SMS OTP atau verifikasi akun tanpa SIM card fisik.',
    },
    {
      question: 'Berapa negara yang tersedia untuk nomor virtual di Zuxop?',
      answer: 'Zuxop menyediakan nomor virtual dari 180+ negara, termasuk Amerika Serikat, Inggris, India, Malaysia, dan banyak lainnya.',
    },
  ],
  'tagihan': [
    {
      question: 'Tagihan apa saja yang bisa dibayar di Zuxop?',
      answer: 'Anda bisa membayar tagihan PLN, BPJS Kesehatan, BPJS Ketenagakerjaan, PDAM, cicilan, dan berbagai tagihan lainnya.',
    },
    {
      question: 'Apakah pembayaran tagihan di Zuxop realtime?',
      answer: 'Ya, semua pembayaran tagihan di Zuxop diproses secara realtime dan Anda akan mendapatkan bukti pembayaran langsung.',
    },
  ],
  'jasa': [
    {
      question: 'Apakah jasa digital di Zuxop bergaransi?',
      answer: 'Ya, semua jasa digital di Zuxop bergaransi kepuasan. Jika hasil tidak sesuai, kami akan memberikan revisi atau refund.',
    },
  ],
};

/**
 * Generate SEO from AI-optimized product data (from database ai_description field)
 * Used when product has been seeded with AI-optimized content
 */
export function generateSEOFromAIData(product: {
  name: string;
  category: string;
  price?: number;
  ai_description?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  seo_keywords?: string[] | null;
}): { title: string; description: string; keywords: string } {
  // Use DB-level SEO data if available
  if (product.seo_title && product.seo_description) {
    return {
      title: product.seo_title,
      description: product.seo_description,
      keywords: (product.seo_keywords || []).join(', '),
    };
  }

  // Fall back to ai_description-aware generator
  const priceStr = product.price && product.price > 0
    ? `Rp ${product.price.toLocaleString('id-ID')}`
    : undefined;

  const generated = generateProductSEO(product.name, product.category, product.price);

  // If ai_description available, extract first sentence for richer description
  if (product.ai_description) {
    const firstSentence = product.ai_description.split('.')[0] + '.';
    const desc = firstSentence.length > 30 && firstSentence.length < 160
      ? firstSentence
      : generated.description;
    return { title: generated.title, description: desc, keywords: generated.keywords };
  }

  return { title: generated.title, description: generated.description, keywords: generated.keywords };
}

/**
 * Generate comparison page SEO
 */
export function generateComparisonSEO(app1: string, app2: string, price1?: number, price2?: number): {
  title: string;
  description: string;
  keywords: string;
} {
  const p1 = price1 ? `Rp ${price1.toLocaleString('id-ID')}/bln` : '';
  const p2 = price2 ? `Rp ${price2.toLocaleString('id-ID')}/bln` : '';
  const priceSnippet = p1 && p2 ? ` ${app1} ${p1} vs ${app2} ${p2} di Zuxop.` : '';

  return {
    title: `${app1} vs ${app2} — Perbandingan Harga & Fitur Indonesia | Zuxop`,
    description: `Perbandingan lengkap ${app1} vs ${app2} Indonesia.${priceSnippet} Mana yang lebih murah dan worth it? Keduanya tersedia di Zuxop.`,
    keywords: `${app1.toLowerCase()} vs ${app2.toLowerCase()}, perbandingan ${app1.toLowerCase()} ${app2.toLowerCase()} indonesia, harga ${app1.toLowerCase()} ${app2.toLowerCase()}, ${app1.toLowerCase()} atau ${app2.toLowerCase()}`,
  };
}
