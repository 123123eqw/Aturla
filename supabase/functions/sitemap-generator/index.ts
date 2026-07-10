// Dynamic Sitemap Generator - Fetches products & articles from Supabase Database
// This ensures newly uploaded products automatically appear in sitemap

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { getCorsHeaders } from '../_shared/cors.ts'

interface SitemapUrl {
  url: string
  priority: string
  changefreq: string
  lastmod: string
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function getToday(): string {
  return new Date().toISOString().split('T')[0]
}

// Static URLs configuration
const staticUrls: Omit<SitemapUrl, 'lastmod'>[] = [
  // Homepage & Main Pages
  { url: 'https://zuxop.com/', priority: '1.0', changefreq: 'daily' },
  { url: 'https://zuxop.com/products', priority: '0.9', changefreq: 'daily' },
  { url: 'https://zuxop.com/categories', priority: '0.8', changefreq: 'weekly' },
  { url: 'https://zuxop.com/articles', priority: '0.7', changefreq: 'weekly' },
  { url: 'https://zuxop.com/cara-order', priority: '0.5', changefreq: 'monthly' },
  { url: 'https://zuxop.com/coin-cashback', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/wishlist', priority: '0.5', changefreq: 'monthly' },
  { url: 'https://zuxop.com/compare', priority: '0.5', changefreq: 'monthly' },
  
  // PPOB & Voucher Pages
  { url: 'https://zuxop.com/ppob', priority: '0.8', changefreq: 'weekly' },
  { url: 'https://zuxop.com/pulsa', priority: '0.8', changefreq: 'weekly' },
  { url: 'https://zuxop.com/paket-data', priority: '0.8', changefreq: 'weekly' },
  { url: 'https://zuxop.com/listrik', priority: '0.8', changefreq: 'weekly' },
  { url: 'https://zuxop.com/pdam', priority: '0.7', changefreq: 'weekly' },
  { url: 'https://zuxop.com/bpjs', priority: '0.7', changefreq: 'weekly' },
  { url: 'https://zuxop.com/voucher', priority: '0.8', changefreq: 'weekly' },
  { url: 'https://zuxop.com/games', priority: '0.8', changefreq: 'weekly' },
  { url: 'https://zuxop.com/jasa', priority: '0.7', changefreq: 'weekly' },
  { url: 'https://zuxop.com/sale', priority: '0.9', changefreq: 'daily' },
  
  // Nokos Main Page
  { url: 'https://zuxop.com/nokos', priority: '0.9', changefreq: 'daily' },
  { url: 'https://zuxop.com/nokos/apps', priority: '0.85', changefreq: 'daily' },
  
  // Affiliate & Shopee
  { url: 'https://zuxop.com/affiliate/leaderboard', priority: '0.6', changefreq: 'daily' },
  { url: 'https://zuxop.com/shopee', priority: '0.6', changefreq: 'daily' },
  { url: 'https://zuxop.com/shopee-affiliate', priority: '0.6', changefreq: 'daily' },
  
  // Legal & Info Pages
  { url: 'https://zuxop.com/terms', priority: '0.4', changefreq: 'monthly' },
  { url: 'https://zuxop.com/privacy', priority: '0.4', changefreq: 'monthly' },
  { url: 'https://zuxop.com/refund', priority: '0.4', changefreq: 'monthly' },
  { url: 'https://zuxop.com/faq', priority: '0.5', changefreq: 'monthly' },
]

// Popular Nokos Countries for SEO (180+ countries available)
const nokosCountries: Omit<SitemapUrl, 'lastmod'>[] = [
  // Top Tier - Most Popular
  { url: 'https://zuxop.com/nokos/amerika-serikat', priority: '0.85', changefreq: 'daily' },
  { url: 'https://zuxop.com/nokos/inggris', priority: '0.85', changefreq: 'daily' },
  { url: 'https://zuxop.com/nokos/indonesia', priority: '0.85', changefreq: 'daily' },
  { url: 'https://zuxop.com/nokos/india', priority: '0.8', changefreq: 'daily' },
  { url: 'https://zuxop.com/nokos/malaysia', priority: '0.8', changefreq: 'daily' },
  { url: 'https://zuxop.com/nokos/singapura', priority: '0.8', changefreq: 'daily' },
  { url: 'https://zuxop.com/nokos/jepang', priority: '0.8', changefreq: 'daily' },
  { url: 'https://zuxop.com/nokos/korea-selatan', priority: '0.8', changefreq: 'daily' },
  { url: 'https://zuxop.com/nokos/thailand', priority: '0.75', changefreq: 'daily' },
  { url: 'https://zuxop.com/nokos/vietnam', priority: '0.75', changefreq: 'daily' },
  { url: 'https://zuxop.com/nokos/filipina', priority: '0.75', changefreq: 'daily' },
  { url: 'https://zuxop.com/nokos/china', priority: '0.75', changefreq: 'daily' },
  { url: 'https://zuxop.com/nokos/hong-kong', priority: '0.75', changefreq: 'daily' },
  { url: 'https://zuxop.com/nokos/taiwan', priority: '0.75', changefreq: 'daily' },
  { url: 'https://zuxop.com/nokos/australia', priority: '0.75', changefreq: 'daily' },
  { url: 'https://zuxop.com/nokos/kanada', priority: '0.75', changefreq: 'daily' },
  
  // Second Tier - Popular
  { url: 'https://zuxop.com/nokos/jerman', priority: '0.7', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/prancis', priority: '0.7', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/belanda', priority: '0.7', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/italia', priority: '0.7', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/spanyol', priority: '0.7', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/rusia', priority: '0.7', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/turki', priority: '0.7', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/arab-saudi', priority: '0.7', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/uni-emirat-arab', priority: '0.7', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/brasil', priority: '0.65', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/meksiko', priority: '0.65', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/argentina', priority: '0.65', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/selandia-baru', priority: '0.65', changefreq: 'weekly' },
  
  // Third Tier - Others
  { url: 'https://zuxop.com/nokos/swedia', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/norwegia', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/denmark', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/finlandia', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/polandia', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/swiss', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/belgia', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/portugal', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/austria', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/yunani', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/irlandia', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/islandia', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/kroasia', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/ceko', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/hungaria', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/romania', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/bulgaria', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/slovakia', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/slovenia', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/serbia', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/bosnia-dan-herzegovina', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/albania', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/montenegro', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/makedonia-utara', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/ukraina', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/belarus', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/moldova', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/lituania', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/latvia', priority: '0.6', changefreq: 'weekly' },
  { url: 'https://zuxop.com/nokos/estonia', priority: '0.6', changefreq: 'weekly' },
]

Deno.serve(async (req: Request) => {
  // SECURITY: Dynamic CORS — restrict to allowed origins, never wildcard
  const corsHeaders = getCorsHeaders(req.headers.get('origin'))

  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const today = getToday()
    
    // Initialize Supabase client with service role key
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
    
    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Supabase credentials not configured')
    }
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey)
    
    // Fetch active products from database
    console.log('[sitemap-generator] Fetching products from database...')
    const { data: products, error: productsError } = await supabase
      .from('products')
      .select('slug, updated_at, created_at, is_active')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
    
    if (productsError) {
      console.error('[sitemap-generator] Error fetching products:', productsError)
    }
    
    // Fetch articles from database
    console.log('[sitemap-generator] Fetching articles from database...')
    const { data: articles, error: articlesError } = await supabase
      .from('articles')
      .select('slug, updated_at, created_at, featured')
      .order('created_at', { ascending: false })
    
    if (articlesError) {
      console.error('[sitemap-generator] Error fetching articles:', articlesError)
    }
    
    // Generate product URLs from database
    const productUrls: SitemapUrl[] = (products || []).map((product: { slug: string; updated_at?: string; created_at?: string }) => ({
      url: `https://zuxop.com/product/${product.slug}`,
      priority: '0.8', // Higher priority for products
      changefreq: 'weekly',
      lastmod: (product.updated_at || product.created_at || today).split('T')[0],
    }))
    
    // Generate article URLs from database
    const articleUrls: SitemapUrl[] = (articles || []).map((article: { slug: string; updated_at?: string; created_at?: string; featured?: boolean }) => ({
      url: `https://zuxop.com/article/${article.slug}`,
      priority: article.featured ? '0.8' : '0.6',
      changefreq: 'weekly',
      lastmod: (article.updated_at || article.created_at || today).split('T')[0],
    }))
    
    // Generate nokos country URLs
    const nokosUrls: SitemapUrl[] = nokosCountries.map((country) => ({
      ...country,
      lastmod: today,
    }))
    
    // Combine all URLs
    const allUrls: SitemapUrl[] = [
      ...staticUrls.map(u => ({ ...u, lastmod: today })),
      ...productUrls,
      ...articleUrls,
      ...nokosUrls,
    ]
    
    // Remove duplicates (keep highest priority if duplicate)
    const urlMap = new Map<string, SitemapUrl>()
    for (const url of allUrls) {
      const existing = urlMap.get(url.url)
      if (!existing || parseFloat(url.priority) > parseFloat(existing.priority)) {
        urlMap.set(url.url, url)
      }
    }
    const uniqueUrls = Array.from(urlMap.values())
    
    console.log(`[sitemap-generator] Generated sitemap with ${uniqueUrls.length} URLs`)
    console.log(`[sitemap-generator] - Static: ${staticUrls.length}`)
    console.log(`[sitemap-generator] - Products: ${productUrls.length}`)
    console.log(`[sitemap-generator] - Articles: ${articleUrls.length}`)
    console.log(`[sitemap-generator] - Nokos Countries: ${nokosUrls.length}`)
    
    // Build XML sitemap
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
    xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
    
    for (const { url, priority, changefreq, lastmod } of uniqueUrls) {
      xml += '  <url>\n'
      xml += `    <loc>${escapeXml(url)}</loc>\n`
      xml += `    <lastmod>${lastmod}</lastmod>\n`
      xml += `    <changefreq>${changefreq}</changefreq>\n`
      xml += `    <priority>${priority}</priority>\n`
      
      // Add alternate language versions
      xml += `    <xhtml:link rel="alternate" hreflang="id" href="${escapeXml(url)}" />\n`
      xml += `    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(url)}?lang=en" />\n`
      xml += `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(url)}" />\n`
      
      xml += '  </url>\n'
    }
    
    xml += '</urlset>'
    
    // Return XML response
    return new Response(xml, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/xml',
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      },
    })
    
  } catch (error) {
    console.error('[sitemap-generator] Fatal error:', error)
    
    // Return empty sitemap on error (don't break SEO)
    const today = getToday()
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
    xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
    
    // Fallback to static URLs + nokos countries
    const fallbackUrls = [...staticUrls, ...nokosCountries]
    for (const { url, priority, changefreq } of fallbackUrls) {
      xml += '  <url>\n'
      xml += `    <loc>${escapeXml(url)}</loc>\n`
      xml += `    <lastmod>${today}</lastmod>\n`
      xml += `    <changefreq>${changefreq}</changefreq>\n`
      xml += `    <priority>${priority}</priority>\n`
      // Add alternate language versions
      xml += `    <xhtml:link rel="alternate" hreflang="id" href="${escapeXml(url)}" />\n`
      xml += `    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(url)}?lang=en" />\n`
      xml += `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(url)}" />\n`
      xml += '  </url>\n'
    }
    
    xml += '</urlset>'
    
    return new Response(xml, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/xml',
        'Cache-Control': 'public, max-age=3600',
      },
    })
  }
})
