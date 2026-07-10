// scripts/prerender.mjs
// Enterprise-grade prerender — renders all public routes to static HTML
// Includes validation for SEO meta tags, JSON-LD, and AI search readiness
// Run: node scripts/prerender.mjs

import { chromium } from 'playwright'
import { createServer as createHttpServer } from 'http'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, resolve, join, extname } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT      = resolve(__dirname, '..')
const DIST      = join(ROOT, 'dist')
const PORT      = 7357
const TIMEOUT   = 15000

// ── ALL PUBLIC ROUTES ────────────────────────────────────────
const ROUTES = [
  '/',
  '/products',
  '/nokos',
  '/games',
  '/ppob',
  '/jasa',
  '/info',
  '/privacy',
  '/terms',
  '/faq',
  '/refund',
  '/articles',
  '/cara-order',
  '/coin-cashback',
  '/affiliate',
  '/categories',
  '/best-sellers',
  '/sale',
  // Category pages
  '/category/ai-tools',
  '/category/streaming',
  '/category/productivity',
  '/category/creative-tools',
  '/category/vpn',
  // PPOB sub-pages
  '/ppob/pulsa',
  '/ppob/paket-data',
  '/ppob/listrik',
]

const MIME = {
  '.html':  'text/html; charset=utf-8',
  '.js':    'application/javascript',
  '.css':   'text/css',
  '.json':  'application/json',
  '.png':   'image/png',
  '.jpg':   'image/jpeg',
  '.jpeg':  'image/jpeg',
  '.svg':   'image/svg+xml',
  '.ico':   'image/x-icon',
  '.woff':  'font/woff',
  '.woff2': 'font/woff2',
  '.webp':  'image/webp',
  '.txt':   'text/plain',
}

// ── START HTTP SERVER ─────────────────────────────────────────
function startServer() {
  return new Promise((resolve, reject) => {
    const server = createHttpServer((req, res) => {
      let urlPath = req.url.split('?')[0]
      if (urlPath === '/') urlPath = '/index.html'

      let filePath = join(DIST, urlPath)

      // SPA fallback
      if (!existsSync(filePath) || !extname(filePath)) {
        filePath = join(DIST, 'index.html')
      }

      try {
        const content = readFileSync(filePath)
        const mime = MIME[extname(filePath)] || 'application/octet-stream'
        res.writeHead(200, { 'Content-Type': mime })
        res.end(content)
      } catch {
        res.writeHead(404)
        res.end('Not found')
      }
    })

    server.listen(PORT, () => resolve(server))
    server.on('error', reject)
  })
}

// ── MAIN ─────────────────────────────────────────────────────
async function prerender() {
  console.log('\n🚀  Zuxop Enterprise Prerender\n')
  console.log('   Covers: SEO meta tags, JSON-LD, AI search readiness\n')

  if (!existsSync(DIST)) {
    console.error('❌  dist/ tidak ditemukan. Jalankan npm run build terlebih dahulu.\n')
    process.exit(1)
  }

  const server  = await startServer()
  const browser = await chromium.launch({ args: ['--no-sandbox'] })
  const results = []

  console.log(`📡  Server: http://localhost:${PORT}\n`)
  console.log('─'.repeat(60))

  for (const route of ROUTES) {
    const url  = `http://localhost:${PORT}${route}`
    const page = await browser.newPage()

    // Block heavy assets for faster rendering
    await page.route('**/*.{png,jpg,jpeg,gif,webp,svg,woff,woff2,ttf,otf,eot}', (r) => r.abort())

    console.log(`\n⏳  ${route}`)

    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout: TIMEOUT })

      // Wait for React to render content
      await page.waitForFunction(
        () => {
          const root = document.getElementById('root')
          const isEmpty = !root || root.innerHTML.trim() === '' || root.innerHTML.includes('Memuat Zuxop')
          return !isEmpty
        },
        { timeout: TIMEOUT }
      ).catch(() => console.warn(`  ⚠️  Content not fully rendered — using current HTML`))

      // Wait for Helmet to inject title & meta
      await page.waitForFunction(
        () => {
          const title = document.title
          return title && title !== '' && title !== 'Vite App' && title !== 'Loading...'
        },
        { timeout: 5000 }
      ).catch(() => {})

      // Extra wait for async operations
      await page.waitForTimeout(800)

      const html = await page.content()

      // Validation checks
      const hasTitle     = /<title>[^<]+<\/title>/.test(html)
      const hasJsonLd    = html.includes('application/ld+json')
      const hasOgTitle   = html.includes('og:title')
      const hasOgDesc    = html.includes('og:description')
      const hasOgImage   = html.includes('og:image')
      const hasCanonical = html.includes('rel="canonical"')
      const hasHreflang  = html.includes('hreflang')
      const hasH1        = /<h1[^>]*>[^<]+<\/h1>/.test(html)
      const hasLlmsTxt   = html.includes('llms.txt')

      const s = (ok) => ok ? '✅' : '❌'
      console.log(`  ${s(hasTitle)} title  ${s(hasOgTitle)} og:title  ${s(hasOgDesc)} og:desc  ${s(hasOgImage)} og:image`)
      console.log(`  ${s(hasJsonLd)} JSON-LD  ${s(hasCanonical)} canonical  ${s(hasHreflang)} hreflang  ${s(hasH1)} h1`)
      console.log(`  ${s(hasLlmsTxt)} llms.txt link`)

      // Write output
      let outputPath
      if (route === '/') {
        outputPath = join(DIST, 'index.html')
      } else {
        outputPath = join(DIST, route.replace(/^\//, ''), 'index.html')
      }

      mkdirSync(dirname(outputPath), { recursive: true })
      writeFileSync(outputPath, html, 'utf-8')
      console.log(`  💾  → ${outputPath.replace(ROOT, '.')}`)

      results.push({
        route, ok: true,
        hasTitle, hasJsonLd, hasOgTitle, hasOgDesc, hasOgImage,
        hasCanonical, hasHreflang, hasH1, hasLlmsTxt,
      })
    } catch (err) {
      console.error(`  ❌  Error: ${err.message}`)
      results.push({ route, ok: false, error: err.message })
    } finally {
      await page.close()
    }
  }

  await browser.close()
  server.close()

  // ── SUMMARY ──────────────────────────────────────────────────
  const ok       = results.filter(r => r.ok).length
  const failed   = results.filter(r => !r.ok).length
  const noTitle  = results.filter(r => r.ok && !r.hasTitle).length
  const noJsonLd = results.filter(r => r.ok && !r.hasJsonLd).length
  const noOg     = results.filter(r => r.ok && (!r.hasOgTitle || !r.hasOgDesc)).length
  const noH1     = results.filter(r => r.ok && !r.hasH1).length

  console.log('\n' + '═'.repeat(60))
  console.log('📊  PRERENDER RESULTS')
  console.log('═'.repeat(60))
  console.log(`✅  Success      : ${ok} / ${ROUTES.length} pages`)
  if (failed)   console.log(`❌  Failed       : ${failed} pages`)
  if (noTitle)  console.log(`⚠️   No title     : ${noTitle} pages`)
  if (noJsonLd) console.log(`⚠️   No JSON-LD   : ${noJsonLd} pages`)
  if (noOg)     console.log(`⚠️   No OG tags   : ${noOg} pages`)
  if (noH1)     console.log(`⚠️   No H1        : ${noH1} pages`)

  console.log('\n📋  AI SEARCH READINESS')
  console.log('─'.repeat(60))
  const aiReady = results.filter(r => r.ok && r.hasTitle && r.hasJsonLd && r.hasOgTitle && r.hasH1).length
  console.log(`🤖  AI-ready pages: ${aiReady} / ${ok}`)
  console.log(`📄  llms.txt link : ${results.filter(r => r.ok && r.hasLlmsTxt).length} / ${ok}`)

  if (failed === 0 && noTitle === 0 && noOg === 0) {
    console.log('\n🎉  All pages prerendered successfully! dist/ ready for deploy.\n')
  } else {
    console.log('\n⚠️   Some issues found — check details above.\n')
  }

  // Exit with error code if critical issues
  if (failed > 0) process.exit(1)
}

prerender().catch((err) => {
  console.error('\nFatal error:', err.message)
  process.exit(1)
})
