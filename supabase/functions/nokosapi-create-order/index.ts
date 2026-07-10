// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

/**
 * NOKOSAPI Create Order — nokos.co.id provider
 * ─────────────────────────────────────────────
 * 1. Verify user JWT
 * 2. Get price from nokosapi_catalog
 * 3. Check wallet balance
 * 4. POST ?action=getNumber to nokos.co.id
 * 5. Deduct balance atomically
 * 6. Save order to nokosapi_orders
 */
import { corsHeaders } from '../_shared/cors.ts'
import { getAdminClient, getAuthedUser } from '../_shared/supabase-admin.ts'
import { alertNokosOrderFailed } from '../_shared/telegram.ts'

const NOKOS_BASE = 'https://nokos.co.id/api/'
const NOKOS_API_KEY = Deno.env.get('NOKOS_API_KEY') || '1aa95323bc50ebb0cf18ba86c0e1cecba20a4abb13cc387f341a03ec01cefdaf'

// NOKOS product slug → service code
const SLUG_TO_CODE: Record<string, string> = {
  whatsapp:'wa', telegram:'tg', tinder:'oi', google:'go', facebook:'fb',
  instagram:'ig', twitter:'tw', tiktok:'tt', snapchat:'sc', discord:'dc',
  linkedin:'li', amazon:'am', netflix:'nf', spotify:'sp', apple:'ap',
  microsoft:'ms', binance:'bn', bybit:'bb', coinbase:'cb', line:'ln',
  viber:'vb', wechat:'wc', steam:'st', epicgames:'ep', shopee:'sh',
  tokopedia:'tp', lazada:'lz', grab:'gr', gojek:'gj', ovo:'ov',
  dana:'da', youtube:'yt', yahoo:'yh', ebay:'eb', airbnb:'ab',
  uber:'ub', kakao:'kk', zalo:'zl', baidu:'bd', alibaba:'al',
}

// NOKOS country slug → country ID
const SLUG_TO_ID: Record<string, number> = {
  indonesia:6, russia:0, usa:187, uk:16, ukraine:2, kazakhstan:22,
  china:1, philippines:4, myanmar:11, malaysia:13, vietnam:10,
  kyrgyzstan:44, israel:15, hongkong:50, cambodia:9, laos:56,
  austria:42, panama:7, brazil:73, germany:43, morocco:8, ireland:36,
  thailand:5, netherlands:17, latvia:18, pakistan:3, belarus:14,
  azerbaijan:20, korea:12, sweden:21, czech:19, tunisia:23, poland:24,
  bangladesh:25, senegal:26, turkey:27, finland:28, newzealand:29,
  france:30, togo:31, chad:32, iceland:33, albania:34, moldova:35,
  palestine:37, hungary:38, mali:39, paraguay:40, honduras:41,
  nicaragua:45, guatemala:46, uae:47, bolivia:48, algeria:49,
  portugal:51, japan:52, rwanda:53, italy:54, nigeria:55,
  saudiarabia:57, mexico:58, venezuela:59, ghana:60, romania:61,
  cameroon:62, spain:63, guinea:64, liberia:65, uganda:66,
  mauritania:67, sudan:68, nepal:69, tajikistan:70, zimbabwe:71,
  chile:72, congo:74, greece:75, uruguay:76, iraq:77, mauritius:78,
  armenia:79, malawi:80, bulgaria:81, zambia:82, estonia:83, oman:84,
  dominican:85, cuba:86, southafrica:87, kenya:88, ecuador:89,
  australia:90, taiwan:91, macedonia:92, singapore:93, brunei:94,
  mozambique:95, somalia:96, peru:97, mongolia:98, jordan:99,
  colombia:100, gabon:101, switzerland:102, bhutan:103, norway:104,
  kuwait:105, qatar:106, canada:107, argentina:108, india:109,
  denmark:110, srilanka:111, elsalvador:112, costarica:113,
  serbia:114, croatia:115, lithuania:116, georgia:117, uzbekistan:118,
  afghanistan:119, haiti:120, jamaica:121, suriname:122, guyana:123,
  belize:124, bahamas:125, aruba:126, seychelles:127, comoros:128,
  djibouti:129, guadeloupe:130, montenegro:131, samoa:132,
  solomonislands:133, ethiopia:134, madagascar:135, botswana:136,
  angola:137, benin:138, burkinafaso:139, capeverde:140,
  ivorycoast:141, eritrea:142, gambia:143, lesotho:144, libya:145,
  namibia:146, niger:147, sierraleone:148, swaziland:149,
  turkmenistan:150, tanzania:151, macao:152,
}

async function nokosPost(action: string, body: Record<string, string | number>): Promise<any> {
  const form = new URLSearchParams()
  for (const [k, v] of Object.entries(body)) form.set(k, String(v))
  const res = await fetch(`${NOKOS_BASE}?action=${action}`, {
    method: 'POST',
    headers: {
      'X-API-Key': NOKOS_API_KEY,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form.toString(),
  })
  if (!res.ok) throw new Error(`NOKOS POST ${action} → HTTP ${res.status}: ${await res.text()}`)
  const json = await res.json()
  if (!json.success) throw new Error(`NOKOS ${action} error: ${json.error || 'unknown'}`)
  return json.data
}

function formatPrice(amount: number): string {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const respond = (data: any, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return respond({ error: 'Authorization header required' }, 401)

    const user = await getAuthedUser(authHeader)
    let body: any
    try { body = await req.json() }
    catch { return respond({ error: 'Invalid request body' }, 400) }

    // country = slug (e.g. "indonesia"), product = slug (e.g. "whatsapp"), server = "s2"|"s1"
    const { country, product, server = 's2' } = body
    if (!country || !product) return respond({ error: 'country dan product wajib diisi' }, 400)

    const nokosServer = server === 's1' ? 's1' : 's2'
    const countryId = SLUG_TO_ID[country]
    if (countryId === undefined) return respond({ error: `Negara "${country}" tidak ditemukan di NOKOS` }, 400)
    const serviceCode = SLUG_TO_CODE[product]
    if (!serviceCode) return respond({ error: `Layanan "${product}" tidak ditemukan di NOKOS` }, 400)

    const supabase = getAdminClient()

    // ── 1. Get catalog price ────────────────────────────────────────
    const { data: catalog, error: catErr } = await supabase
      .from('nokosapi_catalog')
      .select('price_idr, cost_idr, stock')
      .eq('country', country)
      .eq('product', product)
      .eq('server', nokosServer)
      .eq('is_active', true)
      .single()

    if (catErr || !catalog) {
      return respond({ error: 'Layanan NOKOS tidak tersedia untuk pilihan ini' }, 404)
    }
    if (catalog.stock <= 0) return respond({ error: 'Stok NOKOS habis' }, 400)

    const priceIDR = catalog.price_idr

    // ── 2. Check wallet balance ─────────────────────────────────────
    const { data: wallet, error: walletErr } = await supabase
      .from('wallets')
      .select('id, balance')
      .eq('user_id', user.id)
      .single()

    if (walletErr || !wallet) return respond({ error: 'Wallet tidak ditemukan' }, 404)
    if (Number(wallet.balance) < priceIDR) {
      return respond({ error: 'Saldo tidak cukup', required: priceIDR, current: Number(wallet.balance) }, 400)
    }

    // ── 3. Call NOKOS API getNumber ─────────────────────────────────
    let nokosOrder: { activation_id: number; phone: string; price: number; expires_at: string }
    try {
      console.log(`[nokosapi-create-order] getNumber service=${serviceCode} country=${countryId} server=${nokosServer}`)
      nokosOrder = await nokosPost('getNumber', { service: serviceCode, country: countryId, server: nokosServer })
      console.log('[nokosapi-create-order] NOKOS response:', JSON.stringify(nokosOrder))
    } catch (err) {
      const rawMsg = err?.message || ''
      const userMessage = rawMsg.includes('NO_NUMBERS') || rawMsg.includes('Insufficient')
        ? 'Stok nomor NOKOS habis untuk layanan ini. Coba layanan atau negara lain.'
        : `Gagal membuat nomor NOKOS: ${rawMsg}`
      alertNokosOrderFailed({ userId: user.id, country, product, operator: `nokos-${nokosServer}`, error: rawMsg, priceIDR })
      return respond({ error: userMessage }, 502)
    }

    if (!nokosOrder?.phone || !nokosOrder?.activation_id) {
      return respond({ error: 'NOKOS: tidak ada nomor tersedia saat ini' }, 400)
    }

    // ── 4. Price guard ──────────────────────────────────────────────
    const actualCostIDR = nokosOrder.price ?? 0
    const expectedCostIDR = catalog.cost_idr ?? 0
    if (actualCostIDR > 0 && expectedCostIDR > 0 && actualCostIDR > expectedCostIDR * 1.20) {
      console.error(`[nokosapi-create-order] PRICE MISMATCH: actual=${actualCostIDR} expected=${expectedCostIDR}`)
      // Cancel the NOKOS activation
      try {
        const form = new URLSearchParams({ id: String(nokosOrder.activation_id) })
        await fetch(`${NOKOS_BASE}?action=cancelActivation`, {
          method: 'POST',
          headers: { 'X-API-Key': NOKOS_API_KEY, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
        })
      } catch (_) {}
      await supabase.from('nokosapi_catalog')
        .update({ is_active: false })
        .eq('country', country).eq('product', product).eq('server', nokosServer)
      return respond({ error: 'Harga NOKOS berubah. Refresh dan coba lagi.' }, 400)
    }

    // ── 5. Deduct balance atomically ────────────────────────────────
    const { data: debitResult, error: deductErr } = await supabase.rpc('secure_wallet_debit', {
      p_user_id: user.id,
      p_amount: priceIDR,
      p_description: `Nokos (NOKOS.id): ${product} (${country}) via ${nokosServer}`,
      p_reference_type: 'nokosapi_order',
      p_reference_id: null,
    })

    if (deductErr || !debitResult?.success) {
      // Debit failed — cancel NOKOS activation
      try {
        const form = new URLSearchParams({ id: String(nokosOrder.activation_id) })
        await fetch(`${NOKOS_BASE}?action=cancelActivation`, {
          method: 'POST',
          headers: { 'X-API-Key': NOKOS_API_KEY, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
        })
      } catch (_) {}
      return respond({ error: 'Saldo tidak cukup' }, 400)
    }

    // ── 6. Save order to DB ─────────────────────────────────────────
    const MAX_EXPIRY_MS = 20 * 60 * 1000
    let expiresAt: string
    if (nokosOrder.expires_at) {
      expiresAt = new Date(Math.min(new Date(nokosOrder.expires_at).getTime(), Date.now() + MAX_EXPIRY_MS)).toISOString()
    } else {
      expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString()
    }

    const orderPayload = {
      user_id:       user.id,
      service:       product,
      service_code:  serviceCode,
      country:       country,
      country_id:    countryId,
      server:        nokosServer,
      phone:         nokosOrder.phone,
      activation_id: nokosOrder.activation_id,
      status:        'PENDING',
      price_idr:     priceIDR,
      cost_idr:      actualCostIDR || expectedCostIDR,
      expires_at:    expiresAt,
      otp:           null,
      sms_text:      null,
    }

    let order: any = null
    let orderErr: any = null
    for (let attempt = 1; attempt <= 3; attempt++) {
      const res = await supabase.from('nokosapi_orders').insert(orderPayload).select().single()
      if (!res.error) { order = res.data; break }
      orderErr = res.error
      if (attempt < 3) await new Promise(r => setTimeout(r, attempt * 200 + 100))
    }

    if (orderErr || !order) {
      // Refund balance
      await supabase.rpc('secure_wallet_credit', {
        p_user_id: user.id, p_amount: priceIDR,
        p_description: `Refund NOKOS: DB error - ${product} (${country})`,
        p_reference_type: 'nokosapi_refund', p_reference_id: null,
      }).catch(console.error)
      // Cancel activation
      try {
        const form = new URLSearchParams({ id: String(nokosOrder.activation_id) })
        await fetch(`${NOKOS_BASE}?action=cancelActivation`, {
          method: 'POST',
          headers: { 'X-API-Key': NOKOS_API_KEY, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
        })
      } catch (_) {}
      return respond({ error: 'Gagal menyimpan order. Saldo dikembalikan.' }, 500)
    }

    console.log(`[nokosapi-create-order] Order saved: ${order.id}`)

    const response = respond({ data: order })

    // Fire-and-forget notifications
    supabase.from('notifications').insert({
      user_id: user.id, type: 'order',
      title: 'Pesanan NOKOS Berhasil',
      body: `Nomor virtual ${nokosOrder.phone} untuk ${product} (${country}) aktif`,
      link: '/dashboard/nokos', is_read: false,
      metadata: { order_id: order.id, order_type: 'nokosapi', phone: nokosOrder.phone, amount: priceIDR },
    }).then(({ error: e }) => { if (e) console.error('[nokosapi-create-order] Notif failed:', e) })

    return response

  } catch (err) {
    console.error('[nokosapi-create-order] Unhandled error:', err)
    return respond({ error: err instanceof Error ? err.message : 'Terjadi kesalahan' }, 500)
  }
})
