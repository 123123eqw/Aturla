// scripts/verify-seo.mjs
// Verifikasi apa yang BENAR-BENAR dilihat Google di setiap route
// Jalankan: node scripts/verify-seo.mjs

import { chromium } from 'playwright'

const SITE   = 'https://zuxop.com'
const ROUTES = ['/', '/apps-premium', '/nokos', '/topup-game', '/ppob', '/jasa']

function extract(html, pattern) {
  const m = html.match(pattern)
  return m ? m[1].trim() : null
}

function shortStr(s, n = 55) {
  if (!s) return null
  return s.length > n ? s.slice(0, n) + '…' : s
}

async function verify() {
  console.log('\n🔍  Zuxop SEO Verifier — live site\n')

  const browser = await chromium.launch()

  for (const route of ROUTES) {
    const url  = `${SITE}${route}` 
    const page = await browser.newPage()
    console.log(`\n${'─'.repeat(60)}`)
    console.log(`📄  ${url}`)

    // RAW: apa yang dikirim server (tanpa JavaScript)
    const res     = await page.goto(url, { waitUntil: 'commit' })
    const rawHtml = await res.text()

    const rawTitle  = extract(rawHtml, /<title[^>]*>(.*?)<\/title>/i)
    const rawJsonLd = rawHtml.includes('application/ld+json')
    const rawDesc   = extract(rawHtml, /name=["']description["'][^>]+content=["']([^"']+)/i)

    console.log('\n  📦 SERVER (tanpa JS — ini yang Google baca):')
    console.log(`     ${rawTitle  ? '✅' : '❌'}  title      : ${shortStr(rawTitle) ?? 'TIDAK ADA'}`)
    console.log(`     ${rawDesc   ? '✅' : '❌'}  description: ${shortStr(rawDesc)  ?? 'TIDAK ADA'}`)
    console.log(`     ${rawJsonLd ? '✅' : '❌'}  JSON-LD    : ${rawJsonLd ? 'ADA' : 'TIDAK ADA ← MASALAH UTAMA'}`)

    // RENDERED: setelah JavaScript jalan
    await page.goto(url, { waitUntil: 'networkidle', timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(2000)
    const rendered = await page.content()

    const rTitle  = extract(rendered, /<title[^>]*>(.*?)<\/title>/i)
    const rJsonLd = rendered.includes('application/ld+json')

    console.log('\n  🌐 BROWSER (setelah JS — ini yang user lihat):')
    console.log(`     ${rTitle  ? '✅' : '❌'}  title : ${shortStr(rTitle) ?? 'TIDAK ADA'}`)
    console.log(`     ${rJsonLd ? '✅' : '❌'}  JSON-LD: ${rJsonLd ? 'ADA' : 'TIDAK ADA'}`)

    // Diagnosis
    if (!rawJsonLd && rJsonLd) {
      console.log('\n  🚨 JSON-LD hanya ada di browser — Google tidak bisa membacanya!')
      console.log('     → Solusi: jalankan npm run build:seo')
    } else if (rawJsonLd && rJsonLd) {
      console.log('\n  ✅ Halaman sudah prerendered dengan benar!')
    }

    await page.close()
  }

  await browser.close()
  console.log('\n' + '─'.repeat(60) + '\n')
}

verify().catch(console.error)
