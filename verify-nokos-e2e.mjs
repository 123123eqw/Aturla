// E2E test for /id/nokos order widget — verifies App → Negara → Server flow
import { chromium } from 'playwright'

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await context.newPage()

const consoleLogs = []
page.on('console', (msg) => consoleLogs.push(`[${msg.type()}] ${msg.text()}`))

const errors = []
page.on('pageerror', (err) => errors.push(`PAGE ERROR: ${err.message}`))
page.on('response', async (resp) => {
  if (resp.status() >= 400) errors.push(`HTTP ${resp.status()}: ${resp.url()}`)
})

console.log('→ Navigating to http://localhost:5174/id/nokos')
await page.goto('http://localhost:5174/id/nokos', { waitUntil: 'domcontentloaded', timeout: 30000 })
await page.waitForTimeout(2500)

const widgetSelector = 'section#nokos-order'

async function pickFirstOption(label) {
  // Click the dropdown trigger matching the placeholder
  const trigger = page.locator(`${widgetSelector} button`).filter({ hasText: label }).first()
  await trigger.waitFor({ timeout: 15000 })
  const disabled = await trigger.isDisabled()
  if (disabled) {
    console.log(`  ✗ Trigger "${label}" is disabled`)
    return false
  }
  await trigger.click()
  // Wait for dropdown to actually open
  await page.waitForSelector('div.fixed.z-\\[9999\\]', { timeout: 10000 })
  await page.waitForTimeout(500)
  // Pick the first option button (not the search input)
  const options = page.locator('div.fixed.z-\\[9999\\] button')
  const count = await options.count()
  console.log(`  → ${count} options visible`)
  if (count === 0) {
    // close
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    return false
  }
  const firstText = await options.first().textContent()
  console.log(`  → First option: "${firstText?.trim().slice(0, 60)}"`)
  await options.first().click()
  await page.waitForTimeout(2000)
  return true
}

async function pickOptionByText(label, containsText) {
  const trigger = page.locator(`${widgetSelector} button`).filter({ hasText: label }).first()
  await trigger.waitFor({ timeout: 15000 })
  const disabled = await trigger.isDisabled()
  if (disabled) {
    console.log(`  ✗ Trigger "${label}" is disabled`)
    return false
  }
  await trigger.click()
  await page.waitForSelector('div.fixed.z-\\[9999\\]', { timeout: 10000 })
  await page.waitForTimeout(500)
  const options = page.locator('div.fixed.z-\\[9999\\] button')
  const count = await options.count()
  console.log(`  → ${count} options visible`)
  if (count === 0) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    return false
  }
  // Find option matching containsText
  const opt = page.locator('div.fixed.z-\\[9999\\] button').filter({ hasText: containsText }).first()
  await opt.click()
  await page.waitForTimeout(2000)
  return true
}

// === STEP 1: Pick first app ===
console.log('\n=== STEP 1: Pick first app ===')
const ok1 = await pickFirstOption('Pilih Aplikasi')
if (!ok1) {
  await page.screenshot({ path: 'verify-nokos-fail.png', fullPage: false })
  await browser.close()
  process.exit(1)
}

// === STEP 2: Verify countries ===
console.log('\n=== STEP 2: Verify country dropdown ===')
// Look for the Negara trigger button - it's now enabled
const negaraTrigger = page.locator(`${widgetSelector} button`).filter({ hasText: /Negara|Pilih negara/i }).first()
const negaraDisabled = await negaraTrigger.isDisabled()
console.log(`  negara disabled? ${negaraDisabled}`)
if (negaraDisabled) {
  // Find which buttons exist
  const allBtns = await page.locator(`${widgetSelector} button`).all()
  for (let i = 0; i < Math.min(5, allBtns.length); i++) {
    const t = await allBtns[i].textContent()
    const d = await allBtns[i].isDisabled()
    console.log(`    [${i}] (d=${d}) "${t?.trim().slice(0, 50)}"`)
  }
}

// Try Indonesia specifically
const ok2 = await pickOptionByText('Pilih negara', 'Indonesia')
if (!ok2) {
  await page.screenshot({ path: 'verify-nokos-fail2.png', fullPage: false })
}

// Wait for services to load
console.log('\n=== Waiting 8s for services to load ===')
await page.waitForTimeout(8000)

// === STEP 3: Verify server dropdown ===
console.log('\n=== STEP 3: Verify server dropdown ===')
const ok3 = await pickFirstOption('Pilih operator')
if (!ok3) {
  // Try alt text
  const ok3b = await pickFirstOption('Operator')
}

// Inspect buttons after country pick
console.log('\n=== Button texts after country pick ===')
const allBtnsFinal = await page.locator(`${widgetSelector} button`).all()
for (let i = 0; i < Math.min(8, allBtnsFinal.length); i++) {
  const t = await allBtnsFinal[i].textContent()
  const d = await allBtnsFinal[i].isDisabled()
  console.log(`  [${i}] (d=${d}) "${t?.trim().slice(0, 60)}"`)
}

// Take a final screenshot
await page.screenshot({ path: 'verify-nokos-final.png', fullPage: false })

// === Console logs ===
console.log('\n=== Console logs (getServicesViaRest) ===')
const relevantLogs = consoleLogs.filter((l) => l.includes('[getServicesViaRest]') || l.includes('Error'))
if (relevantLogs.length === 0) {
  console.log('  (no logs)')
} else {
  relevantLogs.slice(0, 10).forEach((l) => console.log('  ', l.slice(0, 200)))
}

console.log('\n=== ALL console logs (last 50) ===')
consoleLogs.slice(-50).forEach((l) => console.log('  ', l.slice(0, 200)))

console.log('\n=== Errors ===')
if (errors.length === 0) console.log('  (none)')
else errors.slice(0, 5).forEach((e) => console.log('  ', e.slice(0, 200)))

await browser.close()
console.log('\n=== DONE ===')
