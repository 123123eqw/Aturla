// scripts/ping-engines.mjs
// Run after deploy: node scripts/ping-engines.mjs
// Pings all search engines and submits key URLs via IndexNow

const BASE_URL = 'https://zuxop.com';
const SITEMAP_URL = `${BASE_URL}/sitemap.xml`;
const INDEXNOW_KEY = 'd825132be12c9addee11fbe191a926d1';

const KEY_PAGES = [
  '/', '/products', '/nokos', '/nokos/negara', '/nokos/apps',
  '/games', '/ppob', '/jasa', '/articles', '/faq',
  '/affiliate', '/sale', '/best-sellers', '/cara-order',
  '/coin-cashback', '/categories', '/bundle-deals',
  '/ppob/pulsa', '/ppob/paket-data', '/ppob/listrik',
  '/games/mobile-legends', '/games/free-fire', '/games/pubg-mobile',
  '/nokos/indonesia', '/nokos/usa', '/nokos/england',
  '/nokos/india', '/nokos/malaysia', '/nokos/singapore',
];

async function ping(name, url) {
  try {
    const res = await fetch(url);
    console.log(`  ${res.status < 400 ? '✅' : '❌'} ${name} — ${res.status}`);
    return res.status < 400;
  } catch (e) {
    console.log(`  ❌ ${name} — ${e.message}`);
    return false;
  }
}

async function main() {
  console.log('\n🚀 Pinging Search Engines...\n');
  console.log('─'.repeat(50));

  // 1. Google — Deprecated ping endpoint (Google uses Search Console + sitemap auto-discovery)
  console.log('  ℹ️  Google — Uses Search Console + sitemap.xml (auto-indexed)');

  // 2. Bing — Deprecated ping endpoint (replaced by IndexNow)
  console.log('  ℹ️  Bing — Uses IndexNow protocol (see below)');

  // 3. IndexNow — Submit all key pages
  console.log('\n📡 Submitting to IndexNow (Bing + Yandex + DuckDuckGo + Brave)...\n');
  
  const payload = {
    host: 'zuxop.com',
    key: INDEXNOW_KEY,
    keyLocation: `${BASE_URL}/${INDEXNOW_KEY}.txt`,
    urlList: KEY_PAGES.map(p => `${BASE_URL}${p}`),
  };

  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
    });
    console.log(`  ${res.status === 200 || res.status === 202 ? '✅' : '❌'} IndexNow API — ${res.status} (${KEY_PAGES.length} URLs submitted)`);
  } catch (e) {
    console.log(`  ❌ IndexNow API — ${e.message}`);
  }

  // 4. Also ping the deployed API endpoint
  console.log('\n📡 Pinging deployed API endpoint...\n');
  await ping('Zuxop Ping API', `${BASE_URL}/api/ping-search-engines`);

  console.log('\n' + '─'.repeat(50));
  console.log('✅ Done! Search engines have been notified.\n');
  console.log('Next steps:');
  console.log('  - Google: Check indexing in Google Search Console');
  console.log('  - Bing: Check indexing in Bing Webmaster Tools');
  console.log('  - IndexNow: URLs should be indexed within minutes\n');
}

main().catch(console.error);
