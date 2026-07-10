// @ts-nocheck
// Telegram Bot Alert Service
// Sends critical alerts to admin Telegram chat

const TELEGRAM_BOT_TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') || ''
const TELEGRAM_CHAT_ID = Deno.env.get('TELEGRAM_CHAT_ID') || ''

export async function sendTelegramAlert(message: string, level: 'info' | 'warning' | 'critical' = 'info'): Promise<boolean> {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    console.log('[telegram] Bot token or chat ID not configured, skipping alert')
    return false
  }

  const emoji = level === 'critical' ? '🚨' : level === 'warning' ? '⚠️' : 'ℹ️'
  const fullMessage = `${emoji} <b>Zuxop Alert</b>\n\n${message}`

  try {
    const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text: fullMessage,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    })

    if (!res.ok) {
      const body = await res.text()
      console.error('[telegram] Failed to send alert:', res.status, body)
      return false
    }

    return true
  } catch (err) {
    console.error('[telegram] Error sending alert:', err)
    return false
  }
}

// Pre-built alert templates
export function alertNokosOrderFailed(params: {
  userId: string
  country: string
  product: string
  operator: string
  error: string
  priceIDR?: number
}) {
  const msg = `<b>Nokos Order GAGAL</b>
  
👤 User: <code>${params.userId}</code>
🌍 ${params.country} / ${params.product}
📡 Operator: ${params.operator}
${params.priceIDR ? `💰 Harga: Rp ${params.priceIDR.toLocaleString()}` : ''}

❌ Error: ${params.error}`

  return sendTelegramAlert(msg, 'warning')
}

export function alertPriceMismatch(params: {
  country: string
  product: string
  operator: string
  expectedUSD: number
  actualUSD: number
  priceIDR: number
}) {
  const msg = `<b>PRICE MISMATCH - Order Dibatalkan!</b>

🌍 ${params.country} / ${params.product}
📡 Operator: ${params.operator}
💵 Expected: $${params.expectedUSD}
💸 Actual 5SIM: $${params.actualUSD}
💰 Harga jual: Rp ${params.priceIDR.toLocaleString()}

⚡ Order otomatis di-cancel. Catalog entry di-deactivate.
🔄 Sync berikutnya akan update harga.`

  return sendTelegramAlert(msg, 'critical')
}

export function alert5simBalanceLow(balance: number) {
  const msg = `<b>5SIM Balance RENDAH!</b>

💰 Sisa balance: $${balance.toFixed(2)}

⚠️ Segera top up 5SIM agar order nokos tidak gagal.`

  return sendTelegramAlert(msg, 'critical')
}

export function alertDailySummary(params: {
  totalOrders: number
  successOrders: number
  failedOrders: number
  revenue: number
  cost: number
}) {
  const profit = params.revenue - params.cost
  const msg = `<b>📊 Ringkasan Harian Nokos</b>

📦 Total Order: ${params.totalOrders}
✅ Sukses: ${params.successOrders}
❌ Gagal: ${params.failedOrders}
💰 Revenue: Rp ${params.revenue.toLocaleString()}
💸 Cost: Rp ${params.cost.toLocaleString()}
📈 Profit: Rp ${profit.toLocaleString()}`

  return sendTelegramAlert(msg, 'info')
}
