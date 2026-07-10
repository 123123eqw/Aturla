// Edge Function for Dynamic SEO Metadata
// Fetches SEO data from database or generates automatically
// @ts-nocheck - Deno runtime, types only available in Edge Function environment

import { corsHeaders } from '../_shared/cors.ts'
import { getAdminClient } from '../_shared/supabase-admin.ts'

const DEFAULT_OG_IMAGE = 'https://zuxop.com/og-image.jpg'
const SITE_NAME = 'Zuxop Store'
const BASE_URL = 'https://zuxop.com'

// Auto-generate SEO based on path patterns
function generateAutoSEO(path: string, data?: any) {
  // Remove leading slash
  const cleanPath = path.replace(/^\//, '')
  const segments = cleanPath.split('/')
  
  // Product pages: /product/{slug}
  if (segments[0] === 'product' && segments[1]) {
    const productName = segments[1]
      .replace(/-/g, ' ')
      .replace(/\b\w/g, l => l.toUpperCase())
    
    const category = data?.category || 'Digital Product'
    const price = data?.price ? `Mulai ${formatPrice(data.price)}` : 'Harga Terbaik'
    
    return {
      title: `Jual ${productName} Murah - ${price} | ${SITE_NAME}`,
      description: `Beli ${productName} murah dengan pengiriman instan dan garansi resmi. ${data?.description || 'Produk original, legal 100%, pembayaran aman via QRIS.'} Order sekarang!`,
      ogImage: data?.image || data?.logo || DEFAULT_OG_IMAGE,
      ogType: 'product',
      keywords: `beli ${segments[1].replace(/-/g, ' ')}, ${segments[1].replace(/-/g, ' ')} murah, jual ${category.toLowerCase()}, zuxop store`,
    }
  }
  
  // Game pages: /games/{slug}
  if (segments[0] === 'games' && segments[1]) {
    const gameName = segments[1]
      .replace(/-/g, ' ')
      .replace(/\b\w/g, l => l.toUpperCase())
    
    return {
      title: `Top Up ${gameName} Murah - Diamond/Currency | ${SITE_NAME}`,
      description: `Top up ${gameName} murah dengan proses instan. Harga termurah, legal 100%, dan dapatkan cashback ZUX Coin. Pesan sekarang!`,
      ogImage: data?.image || DEFAULT_OG_IMAGE,
      ogType: 'product',
      keywords: `top up ${segments[1].replace(/-/g, ' ')}, ${segments[1].replace(/-/g, ' ')} murah, diamond ${segments[1].replace(/-/g, ' ')}, zuxop store`,
    }
  }
  
  // Category pages: /category/{slug}
  if (segments[0] === 'category' && segments[1]) {
    const categoryMap: Record<string, string> = {
      'ai-tools': 'AI Tools',
      'streaming-services': 'Streaming',
      'productivity-apps': 'Productivity',
      'vpn-services': 'VPN',
      'creative-tools': 'Creative Tools',
      'design-tools': 'Design Tools',
      'developer-tools': 'Developer Tools',
      'security-tools': 'Security',
    }
    
    const categoryName = categoryMap[segments[1]] || 
      segments[1].replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
    
    return {
      title: `Langganan ${categoryName} Murah - Koleksi Premium | ${SITE_NAME}`,
      description: `Beli langganan ${categoryName.toLowerCase()} murah dengan pengiriman instan di ${SITE_NAME}. Pilihan lengkap, harga terjangkau, garansi resmi.`,
      ogImage: DEFAULT_OG_IMAGE,
      ogType: 'website',
      keywords: `langganan ${categoryName.toLowerCase()}, beli ${categoryName.toLowerCase()} murah, koleksi ${categoryName.toLowerCase()}, zuxop store`,
    }
  }
  
  // Article pages: /article/{slug}
  if (segments[0] === 'article' && segments[1]) {
    const articleTitle = segments[1]
      .replace(/-/g, ' ')
      .replace(/\b\w/g, l => l.toUpperCase())
    
    return {
      title: `${articleTitle} | Tips & Tutorial | ${SITE_NAME} Blog`,
      description: `Baca artikel ${segments[1].replace(/-/g, ' ')} di ${SITE_NAME} Blog. Tips, tutorial, dan informasi terbaru seputar teknologi dan produk digital.`,
      ogImage: data?.image || DEFAULT_OG_IMAGE,
      ogType: 'article',
      keywords: `${segments[1].replace(/-/g, ' ')}, artikel teknologi, tips digital, tutorial, blog zuxop`,
    }
  }
  
  // PPOB service pages: /ppob/{service}
  if (segments[0] === 'ppob' && segments[1]) {
    const serviceMap: Record<string, { title: string; desc: string; keywords: string }> = {
      'pulsa': {
        title: 'Isi Pulsa All Operator Murah',
        desc: 'Isi pulsa Telkomsel, XL, Indosat, Tri, Smartfren dengan harga termurah. Proses instan 24/7, cashback ZUX Coin.',
        keywords: 'isi pulsa murah, pulsa telkomsel, pulsa xl, pulsa indosat, pulsa tri, top up pulsa',
      },
      'paket-data': {
        title: 'Beli Paket Data Internet Murah',
        desc: 'Beli paket data murah untuk semua operator. Kuota besar, harga hemat, aktif instan. Promo cashback!',
        keywords: 'paket data murah, kuota internet, data telkomsel, data xl, data indosat',
      },
      'listrik': {
        title: 'Beli Token PLN & Bayar Tagihan Listrik',
        desc: 'Beli token listrik PLN prabayar atau bayar tagihan listrik pascabayar dengan mudah dan cepat. Proses otomatis.',
        keywords: 'token pln, bayar listrik, pln online, token listrik murah',
      },
      'pdam': {
        title: 'Bayar Tagihan PDAM & Air Online',
        desc: 'Bayar tagihan air PDAM online tanpa antri. Cek tagihan real-time dan bayar instan. Semua wilayah Indonesia.',
        keywords: 'bayar pdam, tagihan air, pdam online, cek tagihan pdam',
      },
      'bpjs': {
        title: 'Bayar Iuran BPJS Kesehatan Online',
        desc: 'Bayar iuran BPJS Kesehatan online dengan mudah. Cek status kepesertaan dan bayar instan. Kapan saja, di mana saja.',
        keywords: 'bayar bpjs, iuran bpjs, bpjs kesehatan, cek bpjs online',
      },
      'internet': {
        title: 'Voucher Internet & WiFi Online',
        desc: 'Beli voucher WiFi ID, vouchernet, dan berbagai layanan internet lainnya. Aktif instan, harga bersaing.',
        keywords: 'voucher wifi, wifi id, vouchernet, internet voucher',
      },
      'tv': {
        title: 'Bayar TV Kabel & Streaming Online',
        desc: 'Bayar tagihan TV kabel dan layanan streaming seperti Indihome Usee TV, MNC Play, First Media, TransVision.',
        keywords: 'bayar tv kabel, indihome, mnc play, first media, transvision',
      },
      'emoney': {
        title: 'Top Up E-Money & E-Wallet',
        desc: 'Top up e-wallet GoPay, OVO, DANA, LinkAja, ShopeePay dengan harga bersaing. Proses instan 24/7.',
        keywords: 'top up gopay, top up ovo, top up dana, e-money, e-wallet',
      },
      'pascabayar': {
        title: 'Bayar Tagihan Pascabayar Online',
        desc: 'Bayar tagihan telepon pascabayar, Indihome, dan layanan pascabayar lainnya. Cek tagihan real-time.',
        keywords: 'bayar pascabayar, tagihan telepon, indihome pascabayar',
      },
    }
    
    const service = serviceMap[segments[1]] || {
      title: 'Layanan PPOB Online',
      desc: 'Bayar tagihan dan isi ulang online di Zuxop Store. Proses instan, harga terbaik.',
      keywords: 'ppob, bayar tagihan, isi pulsa, zuxop store',
    }
    
    return {
      title: `${service.title} | ${SITE_NAME}`,
      description: service.desc,
      ogImage: DEFAULT_OG_IMAGE,
      ogType: 'website',
      keywords: service.keywords,
    }
  }
  
  // Nokos pages
  if (segments[0] === 'nokos') {
    if (segments[1] === 'riwayat') {
      return {
        title: `Riwayat Nokos - Nomor Virtual Saya | ${SITE_NAME}`,
        description: 'Lihat riwayat pembelian nomor virtual OTP Anda. Cek status order, OTP yang diterima, dan kelola nomor virtual.',
        ogImage: DEFAULT_OG_IMAGE,
        ogType: 'website',
        keywords: 'riwayat nokos, nomor virtual saya, status order nokos, history nokos',
      }
    }

    if (segments[1] === 'apps') {
      return {
        title: `Beli Nokos Murah dan Cepat Serta Bergaransi | ${SITE_NAME}`,
        description: 'Daftar lengkap aplikasi nokos: WhatsApp, Telegram, Google, Instagram, Facebook, TikTok, Discord, Netflix, dan ratusan layanan lain. Harga mulai Rp 2.000, aktif instan, garansi 100%.',
        ogImage: DEFAULT_OG_IMAGE,
        ogType: 'website',
        keywords: 'nokos apps, daftar aplikasi nokos, nomor virtual semua app, otp whatsapp, otp telegram, otp google, otp instagram, otp tiktok, virtual number apps, nokos murah bergaransi',
      }
    }
    
    return {
      title: `Nokos Murah Semua Negara | Beli Nomor Virtual OTP - ${SITE_NAME}`,
      description: 'Beli nomor virtual (nokos) murah untuk verifikasi OTP WhatsApp, Telegram, Google, dan 100+ platform. Harga mulai Rp 2.000. Proses instan, 180+ negara tersedia, garansi refund.',
      ogImage: DEFAULT_OG_IMAGE,
      ogType: 'product',
      keywords: 'nokos, nomor virtual, beli nomor otp, nokos murah, nomor kosong, verifikasi whatsapp, nomor indonesia, 5sim',
    }
  }
  
  // Static pages
  const staticPages: Record<string, { title: string; desc: string; keywords: string }> = {
    'products': {
      title: `Beli Aplikasi Premium Murah & Terpercaya | ${SITE_NAME}`,
      desc: 'Jelajahi koleksi aplikasi premium murah: Netflix, Spotify, Canva, Adobe, AI Tools. Harga terjangkau dengan pengiriman instant dan garansi.',
      keywords: 'beli netflix murah, spotify premium murah, canva pro, adobe creative cloud, ai tools murah',
    },
    'games': {
      title: `Top Up Game Murah & Cepat | Mobile Legends, Free Fire, PUBG - ${SITE_NAME}`,
      desc: 'Top up game favorit: Mobile Legends, Free Fire, PUBG, Genshin Impact, dan ratusan game lain. Harga termurah, proses instan, cashback ZUX Coin.',
      keywords: 'top up ml murah, diamond ff murah, top up pubg, genesis crystal genshin, top up game murah',
    },
    'ppob': {
      title: `Bayar Tagihan & Isi Pulsa Online | PLN, PDAM, BPJS - ${SITE_NAME}`,
      desc: 'Bayar tagihan PLN, PDAM, BPJS, internet, TV kabel, dan isi pulsa/paket data semua operator. Proses instan 24/7, cashback ZUX Coin.',
      keywords: 'bayar pln online, bayar pdam online, isi pulsa murah, beli paket data, ppob online',
    },
    'affiliate': {
      title: `Program Affiliate ${SITE_NAME} - Komisi 10% | Passive Income`,
      desc: 'Dapatkan komisi 10% setiap penjualan dengan program afiliasi Zuxop. Bagikan link referral dan mulai hasilkan passive income.',
      keywords: 'affiliate zuxop, komisi 10%, passive income, program referral',
    },
    'coin-cashback': {
      title: `ZUX Coin Cashback - Dapatkan Reward di Setiap Belanja`,
      desc: 'Dapatkan ZUX Coin cashback dari setiap pembelian. 1 Coin = Rp1 untuk diskon di transaksi berikutnya. Daftar sekarang!',
      keywords: 'zux coin, cashback, reward, diskon belanja',
    },
    'faq': {
      title: `FAQ - Pertanyaan Umum | ${SITE_NAME}`,
      desc: 'Temukan jawaban untuk pertanyaan umum tentang pembelian, pengiriman, garansi, ZUX Coin, affiliate, dan layanan Zuxop.',
      keywords: 'faq zuxop, pertanyaan umum, bantuan, customer service',
    },
    'terms': {
      title: `Syarat & Ketentuan | ${SITE_NAME}`,
      desc: 'Baca syarat dan ketentuan layanan Zuxop. Informasi lengkap tentang kebijakan penggunaan, pembelian, dan hak pengguna.',
      keywords: 'syarat ketentuan, terms conditions, kebijakan penggunaan',
    },
    'privacy': {
      title: `Kebijakan Privasi | ${SITE_NAME}`,
      desc: 'Pelajari bagaimana Zuxop melindungi data dan privasi pengguna. Kebijakan privasi lengkap untuk keamanan informasi Anda.',
      keywords: 'kebijakan privasi, privacy policy, perlindungan data',
    },
    'refund': {
      title: `Kebijakan Refund | ${SITE_NAME}`,
      desc: 'Ketahui kebijakan refund dan pengembalian dana di Zuxop. Informasi lengkap tentang proses klaim garansi dan pengembalian.',
      keywords: 'kebijakan refund, refund policy, garansi uang kembali',
    },
    'cara-order': {
      title: `Cara Order - Panduan Belanja | ${SITE_NAME}`,
      desc: 'Panduan lengkap cara belanja di Zuxop. Proses mudah untuk produk digital, pulsa, game, PPOB, dan voucher.',
      keywords: 'cara order, panduan belanja, how to order, tutorial belanja',
    },
    'articles': {
      title: `Artikel & Tips Teknologi | ${SITE_NAME} Blog`,
      desc: 'Baca artikel terbaru tentang tips teknologi, panduan penggunaan AI tools, dan informasi produk digital di blog Zuxop.',
      keywords: 'artikel teknologi, tips digital, blog zuxop, panduan ai',
    },
    'jasa': {
      title: `Jasa Digital & IT Services | ${SITE_NAME}`,
      desc: 'Zuxop menyediakan jasa digital dan IT services profesional. Konsultasi teknologi, setup tools, dan solusi digital.',
      keywords: 'jasa digital, it services, konsultasi teknologi, setup tools',
    },
  }
  
  if (staticPages[segments[0]]) {
    const page = staticPages[segments[0]]
    return {
      title: page.title,
      description: page.desc,
      ogImage: DEFAULT_OG_IMAGE,
      ogType: 'website',
      keywords: page.keywords,
    }
  }
  
  // Default/homepage
  return {
    title: `${SITE_NAME} - Beli Apps Premium, Nokos, Top Up Game & PPOB Murah`,
    description: `${SITE_NAME} - Marketplace digital terpercaya untuk Apps Premium, Nomor Virtual (Nokos), Top Up Game, Pulsa, Paket Data, dan Bayar Tagihan. Proses instant 24/7 dengan harga terjangkau.`,
    ogImage: DEFAULT_OG_IMAGE,
    ogType: 'website',
    keywords: 'beli aplikasi premium, pulsa murah, top up game, bayar tagihan online, PPOB, voucher digital, Zuxop Store',
  }
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(price)
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { searchParams } = new URL(req.url)
    const path = searchParams.get('path') || '/'
    
    console.log('[seo-metadata] Fetching SEO for path:', path)
    
    const supabase = getAdminClient()
    
    // Try to get from seo_metadata table first (if exists)
    let seoData = null
    
    try {
      const { data, error } = await supabase
        .from('seo_metadata')
        .select('*')
        .eq('path', path)
        .single()
      
      if (!error && data) {
        seoData = {
          title: data.title,
          description: data.description,
          ogImage: data.og_image || DEFAULT_OG_IMAGE,
          ogType: data.og_type || 'website',
          keywords: data.keywords,
        }
        console.log('[seo-metadata] Found in database:', path)
      }
    } catch (e) {
      console.log('[seo-metadata] seo_metadata table not found, using auto-generate')
    }
    
    // If not in database, try to fetch product/game/article data
    if (!seoData) {
      const segments = path.replace(/^\//, '').split('/')
      
      // Product data
      if (segments[0] === 'product' && segments[1]) {
        try {
          const { data: product, error } = await supabase
            .from('products')
            .select('name, description, image, logo, category, price')
            .eq('slug', segments[1])
            .single()
          
          if (!error && product) {
            seoData = generateAutoSEO(path, {
              name: product.name,
              description: product.description,
              image: product.image || product.logo,
              category: product.category,
              price: product.price,
            })
            console.log('[seo-metadata] Generated from product:', segments[1])
          }
        } catch (e) {
          console.log('[seo-metadata] Product not found:', segments[1])
        }
      }
      
      // Article data
      if (segments[0] === 'article' && segments[1]) {
        try {
          const { data: article, error } = await supabase
            .from('articles')
            .select('title, excerpt, image')
            .eq('slug', segments[1])
            .single()
          
          if (!error && article) {
            seoData = generateAutoSEO(path, {
              title: article.title,
              description: article.excerpt,
              image: article.image,
            })
            console.log('[seo-metadata] Generated from article:', segments[1])
          }
        } catch (e) {
          console.log('[seo-metadata] Article not found:', segments[1])
        }
      }
    }
    
    // Fallback to auto-generate
    if (!seoData) {
      seoData = generateAutoSEO(path)
      console.log('[seo-metadata] Auto-generated for:', path)
    }
    
    // Return JSON response
    return new Response(
      JSON.stringify({
        path,
        ...seoData,
        canonical: `${BASE_URL}${path}`,
        site_name: SITE_NAME,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
          'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
        },
      }
    )
    
  } catch (err) {
    console.error('[seo-metadata] Error:', err)
    
    // Return default SEO on error
    return new Response(
      JSON.stringify({
        title: `${SITE_NAME} - Beli Produk Digital Murah`,
        description: 'Zuxop Store - Tempat terbaik beli aplikasi premium, pulsa & data, top up game, bayar tagihan PLN/PDAM, dan voucher digital.',
        ogImage: DEFAULT_OG_IMAGE,
        ogType: 'website',
        keywords: 'beli aplikasi premium, pulsa murah, top up game, bayar tagihan online',
        canonical: `${BASE_URL}/`,
        site_name: SITE_NAME,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
          'Cache-Control': 'public, max-age=3600',
        },
      }
    )
  }
})
