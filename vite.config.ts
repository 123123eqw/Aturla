import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import fs from "fs";
import { products } from "./src/data/products";
import { productSEOData } from "./src/data/productSEO";
// import { visualizer } from "rollup-plugin-visualizer"; // uncomment for bundle analysis

const SITE_URL = "https://zuxop.com";

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ============================================================================
// ENTERPRISE SEO: Inject canonical, hreflang, keywords, noscript per page
// ============================================================================
function injectPageSEO(html: string, opts: {
  title: string;
  description: string;
  pageUrl: string;
  pagePath: string; // e.g. /product/netflix-premium
  imageUrl: string;
  ogType: string;
  keywords?: string;
  jsonLd?: object | object[];
  noscriptContent?: string;
}): string {
  const { title, description, pageUrl, pagePath, imageUrl, ogType, keywords, jsonLd, noscriptContent } = opts;

  // 1. Replace title
  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(title)}</title>`);

  // 2. Replace meta description
  html = html.replace(
    /<meta\s+name=["']description["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(description)}" />`
  );

  // 3. Replace keywords (page-specific)
  if (keywords) {
    html = html.replace(
      /<meta\s+name=["']keywords["']\s+content=["'][^"']*["']\s*\/?>/i,
      `<meta name="keywords" content="${escapeHtml(keywords)}" />`
    );
  }

  // 4. Inject canonical tag (index.html doesn't have one, so insert before </head>)
  // First try to replace existing canonical (in case it exists)
  if (/<link\s+rel=["']canonical["']/i.test(html)) {
    html = html.replace(
      /<link\s+rel=["']canonical["']\s+href=["'][^"']*["']\s*\/?>/i,
      `<link rel="canonical" href="${pageUrl}" />`
    );
  } else {
    // Insert canonical before the robots meta tag
    html = html.replace(
      /(<meta\s+name=["']robots["']\s+content=["'][^"']*["']\s*\/?>)/i,
      `<link rel="canonical" href="${pageUrl}" />\n    $1`
    );
  }

  // 5. Replace hreflang tags to point to this specific page
  html = html.replace(
    /<link\s+rel=["']alternate["']\s+hreflang=["']id["']\s+href=["'][^"']*["']\s*\/?>/i,
    `<link rel="alternate" hreflang="id" href="${SITE_URL}/id${pagePath}" />`
  );
  html = html.replace(
    /<link\s+rel=["']alternate["']\s+hreflang=["']en["']\s+href=["'][^"']*["']\s*\/?>/i,
    `<link rel="alternate" hreflang="en" href="${SITE_URL}/en${pagePath}" />`
  );
  html = html.replace(
    /<link\s+rel=["']alternate["']\s+hreflang=["']ms["']\s+href=["'][^"']*["']\s*\/?>/i,
    `<link rel="alternate" hreflang="ms" href="${SITE_URL}/ms${pagePath}" />`
  );
  html = html.replace(
    /<link\s+rel=["']alternate["']\s+hreflang=["']x-default["']\s+href=["'][^"']*["']\s*\/?>/i,
    `<link rel="alternate" hreflang="x-default" href="${pageUrl}" />`
  );

  // 6. Replace Open Graph tags
  html = html.replace(
    /<meta\s+property=["']og:type["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta property="og:type" content="${ogType}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:url["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta property="og:url" content="${pageUrl}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:title["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(title)}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:description["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:image["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta property="og:image" content="${imageUrl}" />`
  );

  // 7. Replace Twitter Card tags
  html = html.replace(
    /<meta\s+name=["']twitter:title["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`
  );
  html = html.replace(
    /<meta\s+name=["']twitter:description["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<meta\s+name=["']twitter:image["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta name="twitter:image" content="${imageUrl}" />`
  );

  // 8. Inject JSON-LD structured data before </head>
  if (jsonLd) {
    const schemas = Array.isArray(jsonLd) ? jsonLd : [jsonLd];
    const jsonLdTags = schemas.map(s => `<script type="application/ld+json">${JSON.stringify(s)}</script>`).join('\n    ');
    html = html.replace('</head>', `    ${jsonLdTags}\n  </head>`);
  }

  // 9. Replace noscript content with page-specific content
  if (noscriptContent) {
    html = html.replace(
      /<noscript>[\s\S]*?<\/noscript>/i,
      `<noscript>\n${noscriptContent}\n    </noscript>`
    );
  }

  return html;
}

// Generate noscript HTML for a product page
function generateProductNoscript(product: typeof products[0], seo: typeof productSEOData[string] | undefined, price: string): string {
  const features = seo?.features || product.features;
  const featuresList = features.slice(0, 6).map(f => `            <li style="padding:0.25rem 0;color:#cbd5e1">✅ ${escapeHtml(f)}</li>`).join('\n');

  return `      <div style="max-width:1200px;margin:0 auto;padding:2rem;font-family:Poppins,Inter,sans-serif;background:#0f172a;color:#f8fafc;min-height:100vh">
        <nav style="margin-bottom:1.5rem">
          <a href="/" style="color:#3b82f6;text-decoration:none">Zuxop</a> &gt;
          <a href="/products" style="color:#3b82f6;text-decoration:none">Produk</a> &gt;
          <a href="/category/${escapeHtml(product.category.toLowerCase().replace(/\s+/g, '-'))}" style="color:#3b82f6;text-decoration:none">${escapeHtml(product.category)}</a> &gt;
          <span style="color:#94a3b8">${escapeHtml(product.name)}</span>
        </nav>
        <article itemscope itemtype="https://schema.org/Product">
          <h1 itemprop="name" style="font-size:1.75rem;font-weight:700;color:#f8fafc;margin:0 0 1rem">${escapeHtml(product.name)}</h1>
          <p itemprop="description" style="color:#94a3b8;line-height:1.6;margin-bottom:1.5rem">${escapeHtml(seo?.metaDescription || product.description)}</p>
          <div itemprop="offers" itemscope itemtype="https://schema.org/AggregateOffer" style="background:#1e293b;padding:1.5rem;border-radius:0.5rem;margin-bottom:1.5rem">
            <p style="color:#10b981;font-size:1.25rem;font-weight:600;margin:0 0 0.5rem">Mulai dari <span itemprop="lowPrice">${price}</span> <meta itemprop="priceCurrency" content="IDR" /></p>
            <meta itemprop="availability" content="https://schema.org/InStock" />
            <p style="color:#94a3b8;margin:0">Pengiriman instant • Garansi resmi • Support 24 jam</p>
          </div>
          <section style="margin-bottom:1.5rem">
            <h2 style="color:#3b82f6;font-size:1.25rem;margin:0 0 1rem">Fitur Premium</h2>
            <ul style="list-style:none;padding:0;margin:0">
${featuresList}
            </ul>
          </section>
          <section style="margin-bottom:1.5rem">
            <h2 style="color:#3b82f6;font-size:1.25rem;margin:0 0 0.5rem">Kategori</h2>
            <p style="color:#94a3b8;margin:0">${escapeHtml(product.category)} — <a href="/products" style="color:#3b82f6;text-decoration:none">Lihat semua produk</a></p>
          </section>
        </article>
        <footer style="text-align:center;color:#64748b;font-size:0.875rem;padding-top:2rem;border-top:1px solid #334155">
          <p>&copy; 2026 Zuxop. Marketplace digital terpercaya.</p>
        </footer>
      </div>`;
}

function generateProductOGPages(): Plugin {
  return {
    name: 'generate-product-og-pages',
    apply: 'build',
    closeBundle: () => {
      const distPath = path.resolve(__dirname, 'dist');
      const indexPath = path.join(distPath, 'index.html');

      if (!fs.existsSync(indexPath)) return;

      const indexHtml = fs.readFileSync(indexPath, 'utf-8');

      for (const product of products) {
        const seo = productSEOData[product.slug];
        const lowestPrice = Math.min(...product.packages.map(p => p.price));
        const formattedPrice = `Rp ${lowestPrice.toLocaleString('id-ID')}`;

        const title = seo?.title || `Jual ${product.name} – Harga Terjangkau | Zuxop`;
        const description = seo?.metaDescription || `Beli ${product.name} dengan harga terjangkau di Zuxop. Pengiriman instant otomatis 24/7, garansi resmi, pembayaran aman via QRIS.`;
        const imageUrl = `${SITE_URL}${product.logo}`;
        const pageUrl = `${SITE_URL}/product/${product.slug}`;
        const pagePath = `/product/${product.slug}`;

        // Product-specific keywords
        const productKeywords = `beli ${product.name.toLowerCase()} murah, ${product.name.toLowerCase()} premium, jual ${product.name.toLowerCase()}, ${product.category.toLowerCase()} murah, ${product.slug.replace(/-/g, ' ')} bergaransi`;

        // JSON-LD: Product + BreadcrumbList
        const productSchema = {
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          description: description,
          image: imageUrl,
          url: pageUrl,
          brand: { "@type": "Brand", name: "Zuxop" },
          category: product.category,
          offers: {
            "@type": "AggregateOffer",
            lowPrice: lowestPrice,
            highPrice: Math.max(...product.packages.map(p => p.price)),
            priceCurrency: "IDR",
            offerCount: product.packages.length,
            availability: "https://schema.org/InStock",
            seller: { "@type": "Organization", name: "Zuxop", url: SITE_URL }
          }
        };
        const breadcrumbSchema = {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Beranda", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: "Produk", item: `${SITE_URL}/products` },
            { "@type": "ListItem", position: 3, name: product.category, item: `${SITE_URL}/category/${product.category.toLowerCase().replace(/\s+/g, '-')}` },
            { "@type": "ListItem", position: 4, name: product.name, item: pageUrl }
          ]
        };

        const html = injectPageSEO(indexHtml, {
          title,
          description,
          pageUrl,
          pagePath,
          imageUrl,
          ogType: 'product',
          keywords: productKeywords,
          jsonLd: [productSchema, breadcrumbSchema],
          noscriptContent: generateProductNoscript(product, seo, formattedPrice),
        });

        // Write to dist/product/{slug}/index.html
        const dir = path.join(distPath, 'product', product.slug);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'index.html'), html);
      }

      console.log(`\x1b[32m✓ Generated ${products.length} product pages with full SEO (canonical, hreflang, JSON-LD, noscript)\x1b[0m`);
    }
  };
}

// SEO data for all static (non-product) pages
interface StaticPageSEO {
  title: string;
  description: string;
  keywords?: string;
  noIndex?: boolean;
}
const staticPagesSEO: Record<string, StaticPageSEO> = {
  'products': {
    title: 'Semua Produk Digital Premium | Zuxop',
    description: 'Jelajahi koleksi lengkap produk digital premium di Zuxop. AI tools, streaming, VPN, dan productivity apps dengan harga terjangkau dan pengiriman instant.',
    keywords: 'beli apps premium murah, akun premium bergaransi, netflix murah, spotify murah, chatgpt plus murah, canva pro murah, produk digital indonesia',
  },
  'categories': {
    title: 'Kategori Produk Digital | Zuxop',
    description: 'Temukan produk digital berdasarkan kategori: AI Tools, Streaming, Productivity, Creative Tools, dan VPN. Semua tersedia di Zuxop dengan harga terbaik.',
    keywords: 'kategori produk digital, ai tools, streaming premium, productivity apps, creative tools, vpn premium',
  },
  'faq': {
    title: 'FAQ — Pertanyaan yang Sering Ditanyakan | Zuxop',
    description: 'Temukan jawaban untuk pertanyaan umum tentang pembelian, pengiriman, garansi, dan layanan di Zuxop. Pelajari cara belanja digital yang aman.',
    keywords: 'faq zuxop, pertanyaan umum, cara beli produk digital, garansi zuxop, cara order zuxop',
  },
  'terms': {
    title: 'Syarat & Ketentuan | Zuxop',
    description: 'Baca syarat dan ketentuan layanan Zuxop. Informasi lengkap tentang kebijakan penggunaan, pembelian, dan hak pengguna.',
  },
  'privacy': {
    title: 'Kebijakan Privasi | Zuxop',
    description: 'Pelajari bagaimana Zuxop melindungi data dan privasi pengguna. Kebijakan privasi lengkap untuk keamanan informasi Anda.',
  },
  'refund': {
    title: 'Kebijakan Refund & Pengembalian | Zuxop',
    description: 'Ketahui kebijakan refund dan pengembalian dana di Zuxop. Informasi lengkap tentang proses klaim garansi dan pengembalian.',
  },
  'articles': {
    title: 'Artikel & Tips Teknologi | Zuxop',
    description: 'Baca artikel terbaru tentang tips teknologi, panduan penggunaan AI tools, dan informasi produk digital di blog Zuxop.',
    keywords: 'artikel teknologi, tips digital, panduan ai tools, blog zuxop, tutorial apps premium',
  },
  'jasa': {
    title: 'Jasa Digital & IT Services | Zuxop',
    description: 'Zuxop menyediakan jasa digital dan IT services profesional. Konsultasi teknologi, setup tools, dan solusi digital untuk bisnis Anda.',
    keywords: 'jasa digital, it services, konsultasi teknologi, setup tools, solusi digital bisnis',
  },
  'info': {
    title: 'Tentang Zuxop - Platform Solusi Digital | Zuxop',
    description: 'Kenali Zuxop lebih dekat. Platform AI tools dan solusi digital terpercaya untuk individu dan bisnis Indonesia. Pelajari visi dan misi kami.',
    keywords: 'tentang zuxop, platform digital indonesia, marketplace digital terpercaya',
  },
  'category/ai-tools': {
    title: 'AI Tools Premium — ChatGPT, Claude, Gemini | Zuxop',
    description: 'Beli AI tools premium dengan harga terjangkau. ChatGPT Plus, Claude AI Pro, Gemini Advanced, Perplexity Pro, dan Grok AI tersedia di Zuxop.',
    keywords: 'chatgpt plus murah, claude ai pro, gemini advanced, perplexity pro, ai tools premium murah',
  },
  'category/streaming': {
    title: 'Streaming Premium — Netflix, Spotify, YouTube | Zuxop',
    description: 'Langganan streaming premium murah. Netflix, Spotify, YouTube Premium, HBO Max, Prime Video, dan Viu dengan pengiriman instant.',
    keywords: 'netflix premium murah, spotify premium murah, youtube premium murah, hbo max, streaming murah',
  },
  'category/productivity': {
    title: 'Productivity Apps — Microsoft 365, Zoom | Zuxop',
    description: 'Beli aplikasi produktivitas premium. Microsoft 365, Google Workspace, Zoom Pro, Discord Nitro dengan harga terjangkau di Zuxop.',
    keywords: 'microsoft 365 murah, google workspace, zoom pro murah, discord nitro, productivity apps',
  },
  'category/creative-tools': {
    title: 'Creative Tools — Canva Pro, CapCut, Picsart | Zuxop',
    description: 'Dapatkan creative tools premium. Canva Pro, CapCut Pro, Picsart Gold, Alight Motion, Meitu VIP dengan harga terjangkau di Zuxop.',
    keywords: 'canva pro murah, capcut pro, picsart gold, alight motion premium, creative tools murah',
  },
  'category/vpn': {
    title: 'VPN Premium — ExpressVPN, Surfshark, HMA | Zuxop',
    description: 'Beli VPN premium dengan harga terjangkau. ExpressVPN, Surfshark, HMA VPN untuk browsing aman dan akses konten global.',
    keywords: 'expressvpn murah, surfshark premium, hma vpn, vpn premium murah, vpn indonesia',
  },
  'nokos': {
    title: 'Nomor Virtual (Nokos) 180+ Negara Murah | Zuxop',
    description: 'Beli nomor virtual dari 180+ negara untuk verifikasi OTP. Aktif instant, cocok untuk semua platform. Harga mulai Rp 2.000.',
    keywords: 'nomor virtual murah, beli nokos, virtual number indonesia, nomor otp sementara, verifikasi whatsapp, verifikasi telegram',
  },
  'fee-calculator': {
    title: 'Kalkulator Fee Shopee & TikTok Shop — Hitung Biaya Admin | Zuxop',
    description: 'Kalkulator gratis untuk menghitung fee, biaya admin, biaya layanan, dan pendapatan bersih seller Shopee dan TikTok Shop.',
    keywords: 'kalkulator fee shopee, kalkulator biaya admin tiktok shop, hitung fee seller, biaya admin marketplace, kalkulator profit seller',
  },
  'prompt-enhancer': {
    title: 'AI Prompt Enhancer — Tingkatkan Prompt AI Anda | Zuxop',
    description: 'Tool gratis untuk meningkatkan kualitas prompt AI. Optimalkan prompt ChatGPT, Claude, Gemini untuk hasil lebih baik.',
    keywords: 'prompt enhancer, ai prompt optimizer, tingkatkan prompt chatgpt, prompt engineering tool, optimasi prompt ai',
  },
  'nokos/negara': {
    title: 'Daftar 180+ Negara Nomor Virtual Murah | Zuxop',
    description: 'Pilih dari 180+ negara untuk beli nomor virtual. Harga mulai Rp 2.000, aktif instan.',
    keywords: 'nokos negara, daftar negara nokos, nomor virtual semua negara, virtual number countries',
  },
  'nokos/apps': {
    title: 'Daftar Aplikasi & Platform Nokos | Zuxop',
    description: '100+ aplikasi dan platform yang didukung untuk verifikasi OTP via nomor virtual.',
    keywords: 'nokos whatsapp, nokos telegram, nokos google, verifikasi otp, daftar aplikasi nokos',
  },
  'voucher': {
    title: 'Beli Voucher Digital & Gift Card | Zuxop',
    description: 'Beli voucher digital, gift card, dan voucher game dengan harga terbaik. Pengiriman instant.',
    keywords: 'voucher digital, gift card murah, voucher game, google play gift card',
  },
  // Other pages
  'cara-order': {
    title: 'Cara Order & Panduan Pembelian | Zuxop',
    description: 'Panduan lengkap cara order dan membeli produk digital di Zuxop. Mudah, cepat, dan aman.',
    keywords: 'cara order zuxop, panduan beli produk digital, cara belanja zuxop',
  },
  'coin-cashback': {
    title: 'ZUX Coin Cashback — Dapatkan Reward | Zuxop',
    description: 'Dapatkan Zuxop Coins untuk setiap pembelian. Tukar dengan diskon dan rewards menarik.',
    keywords: 'zux coin, cashback zuxop, reward belanja, diskon zuxop, coin cashback',
  },
  'compare': {
    title: 'Bandingkan Produk Digital | Zuxop',
    description: 'Bandingkan harga dan fitur produk digital. Pilih yang paling sesuai kebutuhan Anda.',
    keywords: 'bandingkan produk digital, perbandingan harga, compare apps premium',
  },
  'affiliate': {
    title: 'Program Affiliate Zuxop — Komisi 10% | Zuxop',
    description: 'Dapatkan komisi 10% setiap penjualan dengan program afiliasi Zuxop. Bagikan link referral.',
    keywords: 'affiliate zuxop, program afiliasi, komisi referral, passive income digital',
  },
  'sale': {
    title: 'Flash Sale & Promo Produk Digital | Zuxop',
    description: 'Dapatkan diskon besar di flash sale Zuxop. Promo apps premium, top up game, dan produk digital lainnya.',
    keywords: 'flash sale zuxop, promo produk digital, diskon apps premium, sale top up game',
  },
  'login': {
    title: 'Login Akun Zuxop | Zuxop',
    description: 'Masuk ke akun Zuxop Anda. Akses riwayat pembelian, coins, dan kelola pesanan.',
    noIndex: true,
  },
  'register': {
    title: 'Daftar Akun Zuxop | Zuxop',
    description: 'Buat akun Zuxop baru. Nikmati kemudahan beli produk digital dan dapatkan rewards.',
    noIndex: true,
  },
  'dashboard': {
    title: 'Dashboard Akun | Zuxop',
    description: 'Kelola akun, lihat riwayat pembelian, coins, dan pesanan Anda di dashboard Zuxop.',
    noIndex: true,
  },
  'dashboard/orders': {
    title: 'Riwayat Pesanan | Zuxop',
    description: 'Lihat riwayat dan status pesanan Anda. Tracking pesanan real-time.',
    noIndex: true,
  },
  'dashboard/coins': {
    title: 'Zuxop Coins Saya | Zuxop',
    description: 'Kelola Zuxop Coins Anda. Lihat saldo, riwayat transaksi, dan tukar rewards.',
    noIndex: true,
  },
  'dashboard/affiliate': {
    title: 'Dashboard Affiliate | Zuxop',
    description: 'Kelola affiliate link, lihat komisi, dan tracking performa affiliate Anda.',
    noIndex: true,
  },
  'cart': {
    title: 'Keranjang Belanja | Zuxop',
    description: 'Review dan checkout produk di keranjang belanja Anda. Pembayaran aman dan cepat.',
    noIndex: true,
  },
};

function generateStaticPages(): Plugin {
  return {
    name: 'generate-static-seo-pages',
    apply: 'build',
    closeBundle: () => {
      const distPath = path.resolve(__dirname, 'dist');
      const indexPath = path.join(distPath, 'index.html');

      if (!fs.existsSync(indexPath)) return;

      const indexHtml = fs.readFileSync(indexPath, 'utf-8');
      let count = 0;

      for (const [route, seo] of Object.entries(staticPagesSEO)) {
        const pageUrl = `${SITE_URL}/${route}`;
        const pagePath = `/${route}`;

        // Generate page-specific noscript content
        const noscriptContent = `      <div style="max-width:1200px;margin:0 auto;padding:2rem;font-family:Poppins,Inter,sans-serif;background:#0f172a;color:#f8fafc;min-height:100vh">
        <nav style="margin-bottom:1.5rem">
          <a href="/" style="color:#3b82f6;text-decoration:none">Zuxop</a> &gt;
          <span style="color:#94a3b8">${escapeHtml(seo.title.replace(' | Zuxop', ''))}</span>
        </nav>
        <h1 style="font-size:1.75rem;font-weight:700;color:#f8fafc;margin:0 0 1rem">${escapeHtml(seo.title.replace(' | Zuxop', ''))}</h1>
        <p style="color:#94a3b8;line-height:1.6;margin-bottom:2rem">${escapeHtml(seo.description)}</p>
        <nav style="margin-bottom:2rem">
          <ul style="list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:1rem">
            <li><a href="/products" style="color:#3b82f6;text-decoration:none">Apps Premium</a></li>
            <li><a href="/nokos" style="color:#3b82f6;text-decoration:none">Nomor Virtual</a></li>
            <li><a href="/jasa" style="color:#3b82f6;text-decoration:none">Jasa Digital</a></li>
          </ul>
        </nav>
        <footer style="text-align:center;color:#64748b;font-size:0.875rem;padding-top:2rem;border-top:1px solid #334155">
          <p>&copy; 2026 Zuxop. Marketplace digital terpercaya.</p>
        </footer>
      </div>`;

        // BreadcrumbList JSON-LD for every static page
        const breadcrumbSchema = {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Beranda", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: seo.title.replace(' | Zuxop', ''), item: pageUrl }
          ]
        };

        const html = injectPageSEO(indexHtml, {
          title: seo.title,
          description: seo.description,
          pageUrl,
          pagePath,
          imageUrl: `${SITE_URL}/og-image.jpg`,
          ogType: 'website',
          keywords: seo.keywords,
          jsonLd: [breadcrumbSchema],
          noscriptContent,
        });

        // Write to dist/{route}/index.html
        const dir = path.join(distPath, route);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'index.html'), html);
        count++;
      }

      console.log(`\x1b[32m✓ Generated ${count} static pages with full SEO (canonical, hreflang, JSON-LD, noscript)\x1b[0m`);
    }
  };
}

// ============================================================================
// NOKOS PAGES: Generate SEO pages for each country and service
// ============================================================================
const nokosCountries = [
  { slug: 'indonesia', name: 'Indonesia', code: 'ID' },
  { slug: 'malaysia', name: 'Malaysia', code: 'MY' },
  { slug: 'singapura', name: 'Singapura', code: 'SG' },
  { slug: 'thailand', name: 'Thailand', code: 'TH' },
  { slug: 'vietnam', name: 'Vietnam', code: 'VN' },
  { slug: 'filipina', name: 'Filipina', code: 'PH' },
  { slug: 'india', name: 'India', code: 'IN' },
  { slug: 'amerika-serikat', name: 'Amerika Serikat', code: 'US' },
  { slug: 'inggris', name: 'Inggris', code: 'GB' },
  { slug: 'rusia', name: 'Rusia', code: 'RU' },
  { slug: 'china', name: 'China', code: 'CN' },
  { slug: 'jepang', name: 'Jepang', code: 'JP' },
  { slug: 'korea-selatan', name: 'Korea Selatan', code: 'KR' },
  { slug: 'australia', name: 'Australia', code: 'AU' },
  { slug: 'jerman', name: 'Jerman', code: 'DE' },
  { slug: 'prancis', name: 'Prancis', code: 'FR' },
  { slug: 'belanda', name: 'Belanda', code: 'NL' },
  { slug: 'brasil', name: 'Brasil', code: 'BR' },
  { slug: 'meksiko', name: 'Meksiko', code: 'MX' },
  { slug: 'turki', name: 'Turki', code: 'TR' },
  { slug: 'mesir', name: 'Mesir', code: 'EG' },
  { slug: 'nigeria', name: 'Nigeria', code: 'NG' },
  { slug: 'afrika-selatan', name: 'Afrika Selatan', code: 'ZA' },
  { slug: 'kanada', name: 'Kanada', code: 'CA' },
  { slug: 'italia', name: 'Italia', code: 'IT' },
  { slug: 'spanyol', name: 'Spanyol', code: 'ES' },
  { slug: 'polandia', name: 'Polandia', code: 'PL' },
  { slug: 'ukraina', name: 'Ukraina', code: 'UA' },
  { slug: 'rumania', name: 'Rumania', code: 'RO' },
  { slug: 'swedia', name: 'Swedia', code: 'SE' },
  { slug: 'myanmar', name: 'Myanmar', code: 'MM' },
  { slug: 'kamboja', name: 'Kamboja', code: 'KH' },
  { slug: 'laos', name: 'Laos', code: 'LA' },
  { slug: 'bangladesh', name: 'Bangladesh', code: 'BD' },
  { slug: 'pakistan', name: 'Pakistan', code: 'PK' },
  { slug: 'hong-kong', name: 'Hong Kong', code: 'HK' },
  { slug: 'taiwan', name: 'Taiwan', code: 'TW' },
  { slug: 'arab-saudi', name: 'Arab Saudi', code: 'SA' },
  { slug: 'uni-emirat-arab', name: 'Uni Emirat Arab', code: 'AE' },
  { slug: 'israel', name: 'Israel', code: 'IL' },
];

const nokosServicesList = [
  { slug: 'whatsapp', name: 'WhatsApp' },
  { slug: 'telegram', name: 'Telegram' },
  { slug: 'google', name: 'Google' },
  { slug: 'facebook', name: 'Facebook' },
  { slug: 'instagram', name: 'Instagram' },
  { slug: 'twitter', name: 'Twitter/X' },
  { slug: 'tiktok', name: 'TikTok' },
  { slug: 'discord', name: 'Discord' },
  { slug: 'netflix', name: 'Netflix' },
  { slug: 'spotify', name: 'Spotify' },
  { slug: 'apple', name: 'Apple' },
  { slug: 'microsoft', name: 'Microsoft' },
  { slug: 'amazon', name: 'Amazon' },
  { slug: 'youtube', name: 'YouTube' },
  { slug: 'linkedin', name: 'LinkedIn' },
  { slug: 'steam', name: 'Steam' },
  { slug: 'tinder', name: 'Tinder' },
  { slug: 'uber', name: 'Uber' },
  { slug: 'line', name: 'LINE' },
  { slug: 'shopee', name: 'Shopee' },
  { slug: 'tokopedia', name: 'Tokopedia' },
  { slug: 'grab', name: 'Grab' },
  { slug: 'gojek', name: 'Gojek' },
  { slug: 'binance', name: 'Binance' },
  { slug: 'coinbase', name: 'Coinbase' },
];

function generateNokosPages(): Plugin {
  return {
    name: 'generate-nokos-seo-pages',
    apply: 'build',
    closeBundle: () => {
      const distPath = path.resolve(__dirname, 'dist');
      const indexPath = path.join(distPath, 'index.html');
      if (!fs.existsSync(indexPath)) return;
      const indexHtml = fs.readFileSync(indexPath, 'utf-8');
      let count = 0;

      // Generate country pages: /nokos/negara/{country} — FIXED canonical
      // Juga generate redirect di /nokos/{slug} untuk backward compat
      const COUNTRY_EN_MAP: Record<string, string> = {
        'Indonesia': 'Indonesia', 'Malaysia': 'Malaysia', 'Singapura': 'Singapore', 'Thailand': 'Thailand',
        'Vietnam': 'Vietnam', 'Filipina': 'Philippines', 'India': 'India', 'Amerika Serikat': 'United States',
        'Inggris': 'United Kingdom', 'Rusia': 'Russia', 'China': 'China', 'Jepang': 'Japan',
        'Korea Selatan': 'South Korea', 'Australia': 'Australia', 'Jerman': 'Germany', 'Prancis': 'France',
        'Belanda': 'Netherlands', 'Brasil': 'Brazil', 'Meksiko': 'Mexico', 'Turki': 'Turkey',
        'Mesir': 'Egypt', 'Nigeria': 'Nigeria', 'Afrika Selatan': 'South Africa', 'Kanada': 'Canada',
        'Italia': 'Italy', 'Spanyol': 'Spain', 'Polandia': 'Poland', 'Ukraina': 'Ukraine',
        'Rumania': 'Romania', 'Swedia': 'Sweden', 'Myanmar': 'Myanmar', 'Kamboja': 'Cambodia',
        'Laos': 'Laos', 'Bangladesh': 'Bangladesh', 'Pakistan': 'Pakistan', 'Hong Kong': 'Hong Kong',
        'Taiwan': 'Taiwan', 'Arab Saudi': 'Saudi Arabia', 'Uni Emirat Arab': 'UAE', 'Israel': 'Israel',
      };

      for (const country of nokosCountries) {
        const pagePath = `/nokos/negara/${country.slug}`;
        const pageUrl = `${SITE_URL}${pagePath}`;
        const countryEN = COUNTRY_EN_MAP[country.name] || country.name;
        const flagUrl = `https://flagcdn.com/w320/${country.code.toLowerCase()}.png`;
        const title = `Beli Nokos ${country.name} | Nomor Virtual ${country.name} Murah & Cepat`;
        const description = `Beli nokos ${country.name} murah mulai Rp 2.000. Nomor virtual ${country.name} aktif instan untuk verifikasi OTP WhatsApp, Telegram, Google, dan 100+ platform. Garansi 100% uang kembali.`;
        const keywords = `nokos ${country.name.toLowerCase()}, beli nokos ${country.name.toLowerCase()}, nomor virtual ${country.name.toLowerCase()}, virtual number ${country.code.toLowerCase()}, otp ${country.name.toLowerCase()}, buy virtual number ${countryEN.toLowerCase()}`;

        const jsonLd = [
          {
            "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
              { "@type": "ListItem", "position": 1, "name": "Beranda", "item": SITE_URL },
              { "@type": "ListItem", "position": 2, "name": "Nokos", "item": `${SITE_URL}/nokos` },
              { "@type": "ListItem", "position": 3, "name": "Daftar Negara", "item": `${SITE_URL}/nokos/negara` },
              { "@type": "ListItem", "position": 4, "name": `Nokos ${country.name}`, "item": pageUrl },
            ]
          },
          {
            "@context": "https://schema.org", "@type": "Product",
            "name": `Nokos ${country.name} — Nomor Virtual ${country.name}`,
            "description": description, "image": flagUrl, "url": pageUrl, "sku": `NOKOS-${country.code}`,
            "brand": { "@type": "Brand", "name": "Zuxop" },
            "areaServed": { "@type": "Country", "name": countryEN },
            "offers": {
              "@type": "AggregateOffer", "priceCurrency": "IDR", "lowPrice": "2000", "highPrice": "50000",
              "offerCount": 500, "availability": "https://schema.org/InStock",
              "seller": { "@type": "Organization", "name": "Zuxop", "url": SITE_URL }
            },
            "aggregateRating": { "@type": "AggregateRating", "ratingValue": "4.8", "reviewCount": "1250", "bestRating": "5" }
          },
          {
            "@context": "https://schema.org", "@type": "WebPage", "url": pageUrl, "name": title, "description": description,
            "inLanguage": "id", "speakable": { "@type": "SpeakableSpecification", "cssSelector": ["h1", "h2", "p.speakable-summary"] },
            "potentialAction": { "@type": "BuyAction", "target": pageUrl, "priceCurrency": "IDR" }
          },
          {
            "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [
              {
                "@type": "Question", "name": `Apa itu nokos ${country.name}?`,
                "acceptedAnswer": { "@type": "Answer", "text": `Nokos ${country.name} adalah nomor virtual sementara dari negara ${country.name} untuk menerima SMS OTP verifikasi WhatsApp, Telegram, Google, dan 100+ platform. Aktif 20 menit, proses instan mulai Rp 2.000.` }
              },
              {
                "@type": "Question", "name": `Berapa harga nokos ${country.name}?`,
                "acceptedAnswer": { "@type": "Answer", "text": `Harga nokos ${country.name} di Zuxop mulai Rp 2.000 tergantung operator dan aplikasi. Semua bergaransi 100% uang kembali jika tidak berfungsi dalam 20 menit.` }
              },
              {
                "@type": "Question", "name": `Bagaimana cara beli nokos ${country.name}?`,
                "acceptedAnswer": { "@type": "Answer", "text": `Cara beli nokos ${country.name}: 1) Pilih negara ${country.name}, 2) Pilih aplikasi, 3) Pilih operator, 4) Bayar via QRIS/Transfer, 5) Nomor aktif otomatis dalam hitungan detik.` }
              },
              {
                "@type": "Question", "name": `Apakah nokos ${country.name} bisa untuk WhatsApp?`,
                "acceptedAnswer": { "@type": "Answer", "text": `Ya, nokos ${country.name} bisa untuk WhatsApp, Telegram, Google, Facebook, Instagram, TikTok, dan ratusan platform lain. Pilih layanan yang sesuai saat checkout.` }
              },
            ]
          },
        ];

        const popularServicesHtml = nokosServicesList.slice(0, 12).map(s =>
          `<li style="padding:0.3rem 0;border-bottom:1px solid #1e293b"><a href="/nokos/${country.slug}/${s.slug}" style="color:#94a3b8;text-decoration:none;font-size:0.875rem">${escapeHtml(s.name)} <span style="color:#685AFF">→ Beli Nokos</span></a></li>`
        ).join('');

        const noscriptContent = `<div style="max-width:1200px;margin:0 auto;padding:2rem;font-family:Poppins,Inter,sans-serif;background:#0f172a;color:#f8fafc;min-height:100vh">
  <nav style="margin-bottom:1.5rem;font-size:0.875rem"><a href="/" style="color:#3b82f6">Zuxop</a> &gt; <a href="/nokos" style="color:#3b82f6">Nokos</a> &gt; <a href="/nokos/negara" style="color:#3b82f6">Negara</a> &gt; <span style="color:#94a3b8">${escapeHtml(country.name)}</span></nav>
  <img src="${flagUrl}" alt="Bendera ${escapeHtml(country.name)}" style="width:80px;height:56px;object-fit:cover;border-radius:4px;margin-bottom:1rem" />
  <h1 style="font-size:1.75rem;font-weight:700;color:#f8fafc;margin:0 0 0.75rem">Beli Nokos ${escapeHtml(country.name)} — Nomor Virtual ${escapeHtml(country.name)} Murah & Cepat</h1>
  <p class="speakable-summary" style="color:#94a3b8;line-height:1.7;margin-bottom:1.5rem">${escapeHtml(description)}</p>
  <div style="background:#1e293b;border-radius:8px;padding:1.25rem;margin-bottom:1.5rem">
    <h2 style="color:#685AFF;font-size:1rem;margin:0 0 0.75rem">Keunggulan Nokos ${escapeHtml(country.name)}</h2>
    <ul style="list-style:none;padding:0;margin:0;display:grid;grid-template-columns:1fr 1fr;gap:0.5rem">
      <li style="color:#cbd5e1;font-size:0.875rem">✅ Harga mulai Rp 2.000</li><li style="color:#cbd5e1;font-size:0.875rem">✅ Aktif dalam detik</li>
      <li style="color:#cbd5e1;font-size:0.875rem">✅ Garansi 100% refund</li><li style="color:#cbd5e1;font-size:0.875rem">✅ 100+ platform</li>
      <li style="color:#cbd5e1;font-size:0.875rem">✅ Bayar QRIS / Transfer</li><li style="color:#cbd5e1;font-size:0.875rem">✅ Valid 20 menit</li>
    </ul>
  </div>
  <h2 style="color:#3b82f6;font-size:1.125rem;margin:0 0 0.75rem">Aplikasi Tersedia di Nokos ${escapeHtml(country.name)}</h2>
  <ul style="list-style:none;padding:0;margin:0 0 2rem">${popularServicesHtml}</ul>
  <a href="/nokos/negara" style="display:inline-block;background:#685AFF;color:#fff;padding:0.75rem 1.5rem;border-radius:8px;text-decoration:none;font-weight:600;margin-right:1rem">← Semua Negara</a>
  <a href="/nokos" style="display:inline-block;background:#1e293b;color:#94a3b8;padding:0.75rem 1.5rem;border-radius:8px;text-decoration:none;border:1px solid #334155">Beli Nokos</a>
  <footer style="text-align:center;color:#475569;font-size:0.8rem;padding-top:2.5rem;margin-top:2.5rem;border-top:1px solid #1e293b"><p>&copy; 2026 Zuxop.</p></footer>
</div>`;

        const html = injectPageSEO(indexHtml, { title, description, pageUrl, pagePath, imageUrl: flagUrl, ogType: 'website', keywords, jsonLd, noscriptContent });
        // Canonical: /nokos/negara/{slug}
        const dir = path.join(distPath, 'nokos', 'negara', country.slug);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'index.html'), html);
        // Backward compat redirect: /nokos/{slug} → /nokos/negara/{slug}
        const oldDir = path.join(distPath, 'nokos', country.slug);
        if (!fs.existsSync(path.join(oldDir, 'index.html'))) {
          fs.mkdirSync(oldDir, { recursive: true });
          const redir = `<!doctype html><html><head><meta charset="UTF-8"><link rel="canonical" href="${pageUrl}"><meta http-equiv="refresh" content="0;url=${pageUrl}"></head><body><p>Redirecting to <a href="${pageUrl}">${pageUrl}</a>...</p></body></html>`;
          fs.writeFileSync(path.join(oldDir, 'index.html'), redir);
        }
        count++;
      }

      // Generate app pages: /nokos/{service} — title format baru
      for (const service of nokosServicesList) {
        const pagePath = `/nokos/${service.slug}`;
        const pageUrl = `${SITE_URL}${pagePath}`;
        const title = `Beli Nokos ${service.slug} | Nomor Virtual ${service.name} Murah & Cepat`;
        const description = `Beli nokos ${service.name} murah mulai Rp 2.000. Nomor virtual ${service.name} tersedia di 40+ negara, aktif instan untuk verifikasi OTP, garansi 100% uang kembali.`;
        const keywords = `nokos ${service.name.toLowerCase()}, beli nokos ${service.name.toLowerCase()}, nomor virtual ${service.name.toLowerCase()}, verifikasi ${service.name.toLowerCase()}, otp ${service.name.toLowerCase()}, virtual number ${service.name.toLowerCase()}`;

        const jsonLd = [
          {
            "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
              { "@type": "ListItem", "position": 1, "name": "Beranda", "item": SITE_URL },
              { "@type": "ListItem", "position": 2, "name": "Nokos", "item": `${SITE_URL}/nokos` },
              { "@type": "ListItem", "position": 3, "name": `Nokos ${service.name}`, "item": pageUrl },
            ]
          },
          {
            "@context": "https://schema.org", "@type": "Product",
            "name": `Nokos ${service.name} — Nomor Virtual ${service.name}`,
            "description": description, "url": pageUrl, "sku": `NOKOS-APP-${service.slug.toUpperCase()}`,
            "brand": { "@type": "Brand", "name": "Zuxop" },
            "category": "Virtual Number / OTP",
            "offers": {
              "@type": "AggregateOffer", "priceCurrency": "IDR", "lowPrice": "2000",
              "offerCount": 1000, "availability": "https://schema.org/InStock",
              "seller": { "@type": "Organization", "name": "Zuxop", "url": SITE_URL }
            },
            "aggregateRating": { "@type": "AggregateRating", "ratingValue": "4.9", "reviewCount": "3200", "bestRating": "5" }
          },
          {
            "@context": "https://schema.org", "@type": "WebPage", "url": pageUrl, "name": title, "description": description,
            "inLanguage": "id", "speakable": { "@type": "SpeakableSpecification", "cssSelector": ["h1", "h2", "p.speakable-summary"] },
            "potentialAction": { "@type": "BuyAction", "target": pageUrl, "priceCurrency": "IDR" }
          },
          {
            "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [
              {
                "@type": "Question", "name": `Apa itu nokos ${service.name}?`,
                "acceptedAnswer": { "@type": "Answer", "text": `Nokos ${service.name} adalah nomor virtual sementara untuk verifikasi OTP akun ${service.name}. Tersedia di 40+ negara, aktif 20 menit, mulai Rp 2.000.` }
              },
              {
                "@type": "Question", "name": `Di negara mana nokos ${service.name} tersedia?`,
                "acceptedAnswer": { "@type": "Answer", "text": `Nokos ${service.name} tersedia di 40+ negara termasuk Indonesia, Amerika Serikat, India, Malaysia, Rusia, dan banyak lagi. Pilih negara sesuai kebutuhan akun ${service.name} Anda.` }
              },
              {
                "@type": "Question", "name": `Berapa harga nokos ${service.name}?`,
                "acceptedAnswer": { "@type": "Answer", "text": `Harga nokos ${service.name} mulai dari Rp 2.000 tergantung negara yang dipilih. Semua bergaransi 100% uang kembali jika tidak menerima OTP dalam 20 menit.` }
              },
            ]
          },
        ];

        const popularCountriesHtml = nokosCountries.slice(0, 15).map(c =>
          `<li style="padding:0.3rem 0;border-bottom:1px solid #1e293b"><a href="/nokos/negara/${c.slug}" style="color:#94a3b8;text-decoration:none;font-size:0.875rem">🌏 Nokos ${escapeHtml(c.name)} <span style="color:#685AFF">→</span></a></li>`
        ).join('');

        const noscriptContent = `<div style="max-width:1200px;margin:0 auto;padding:2rem;font-family:Poppins,Inter,sans-serif;background:#0f172a;color:#f8fafc;min-height:100vh">
  <nav style="margin-bottom:1.5rem;font-size:0.875rem"><a href="/" style="color:#3b82f6">Zuxop</a> &gt; <a href="/nokos" style="color:#3b82f6">Nokos</a> &gt; <span style="color:#94a3b8">${escapeHtml(service.name)}</span></nav>
  <h1 style="font-size:1.75rem;font-weight:700;color:#f8fafc;margin:0 0 0.75rem">Beli Nokos ${escapeHtml(service.slug)} | Nomor Virtual ${escapeHtml(service.name)} Murah & Cepat</h1>
  <p class="speakable-summary" style="color:#94a3b8;line-height:1.7;margin-bottom:1.5rem">${escapeHtml(description)}</p>
  <div style="background:#1e293b;border-radius:8px;padding:1.25rem;margin-bottom:1.5rem">
    <h2 style="color:#685AFF;font-size:1rem;margin:0 0 0.75rem">Keunggulan Nokos ${escapeHtml(service.name)}</h2>
    <ul style="list-style:none;padding:0;margin:0;display:grid;grid-template-columns:1fr 1fr;gap:0.5rem">
      <li style="color:#cbd5e1;font-size:0.875rem">✅ Harga mulai Rp 2.000</li><li style="color:#cbd5e1;font-size:0.875rem">✅ Aktif dalam detik</li>
      <li style="color:#cbd5e1;font-size:0.875rem">✅ Garansi 100% refund</li><li style="color:#cbd5e1;font-size:0.875rem">✅ 40+ negara</li>
      <li style="color:#cbd5e1;font-size:0.875rem">✅ Bayar QRIS / Transfer</li><li style="color:#cbd5e1;font-size:0.875rem">✅ Valid 20 menit</li>
    </ul>
  </div>
  <h2 style="color:#3b82f6;font-size:1.125rem;margin:0 0 0.75rem">Pilih Negara untuk Nokos ${escapeHtml(service.name)}</h2>
  <ul style="list-style:none;padding:0;margin:0 0 2rem">${popularCountriesHtml}</ul>
  <a href="/nokos" style="display:inline-block;background:#685AFF;color:#fff;padding:0.75rem 1.5rem;border-radius:8px;text-decoration:none;font-weight:600">← Beli Nokos</a>
  <footer style="text-align:center;color:#475569;font-size:0.8rem;padding-top:2.5rem;margin-top:2.5rem;border-top:1px solid #1e293b"><p>&copy; 2026 Zuxop.</p></footer>
</div>`;

        const html = injectPageSEO(indexHtml, { title, description, pageUrl, pagePath, imageUrl: `${SITE_URL}/og-image.jpg`, ogType: 'website', keywords, jsonLd, noscriptContent });
        const dir = path.join(distPath, 'nokos', service.slug);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'index.html'), html);
        // Juga simpan ke /nokos/layanan/{slug} untuk backward compat
        const oldDir = path.join(distPath, 'nokos', 'layanan', service.slug);
        if (!fs.existsSync(path.join(oldDir, 'index.html'))) {
          fs.mkdirSync(oldDir, { recursive: true });
          const redir = `<!doctype html><html><head><meta charset="UTF-8"><link rel="canonical" href="${pageUrl}"><meta http-equiv="refresh" content="0;url=${pageUrl}"></head><body><a href="${pageUrl}">${pageUrl}</a></body></html>`;
          fs.writeFileSync(path.join(oldDir, 'index.html'), redir);
        }
        count++;
      }

      console.log(`\x1b[32m✓ Generated ${count} Nokos pages (${nokosCountries.length} countries + ${nokosServicesList.length} services) with full SEO\x1b[0m`);
    }
  };
}

// Generate robots.txt
function generateRobotsTxt(): Plugin {
  return {
    name: 'generate-robots-txt',
    apply: 'build',
    closeBundle: () => {
      const distPath = path.resolve(__dirname, 'dist');
      fs.mkdirSync(distPath, { recursive: true });
      const content = `# Zuxop Robots.txt
# Generated: ${new Date().toISOString()}
# Enterprise-grade: Search engines + AI bots + IndexNow

User-agent: *
Allow: /
Crawl-delay: 1

# Sitemap
Sitemap: https://zuxop.com/sitemap.xml

# Disallow private/admin pages
Disallow: /dashboard
Disallow: /admin
Disallow: /api/
Disallow: /cart
Disallow: /checkout
Disallow: /login
Disallow: /register
Disallow: /auth/
Disallow: /mock-payment
Disallow: /invoice/
Disallow: /access/
Disallow: /forgot-password
Disallow: /reset-password

# Block query parameter duplicates
Disallow: /*?sort=
Disallow: /*?filter=
Disallow: /*?page=
Disallow: /*?search=

# ============================================================
# Search Engine Specific Rules
# ============================================================

# Google
User-agent: Googlebot
Allow: /
Crawl-delay: 0

User-agent: Googlebot-Image
Allow: /images/
Allow: /og-image.jpg
Allow: /og-image.webp

User-agent: AdsBot-Google
Allow: /
Disallow: /dashboard
Disallow: /admin

# Bing (also covers DuckDuckGo & Brave via IndexNow)
User-agent: Bingbot
Allow: /
Crawl-delay: 1

User-agent: msnbot
Allow: /

# DuckDuckGo
User-agent: DuckDuckBot
Allow: /
Crawl-delay: 1

# Brave
User-agent: BraveBot
Allow: /

# Yandex
User-agent: YandexBot
Allow: /
Crawl-delay: 2

User-agent: YandexImages
Allow: /images/

# Baidu
User-agent: Baiduspider
Allow: /
Crawl-delay: 2

# Apple (Siri, Spotlight)
User-agent: Applebot
Allow: /

# Naver (Korea)
User-agent: Yeti
Allow: /

# Seznam (Czech)
User-agent: SeznamBot
Allow: /

# ============================================================
# AI Search Engine Bots
# ============================================================

User-agent: GPTBot
Allow: /
Disallow: /dashboard
Disallow: /admin
Disallow: /api/
Disallow: /cart
Disallow: /login

User-agent: ChatGPT-User
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: anthropic-ai
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: Bytespider
Allow: /
Crawl-delay: 2

User-agent: cohere-ai
Allow: /

User-agent: YouBot
Allow: /

User-agent: meta-externalagent
Allow: /

User-agent: Amazonbot
Allow: /

User-agent: iaskbot
Allow: /

User-agent: Phind-Search
Allow: /
`;
      fs.writeFileSync(path.join(distPath, 'robots.txt'), content);
      console.log('\x1b[32m✓ Generated robots.txt (search engines + AI bots + IndexNow)\x1b[0m');
    }
  };
}

// Generate sitemap.xml
function generateSitemap(): Plugin {
  return {
    name: 'generate-sitemap',
    apply: 'build',
    closeBundle: () => {
      const distPath = path.resolve(__dirname, 'dist');
      fs.mkdirSync(distPath, { recursive: true });
      const today = new Date().toISOString().split('T')[0];

      // ================================================================
      // STATIC ROUTES - All public pages
      // ================================================================
      const staticRoutes = [
        // Homepage & Main
        { url: '/', priority: '1.0', changefreq: 'daily' },
        { url: '/products', priority: '0.9', changefreq: 'daily' },
        { url: '/categories', priority: '0.8', changefreq: 'weekly' },
        { url: '/articles', priority: '0.7', changefreq: 'weekly' },
        { url: '/cara-order', priority: '0.5', changefreq: 'monthly' },
        { url: '/coin-cashback', priority: '0.6', changefreq: 'weekly' },
        { url: '/compare', priority: '0.5', changefreq: 'monthly' },
        { url: '/sale', priority: '0.9', changefreq: 'daily' },
        { url: '/best-sellers', priority: '0.9', changefreq: 'daily' },
        { url: '/new-arrivals', priority: '0.8', changefreq: 'daily' },
        { url: '/gift-card', priority: '0.7', changefreq: 'monthly' },
        { url: '/daily-checkin', priority: '0.7', changefreq: 'daily' },
        { url: '/crypto-payment', priority: '0.7', changefreq: 'weekly' },
        { url: '/fee-calculator', priority: '0.8', changefreq: 'weekly' },
        { url: '/prompt-enhancer', priority: '0.8', changefreq: 'weekly' },
        { url: '/info', priority: '0.6', changefreq: 'monthly' },
        { url: '/login', priority: '0.4', changefreq: 'monthly' },
        { url: '/register', priority: '0.4', changefreq: 'monthly' },

        { url: '/voucher', priority: '0.8', changefreq: 'daily' },

        // Games

        // Jasa
        { url: '/jasa', priority: '0.7', changefreq: 'weekly' },

        // Nokos Main
        { url: '/nokos', priority: '0.9', changefreq: 'daily' },
        { url: '/nokos/negara', priority: '0.85', changefreq: 'daily' },
        { url: '/nokos/apps', priority: '0.85', changefreq: 'daily' },

        // Affiliate & Shopee
        { url: '/affiliate', priority: '0.7', changefreq: 'monthly' },
        { url: '/affiliate/leaderboard', priority: '0.6', changefreq: 'daily' },
        { url: '/shopee', priority: '0.6', changefreq: 'daily' },
        { url: '/shopee-affiliate', priority: '0.6', changefreq: 'daily' },
        { url: '/affiliate/shopee', priority: '0.6', changefreq: 'daily' },
        { url: '/affiliate/shopee/catalog', priority: '0.6', changefreq: 'daily' },

        // Category pages
        { url: '/category/ai-tools', priority: '0.8', changefreq: 'weekly' },
        { url: '/category/streaming', priority: '0.8', changefreq: 'weekly' },
        { url: '/category/productivity', priority: '0.8', changefreq: 'weekly' },
        { url: '/category/creative-tools', priority: '0.8', changefreq: 'weekly' },
        { url: '/category/vpn', priority: '0.8', changefreq: 'weekly' },
        { url: '/category/game', priority: '0.8', changefreq: 'weekly' },
        { url: '/category/education', priority: '0.7', changefreq: 'weekly' },
        { url: '/category/utility', priority: '0.7', changefreq: 'weekly' },
        { url: '/category/entertainment', priority: '0.8', changefreq: 'weekly' },
        { url: '/category/finance', priority: '0.8', changefreq: 'weekly' },
        { url: '/category/keuangan', priority: '0.8', changefreq: 'weekly' },
        { url: '/category/apps-premium', priority: '0.8', changefreq: 'weekly' },
        { url: '/category/topup-game', priority: '0.8', changefreq: 'weekly' },

        // Legal & Info
        { url: '/terms', priority: '0.4', changefreq: 'monthly' },
        { url: '/privacy', priority: '0.4', changefreq: 'monthly' },
        { url: '/refund', priority: '0.4', changefreq: 'monthly' },
        { url: '/faq', priority: '0.5', changefreq: 'monthly' },
        { url: '/info', priority: '0.6', changefreq: 'monthly' },
      ];

      // ================================================================
      // NOKOS SERVICES - 50+ app/service pages
      // ================================================================
      const nokosServices = [
        'whatsapp', 'telegram', 'google', 'facebook', 'instagram', 'twitter',
        'tiktok', 'discord', 'netflix', 'spotify', 'apple', 'microsoft',
        'amazon', 'youtube', 'linkedin', 'yahoo', 'steam', 'snapchat',
        'tinder', 'uber', 'line', 'wechat', 'viber', 'shopee', 'tokopedia',
        'lazada', 'gojek', 'grab', 'ovo', 'dana', 'binance', 'coinbase',
        'airbnb', 'ebay', 'epicgames', 'nike', 'foodpanda', 'alibaba',
        'zalo', 'baidu', 'clubhouse', 'bybit', 'deliveroo', 'blizzard',
        'taobao', 'redbook', 'kakaotalk', 'skrill', 'paysafecard',
        'signal', 'twitter-x', 'reddit', 'pinterest', 'tumblr',
        'paypal', 'revolut', 'wise', 'cash-app', 'venmo',
      ];

      // NOKOS COUNTRIES - 40 negara dengan canonical /nokos/negara/{slug}
      const nokosCountrySlugs = [
        'indonesia', 'malaysia', 'singapura', 'thailand', 'vietnam',
        'filipina', 'india', 'amerika-serikat', 'inggris', 'rusia',
        'china', 'jepang', 'korea-selatan', 'australia', 'jerman',
        'prancis', 'belanda', 'brasil', 'meksiko', 'turki',
        'mesir', 'nigeria', 'afrika-selatan', 'kanada', 'italia',
        'spanyol', 'polandia', 'ukraina', 'rumania', 'swedia',
        'myanmar', 'kamboja', 'laos', 'bangladesh', 'pakistan',
        'hong-kong', 'taiwan', 'arab-saudi', 'uni-emirat-arab', 'israel',
      ];

      // ================================================================
      // BUILD ALL URLs
      // ================================================================
      const allUrls: { url: string; priority: string; changefreq: string; lastmod: string }[] = [];

      // 1. Static routes
      for (const r of staticRoutes) {
        allUrls.push({ url: r.url, priority: r.priority, changefreq: r.changefreq, lastmod: today });
      }

      // 2. Product pages (from static data)
      for (const p of products) {
        allUrls.push({ url: `/product/${p.slug}`, priority: '0.9', changefreq: 'daily', lastmod: today });
      }

      // 3. Nokos app pages: /nokos/{service} — canonical app page
      for (const service of nokosServices) {
        allUrls.push({ url: `/nokos/${service}`, priority: '0.8', changefreq: 'daily', lastmod: today });
        // backward compat /nokos/layanan/{service}
        allUrls.push({ url: `/nokos/layanan/${service}`, priority: '0.6', changefreq: 'daily', lastmod: today });
      }

      // 4. Nokos country pages: /nokos/negara/{slug} — canonical country page
      for (const country of nokosCountrySlugs) {
        allUrls.push({ url: `/nokos/negara/${country}`, priority: '0.85', changefreq: 'daily', lastmod: today });
        // backward compat /nokos/{slug}
        allUrls.push({ url: `/nokos/${country}`, priority: '0.7', changefreq: 'daily', lastmod: today });
      }

      // 5. Nokos combo pages: /nokos/{country}/{app} — deep combo pages
      // Prioritize popular countries × all apps
      const popularCountries = [
        'indonesia', 'malaysia', 'singapura', 'india', 'amerika-serikat',
        'inggris', 'rusia', 'china', 'vietnam', 'filipina',
        'thailand', 'jepang', 'korea-selatan', 'australia', 'jerman',
        'brasil', 'turki', 'bangladesh', 'pakistan', 'arab-saudi',
      ];
      const popularApps = [
        'whatsapp', 'telegram', 'google', 'facebook', 'instagram',
        'tiktok', 'discord', 'twitter', 'shopee', 'tokopedia',
        'grab', 'gojek', 'binance', 'youtube', 'line',
        'wechat', 'viber', 'uber', 'amazon', 'microsoft',
        'apple', 'netflix', 'spotify', 'linkedin', 'steam',
      ];
      for (const country of popularCountries) {
        for (const app of popularApps) {
          allUrls.push({ url: `/nokos/${country}/${app}`, priority: '0.75', changefreq: 'daily', lastmod: today });
        }
      }
      // Less popular countries with top apps only
      const otherCountries = nokosCountrySlugs.filter(c => !popularCountries.includes(c));
      const topApps = popularApps.slice(0, 10);
      for (const country of otherCountries) {
        for (const app of topApps) {
          allUrls.push({ url: `/nokos/${country}/${app}`, priority: '0.65', changefreq: 'weekly', lastmod: today });
        }
      }

      // Deduplicate
      const uniqueUrls = Array.from(new Map(allUrls.map(u => [u.url, u])).values());

      // ================================================================
      // GENERATE XML with 4 entries per page:
      // /id/..., /en/..., /ms/..., and / (no prefix, x-default)
      // ================================================================
      const locales = ['id', 'en', 'ms'];

      let sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
`;

      for (const u of uniqueUrls) {
        // All 4 variants for this page
        const variants = [
          ...locales.map(l => ({ locale: l, path: `/${l}${u.url === '/' ? '' : u.url}` })),
          { locale: 'x-default', path: u.url } // no prefix
        ];

        for (const variant of variants) {
          sitemap += `  <url>
    <loc>https://zuxop.com${variant.path}</loc>
`;
          // hreflang alternates pointing to all variants
          for (const alt of variants) {
            sitemap += `    <xhtml:link rel="alternate" hreflang="${alt.locale}" href="https://zuxop.com${alt.path}"/>
`;
          }
          sitemap += `    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>
`;
        }
      }

      sitemap += `</urlset>`;

      const totalUrls = uniqueUrls.length * 4;
      fs.writeFileSync(path.join(distPath, 'sitemap.xml'), sitemap);
      console.log(`\x1b[32m✓ Generated sitemap.xml with ${totalUrls} URLs (${uniqueUrls.length} pages × 4 locales)\x1b[0m`);
    }
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  base: "/",
  server: {
    host: "0.0.0.0",
    port: 8080,
    strictPort: true,
    hmr: {
      overlay: false,
      protocol: 'ws',
      host: 'localhost',
    },
    cors: true,
  },
  plugins: [
    // Dev-only image proxy: handles /api/image-proxy requests in local dev
    // (production uses Vercel serverless function in api/image-proxy.ts)
    {
      name: 'dev-image-proxy',
      configureServer(server) {
        const ALLOWED_HOSTS = ['flagcdn.com', 'img.icons8.com', 'cdn.5sim.net', 'ui-avatars.com', 'images.unsplash.com']
        const cache = new Map<string, { data: Buffer; contentType: string; ts: number }>()
        const CACHE_TTL = 24 * 60 * 60 * 1000

        server.middlewares.use('/api/image-proxy', async (req, res) => {
          const urlParam = new URL(req.url || '/', 'http://localhost').searchParams.get('url') || ''
          if (!urlParam) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end('{"error":"Missing url"}'); return }

          let parsed: URL
          try { parsed = new URL(urlParam) } catch { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end('{"error":"Invalid url"}'); return }

          const isAllowed = ALLOWED_HOSTS.some(h => parsed.hostname === h || parsed.hostname.endsWith('.' + h))
          if (!isAllowed || parsed.protocol !== 'https:') { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end('{"error":"Host not allowed"}'); return }

          // Check cache
          const cached = cache.get(urlParam)
          if (cached && Date.now() - cached.ts < CACHE_TTL) {
            res.writeHead(200, { 'Content-Type': cached.contentType, 'Cache-Control': 'public, max-age=86400', 'X-Cache': 'HIT' })
            res.end(cached.data)
            return
          }

          try {
            const controller = new AbortController()
            const timeout = setTimeout(() => controller.abort(), 8000)
            const response = await fetch(urlParam, { signal: controller.signal, headers: { 'User-Agent': 'ZuxopStore/1.0 Dev', 'Accept': 'image/*', 'Referer': 'https://zuxop.com/' } })
            clearTimeout(timeout)
            if (!response.ok) { res.writeHead(response.status, { 'Content-Type': 'application/json' }); res.end(`{"error":"Upstream ${response.status}"}`); return }
            const contentType = response.headers.get('content-type') || 'image/png'
            const buffer = Buffer.from(await response.arrayBuffer())
            if (buffer.length < 500 * 1024) cache.set(urlParam, { data: buffer, contentType, ts: Date.now() })
            res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'public, max-age=86400', 'X-Cache': 'MISS' })
            res.end(buffer)
          } catch (err: any) {
            res.writeHead(502, { 'Content-Type': 'application/json' })
            res.end(`{"error":"Fetch failed: ${err.message}"}`)
          }
        })
      }
    } satisfies Plugin,
    {
      name: 'dev-nokos-catalog',
      configureServer(server) {
        const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || ''
        const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''

        if (!supabaseUrl || !supabaseKey) {
          console.warn('[dev-nokos-catalog] Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY — nokos data will be empty in dev')
          return
        }

        // Lazy-load createClient only when the route is hit
        server.middlewares.use('/api/nokos/catalog', async (req, res) => {
          try {
            const { createClient } = await import('@supabase/supabase-js')
            const supabase = createClient(supabaseUrl, supabaseKey)

            const urlObj = new URL(req.url || '/', 'http://localhost')
            const mode = urlObj.searchParams.get('mode') || 'apps'
            const country = urlObj.searchParams.get('country') || ''
            const product = urlObj.searchParams.get('product') || ''
            const operator = urlObj.searchParams.get('operator') || ''

            const headers = {
              'Content-Type': 'application/json',
              'Cache-Control': 'public, max-age=60',
              'Access-Control-Allow-Origin': '*',
            }

            // ── Helper functions ──────────────────────────────────────────────

            async function fetchDistinct(column: 'product' | 'country'): Promise<string[]> {
              const seen = new Set<string>()
              for (const table of ['nokos_catalog', 'nokosapi_catalog'] as const) {
                let page = 0
                const pageSize = 1000
                let hasMore = true
                while (hasMore) {
                  const { data, error } = await supabase
                    .from(table)
                    .select(column)
                    .eq('is_active', true)
                    .gt('stock', 0)
                    .range(page * pageSize, (page + 1) * pageSize - 1)
                  if (error) { console.warn(`[dev-nokos-catalog] fetchDistinct(${column}) error:`, error.message); break }
                  if (!data || data.length === 0) { hasMore = false } else {
                    for (const row of data as any[]) { if (row[column]) seen.add(row[column] as string) }
                    hasMore = data.length === pageSize
                    page++
                  }
                  if (page > 20) break
                }
              }
              return Array.from(seen).sort()
            }

            async function fetchCountriesForApp(prod: string): Promise<string[]> {
              const seen = new Set<string>()
              for (const table of ['nokos_catalog', 'nokosapi_catalog'] as const) {
                const { data } = await supabase.from(table).select('country').eq('product', prod).eq('is_active', true).gt('stock', 0).limit(5000)
                if (data) { for (const row of data as any[]) { if (row.country) seen.add(row.country as string) } }
              }
              return Array.from(seen).sort()
            }

            async function fetchAppsForCountry(c: string): Promise<string[]> {
              const seen = new Set<string>()
              for (const table of ['nokos_catalog', 'nokosapi_catalog'] as const) {
                const { data } = await supabase.from(table).select('product').eq('country', c).eq('is_active', true).gt('stock', 0).limit(5000)
                if (data) { for (const row of data as any[]) { if (row.product) seen.add(row.product as string) } }
              }
              return Array.from(seen).sort()
            }

            async function fetchServices(c: string): Promise<any[]> {
              type SvcInfo = { totalStock: number; operators: Map<string, { value: string; price_idr: number; stock: number; provider: string }> }
              const serviceMap = new Map<string, SvcInfo>()
              const ensureSvc = (slug: string) => {
                if (!serviceMap.has(slug)) serviceMap.set(slug, { totalStock: 0, operators: new Map() })
                return serviceMap.get(slug)!
              }
              const { data: d5 } = await supabase.from('nokos_catalog').select('product, operator, stock, price_idr').eq('country', c).eq('is_active', true).gt('stock', 0).limit(5000)
              if (d5) { for (const r of d5 as any[]) { if (!r.product) continue; const svc = ensureSvc(r.product); const k = r.operator || 'any'; const ex = svc.operators.get(k); if (ex) { ex.stock += r.stock; if (r.price_idr < ex.price_idr) ex.price_idr = r.price_idr } else { svc.operators.set(k, { value: k, price_idr: r.price_idr, stock: r.stock, provider: '5sim' }) } svc.totalStock += r.stock } }
              const { data: dn } = await supabase.from('nokosapi_catalog').select('product, stock, price_idr, server').eq('country', c).eq('is_active', true).gt('stock', 0).limit(5000)
              if (dn) { for (const r of dn as any[]) { if (!r.product) continue; const svc = ensureSvc(r.product); const k = r.server ? 'nokos:' + r.server : 'nokos:s2'; const ex = svc.operators.get(k); if (ex) { ex.stock += r.stock; if (r.price_idr < ex.price_idr) ex.price_idr = r.price_idr } else { svc.operators.set(k, { value: k, price_idr: r.price_idr, stock: r.stock, provider: 'nokosapi' }) } svc.totalStock += r.stock } }
              return Array.from(serviceMap.entries()).filter(([s]) => !!s).map(([s, info]) => ({ value: s, totalStock: info.totalStock, operators: Array.from(info.operators.values()).sort((a, b) => a.price_idr - b.price_idr) })).sort((a, b) => a.value.localeCompare(b.value))
            }

            async function fetchProducts(c: string, op: string): Promise<any[]> {
              const rows: any[] = []
              if (op.startsWith('nokos:')) {
                const server = op.replace('nokos:', '')
                const { data } = await supabase.from('nokosapi_catalog').select('product, price_idr, stock').eq('country', c).eq('server', server).eq('is_active', true).gt('stock', 0).limit(5000)
                if (data) { for (const r of data as any[]) rows.push({ value: r.product, price_idr: r.price_idr, stock: r.stock }) }
              } else {
                const { data } = await supabase.from('nokos_catalog').select('product, price_idr, stock').eq('country', c).eq('operator', op).eq('is_active', true).gt('stock', 0).limit(5000)
                if (data) { for (const r of data as any[]) rows.push({ value: r.product, price_idr: r.price_idr, stock: r.stock }) }
              }
              return rows.sort((a, b) => a.price_idr - b.price_idr)
            }

            async function fetchFullCatalog(): Promise<any[]> {
              const rows: any[] = []
              for (const table of ['nokos_catalog', 'nokosapi_catalog'] as const) {
                let page = 0
                const pageSize = 1000
                let hasMore = true
                while (hasMore) {
                  const { data, error } = await supabase.from(table).select('product, country, stock, price_idr').eq('is_active', true).gt('stock', 0).range(page * pageSize, (page + 1) * pageSize - 1)
                  if (error) { break }
                  if (!data || data.length === 0) { hasMore = false } else {
                    for (const r of data as any[]) rows.push({ product: r.product || '', country: r.country || '', stock: Number(r.stock) || 0, price_idr: Number(r.price_idr) || 0 })
                    hasMore = data.length === pageSize
                    page++
                  }
                  if (page > 50) break
                }
              }
              return rows
            }

            // ── Route dispatch ────────────────────────────────────────────────
            let data: any = null

            switch (mode) {
              case 'apps':
                data = await fetchDistinct('product')
                break
              case 'countries':
                data = await fetchDistinct('country')
                break
              case 'apps_for_country':
                data = country ? await fetchAppsForCountry(country) : []
                break
              case 'countries_for_app':
                data = product ? await fetchCountriesForApp(product) : []
                break
              case 'services':
                data = country ? await fetchServices(country) : []
                break
              case 'products':
                data = (country && operator) ? await fetchProducts(country, operator) : []
                break
              case 'catalog_full':
                data = await fetchFullCatalog()
                break
              default:
                res.writeHead(400, headers)
                res.end(JSON.stringify({ error: `Unknown mode: ${mode}` }))
                return
            }

            res.writeHead(200, headers)
            res.end(JSON.stringify({ data }))
          } catch (err: any) {
            console.error('[dev-nokos-catalog] Error:', err?.message)
            res.writeHead(500, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ data: [], error: err?.message || 'Internal error' }))
          }
        })
      }
    } satisfies Plugin,
    react(),
    generateProductOGPages(),
    generateStaticPages(),
    generateNokosPages(),
    generateRobotsTxt(),
    generateSitemap(),
    // Bundle analyzer — uncomment when you need to inspect chunk composition.
    // visualizer({
    //   open: false,
    //   gzipSize: true,
    //   brotliSize: true,
    //   template: 'raw-data',
    //   filename: 'dist/stats.json',
    // }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    // Production optimizations — target modern browsers only.
    // core-js polyfills (Array.indexOf, String.includes, etc.) tidak diperlukan
    // untuk Chrome87+, Firefox78+, Safari14+ — semua sudah native.
    target: ['es2022', 'chrome87', 'firefox78', 'safari14', 'edge88'],
    // esbuild config untuk strip polyfills lebih agresif
    // esbuild minify: 20-40x faster than terser, comparable output size
    // [AUDIT-S6] F3 — production console stripping.
    // Use terser in prod with drop_console so leftover console.* calls
    // don't leak into the deployed bundle. Dev keeps esbuild for HMR.
    minify: mode === 'production' ? 'terser' : 'esbuild',
    sourcemap: false, // Disable in production for smaller builds and security
    terserOptions: mode === 'production'
      ? {
        compress: {
          drop_console: true,
          drop_debugger: true,
          pure_funcs: ['console.log', 'console.info', 'console.debug'],
        },
        format: { comments: false },
      }
      : undefined,
    rollupOptions: {
      output: {
        // Aggressive code splitting to keep the initial load small.
        manualChunks(id) {
          if (id.includes('node_modules')) {
            // React core + scheduler + react companion packages.
            // Include explicit cjs/production filenames so Rollup doesn't leave stray
            // react internals in the generic vendor bucket.
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/scheduler/') ||
              id.includes('/react/cjs/') ||
              id.includes('/react-dom/cjs/') ||
              id.includes('react.production.js') ||
              id.includes('react.development.js') ||
              id.includes('scheduler.production.js') ||
              id.includes('use-sync-external-store') ||
              id.includes('react-is')
            ) {
              return 'vendor-react-core';
            }
            // Router stack (react-router + react-router-dom + its router implementation)
            if (id.includes('react-router') || id.includes('@remix-run/router')) {
              return 'vendor-router';
            }
            // PostHog is huge (270 KB+) — split it from the critical path.
            if (id.includes('posthog-js')) {
              return 'vendor-posthog';
            }
            // Supabase
            if (id.includes('@supabase')) {
              return 'vendor-supabase';
            }
            // Query
            if (id.includes('@tanstack')) {
              return 'vendor-query';
            }
            // Redux state stack (used by admin charts, not the public storefront critical path)
            if (
              id.includes('@reduxjs/toolkit') ||
              id.includes('react-redux') ||
              id.includes('reselect') ||
              id.includes('redux-thunk') ||
              id.includes('/immer/') ||
              id.includes('/redux/')
            ) {
              return 'vendor-redux';
            }
            // Radix UI components - split individually
            if (id.includes('@radix-ui/react-dialog')) {
              return 'vendor-radix-dialog';
            }
            if (id.includes('@radix-ui/react-dropdown-menu')) {
              return 'vendor-radix-dropdown';
            }
            if (id.includes('@radix-ui/react-tooltip')) {
              return 'vendor-radix-tooltip';
            }
            if (id.includes('@radix-ui/react-toast')) {
              return 'vendor-radix-toast';
            }
            if (id.includes('@radix-ui/react-tabs')) {
              return 'vendor-radix-tabs';
            }
            if (id.includes('@radix-ui/react-select')) {
              return 'vendor-radix-select';
            }
            if (id.includes('@radix-ui/react-popover')) {
              return 'vendor-radix-popover';
            }
            // Forms
            if (id.includes('react-hook-form') || id.includes('@hookform') || id.includes('zod')) {
              return 'vendor-forms';
            }
            // Animations
            if (id.includes('framer-motion')) {
              return 'vendor-framer';
            }
            // Icons
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
            // Charts - Recharts, Victory, d3, and their heavy deps (decimal.js-light, es-toolkit, internmap)
            if (
              id.includes('recharts') ||
              id.includes('victory') ||
              id.includes('/d3-') ||
              id.includes('decimal.js-light') ||
              id.includes('eventemitter3') ||
              id.includes('lodash') ||
              id.includes('es-toolkit') ||
              id.includes('internmap')
            ) {
              return 'vendor-charts';
            }
            // PDF & Export — dynamic-imported only by InvoicePage handlers.
            // Pull all related heavy transitive deps (canvg, pako, dompurify, image codecs, etc.)
            // into the same on-demand chunk so they don't bloat the initial vendor bucket.
            if (
              id.includes('jspdf') ||
              id.includes('html2canvas') ||
              id.includes('canvg') ||
              id.includes('pako') ||
              id.includes('dompurify') ||
              id.includes('stackblur-canvas') ||
              id.includes('svg-pathdata') ||
              id.includes('rgbcolor') ||
              id.includes('fflate') ||
              id.includes('file-saver') ||
              id.includes('fast-png') ||
              id.includes('iobuffer') ||
              id.includes('iceberg-js') ||
              id.includes('utif') ||
              id.includes('jpeg-js') ||
              id.includes('omggif') ||
              id.includes('raf') ||
              id.includes('performance-now')
            ) {
              return 'vendor-export';
            }
            // Sentry - separate from critical path
            if (id.includes('@sentry')) {
              return 'vendor-sentry';
            }
            // i18n
            if (id.includes('i18next') || id.includes('react-i18next')) {
              return 'vendor-i18n';
            }
            // Date
            if (id.includes('date-fns')) {
              return 'vendor-date';
            }
            // Utilities
            if (id.includes('clsx') || id.includes('tailwind-merge') || id.includes('class-variance-authority')) {
              return 'vendor-utils';
            }
            // Helmet (SEO) + its small companions
            if (id.includes('react-helmet-async') || id.includes('react-fast-compare') || id.includes('shallowequal')) {
              return 'vendor-helmet';
            }
            // Carousel (used on PromoBanner / RecentlyViewed only)
            if (id.includes('embla-carousel')) {
              return 'vendor-embla';
            }
            // Markdown stack (article pages only)
            if (
              id.includes('react-markdown') ||
              id.includes('remark') ||
              id.includes('rehype') ||
              id.includes('micromark') ||
              id.includes('mdast') ||
              id.includes('hast') ||
              id.includes('unified') ||
              id.includes('vfile') ||
              id.includes('property-information') ||
              id.includes('markdown-table') ||
              id.includes('inline-style-parser') ||
              id.includes('style-to-object') ||
              id.includes('style-to-js') ||
              id.includes('extend') ||
              id.includes('trough') ||
              id.includes('trim-lines') ||
              id.includes('unist-util') ||
              id.includes('@ungap/structured-clone') ||
              id.includes('longest-streak') ||
              id.includes('html-url-attributes') ||
              id.includes('decode-named-character-reference') ||
              id.includes('is-plain-obj') ||
              id.includes('ccount') ||
              id.includes('estree-util-is-identifier-name') ||
              id.includes('devlop') ||
              id.includes('bail') ||
              id.includes('comma-separated-tokens') ||
              id.includes('space-separated-tokens') ||
              id.includes('html-void-elements')
            ) {
              return 'vendor-markdown';
            }
            // Turnstile CAPTCHA widget (login/register/checkout only)
            if (id.includes('@marsidev/react-turnstile')) {
              return 'vendor-turnstile';
            }
            // Intersection Observer (lazy-loading triggers)
            if (id.includes('react-intersection-observer')) {
              return 'vendor-observer';
            }
            // Misc UI primitives that bloat the unnamed bucket
            if (id.includes('cmdk') || id.includes('vaul') || id.includes('input-otp') || id.includes('next-themes')) {
              return 'vendor-ui-misc';
            }
            // Floating UI is used by Radix; keep it together.
            if (id.includes('@floating-ui')) {
              return 'vendor-floating-ui';
            }
            // Scroll-lock / focus helpers used by Radix dialogs/dropdowns
            if (
              id.includes('react-remove-scroll') ||
              id.includes('react-remove-scroll-bar') ||
              id.includes('react-style-singleton') ||
              id.includes('use-callback-ref') ||
              id.includes('use-sidecar') ||
              id.includes('aria-hidden') ||
              id.includes('get-nonce')
            ) {
              return 'vendor-radix';
            }
            // All remaining Radix UI primitives (not individually split above)
            if (id.includes('@radix-ui')) {
              return 'vendor-radix';
            }
            // Sonner (toast notifications)
            if (id.includes('sonner')) {
              return 'vendor-sonner';
            }
            // QR code, crypto, zustand, web-vitals (small but stable)
            if (id.includes('qrcode')) return 'vendor-qrcode';
            if (id.includes('crypto-js')) return 'vendor-crypto-js';
            if (id.includes('zustand')) return 'vendor-zustand';
            if (id.includes('web-vitals')) return 'vendor-webvitals';
            // XLSX — 500KB+, lazy-load only when admin export runs
            if (id.includes('xlsx')) return 'vendor-xlsx';
            if (id.includes('react-day-picker') || id.includes('react-resizable-panels')) {
              return 'vendor-rdp';
            }
            // Vercel analytics
            if (id.includes('@vercel')) {
              return 'vendor-vercel';
            }
            // Core-js polyfills and common runtime helpers are numerous and small;
            // keep them out of the generic vendor bucket so the remaining shared deps
            // are easier to audit.
            if (id.includes('core-js') || id.includes('@babel/runtime') || id.includes('tslib')) {
              return 'vendor-polyfills';
            }
            // Tiny invariant utilities used across many packages
            if (id.includes('invariant') || id.includes('tiny-invariant')) {
              return 'vendor-utils';
            }
            // Default vendor chunk for other node_modules
            return 'vendor';
          }
        },
        // Consistent hashing for caching
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
    // Increase chunk size warning limit — vendor bundles are code-split above,
    // the remaining ones (vendor ~700KB, vendor-export ~530KB) are legitimately
    // large shared deps that can't be split further.
    chunkSizeWarningLimit: 1024,
    // No source maps in production (handled above in build options)
    // CSS code splitting
    cssCodeSplit: true,
    // Asset optimizations
    assetsInlineLimit: 4096,
    // Report compressed size (faster)
    reportCompressedSize: false,
  },
  // Optimize deps
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-router-dom',
      '@tanstack/react-query',
      'zustand',
      '@supabase/supabase-js',
    ],
    // jspdf and html2canvas are intentionally excluded so Vite doesn't
    // pre-bundle them into the initial graph; they are dynamic-imported
    // only when InvoicePage download/PDF/share handlers actually run.
  },
}));
