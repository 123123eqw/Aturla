// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

/*
 * Creates a virtual number order
 * 1. Verify user JWT
 * 2. Get price from nokos_catalog
 * 3. Check user wallet balance
 * 4. Call 5SIM: GET /user/buy/activation/{country}/{operator}/{product}
 * 5. Deduct balance atomically
 * 6. Save order to DB
 */
import { corsHeaders } from '../_shared/cors.ts'
import { fivesimFetch } from '../_shared/fivesim.ts'
import { getAdminClient, getAuthedUser } from '../_shared/supabase-admin.ts'
import { alertNokosOrderFailed, alertPriceMismatch } from '../_shared/telegram.ts'

// Helper to format price for notifications
function formatPrice(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const respond = (data: any, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  try {
    console.log('[nokos-create-order] Request received:', req.method, req.url)
    
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      console.log('[nokos-create-order] Missing Authorization header')
      return respond({ error: 'Authorization header required' }, 401)
    }
    
    const user = await getAuthedUser(authHeader)
    console.log('[nokos-create-order] User authenticated:', user.id)
    
    let body: any
    try {
      body = await req.json()
    } catch (e) {
      console.log('[nokos-create-order] Invalid JSON body')
      return respond({ error: 'Invalid request body' }, 400)
    }
    
    const { country, operator, product } = body
    console.log('[nokos-create-order] Request params:', { country, operator, product, userId: user.id })

    if (!country || !operator || !product) {
      return respond({ error: 'country, operator, product wajib diisi' }, 400)
    }

    // Block "any" operator — harga tidak bisa diprediksi, 5SIM bisa assign operator mahal
    if (operator === 'any') {
      return respond({ error: 'Operator "any" tidak diizinkan. Pilih operator spesifik.' }, 400)
    }

    const supabase = getAdminClient()

    // 1. Get price from catalog
    const { data: catalog, error: catError } = await supabase
      .from('nokos_catalog')
      .select('price_idr, cost_usd, stock')
      .eq('country', country)
      .eq('product', product)
      .eq('operator', operator)
      .eq('is_active', true)
      .single()

    if (catError || !catalog) {
      console.log('[nokos-create-order] Catalog not found:', { country, operator, product, catError })
      return respond({ error: 'Layanan tidak tersedia untuk pilihan ini' }, 404)
    }

    if (catalog.stock <= 0) {
      console.log('[nokos-create-order] Stock depleted:', { country, operator, product })
      return respond({ error: 'Stok habis' }, 400)
    }

    const priceIDR = catalog.price_idr
    console.log('[nokos-create-order] Price:', priceIDR)

    // 2. Get user wallet
    const { data: wallet, error: walletError } = await supabase
      .from('wallets')
      .select('id, balance')
      .eq('user_id', user.id)
      .single()

    if (walletError || !wallet) {
      console.log('[nokos-create-order] Wallet not found for user:', user.id, walletError)
      return respond({ error: 'Wallet tidak ditemukan' }, 404)
    }

    console.log('[nokos-create-order] Wallet balance:', wallet.balance, 'Required:', priceIDR)

    if (Number(wallet.balance) < priceIDR) {
      return respond({
        error: 'Saldo tidak cukup',
        required: priceIDR,
        current: Number(wallet.balance),
      }, 400)
    }

    let fivesimOrder: any
    try {
      console.log(`[nokos-create-order] Calling 5SIM API: /user/buy/activation/${country}/${operator}/${product}`)
      fivesimOrder = await fivesimFetch(
        `/user/buy/activation/${country}/${operator}/${product}` 
      )
      console.log('[nokos-create-order] 5SIM response:', JSON.stringify(fivesimOrder))
    } catch (err) {
      console.error('[nokos-create-order] 5SIM API error:', err)
      const rawMsg = err.message || ''
      let userMessage: string
      if (rawMsg.toLowerCase().includes('not enough user balance') || rawMsg.toLowerCase().includes('no free phones')) {
        userMessage = 'Gagal membuat nomor: Zuxop Nokos error 400: not enough user balance. Silahkan Hubungi Admin Agar Diperbaiki'
        // Alert admin — 5SIM balance might be depleted
        alertNokosOrderFailed({ userId: user.id, country, product, operator, error: rawMsg, priceIDR })
      } else {
        userMessage = `Gagal membuat nomor: ${rawMsg.replace(/5sim/gi, 'Zuxop Nokos')}`
        alertNokosOrderFailed({ userId: user.id, country, product, operator, error: rawMsg, priceIDR })
      }
      return respond({ error: userMessage }, 502)
    }

    if (!fivesimOrder || !fivesimOrder.phone || !fivesimOrder.id) {
      console.log('[nokos-create-order] Invalid 5SIM response:', fivesimOrder)
      return respond({
        error: 'Tidak ada nomor tersedia saat ini. Coba lagi.',
      }, 400)
    }

    // ─── PRICE GUARD: Verify actual 5SIM cost doesn't exceed our selling price ───
    const actual5simCostUSD = fivesimOrder.price ?? 0
    const expectedCostUSD = catalog.cost_usd ?? 0
    const MAX_COST_TOLERANCE = 1.20
    
    if (actual5simCostUSD > 0 && expectedCostUSD > 0 && actual5simCostUSD > expectedCostUSD * MAX_COST_TOLERANCE) {
      console.error('[nokos-create-order] PRICE MISMATCH! Actual 5SIM cost:', actual5simCostUSD, 'USD, Expected:', expectedCostUSD, 'USD, Catalog price_idr:', priceIDR)
      
      alertPriceMismatch({ country, product, operator, expectedUSD: expectedCostUSD, actualUSD: actual5simCostUSD, priceIDR })
      
      try {
        await fivesimFetch(`/user/cancel/${fivesimOrder.id}`)
        console.log('[nokos-create-order] Cancelled overpriced 5SIM order:', fivesimOrder.id)
      } catch (cancelErr) {
        console.error('[nokos-create-order] Failed to cancel overpriced order:', cancelErr)
      }
      
      try {
        await supabase
          .from('nokos_catalog')
          .update({ is_active: false })
          .eq('country', country)
          .eq('product', product)
          .eq('operator', operator)
        console.log('[nokos-create-order] Deactivated stale catalog entry')
      } catch (_) {}
      
      return respond({
        error: 'Harga provider berubah. Silakan refresh halaman dan coba lagi dengan harga terbaru.',
      }, 400)
    }
    
    if (actual5simCostUSD > 0) {
      console.log(`[nokos-create-order] Cost check OK: 5SIM charged $${actual5simCostUSD}, catalog expected $${expectedCostUSD}, selling at Rp ${priceIDR}`)
    }

    // 4. Deduct balance atomically using secure RPC
    console.log('[nokos-create-order] Deducting balance via secure_wallet_debit...')
    const { data: debitResult, error: deductError } = await supabase
      .rpc('secure_wallet_debit', {
        p_user_id: user.id,
        p_amount: priceIDR,
        p_description: `Nokos: ${product} (${country})`,
        p_reference_type: 'nokos_order',
        p_reference_id: null,
      })

    if (deductError || !debitResult?.success) {
      const errMsg = deductError?.message || debitResult?.error || 'Unknown error'
      console.log('[nokos-create-order] Balance deduction failed:', errMsg)
      try {
        await fivesimFetch(`/user/cancel/${fivesimOrder.id}`)
      } catch (_) {}
      return respond({ error: errMsg === 'Insufficient balance' ? 'Saldo tidak cukup' : 'Gagal memotong saldo. Coba lagi.' }, 400)
    }

    const updatedBalance = debitResult.balance
    console.log('[nokos-create-order] Balance deducted successfully, new balance:', updatedBalance)

    // 5. Save order to DB
    const MAX_EXPIRY_MS = 20 * 60 * 1000
    const maxExpiresAt = new Date(Date.now() + MAX_EXPIRY_MS).toISOString()
    
    let expiresAt: string
    if (fivesimOrder.expires) {
      const fivesimExpiry = new Date(fivesimOrder.expires).getTime()
      const cappedExpiry = Math.min(fivesimExpiry, Date.now() + MAX_EXPIRY_MS)
      expiresAt = new Date(cappedExpiry).toISOString()
    } else {
      expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString()
    }

    const initialStatus = fivesimOrder.status || 'PENDING'
    const initialSms = fivesimOrder.sms
    const initialOtp = (Array.isArray(initialSms) && initialSms.length > 0) ? initialSms[0].code : null
    const initialSmsText = (Array.isArray(initialSms) && initialSms.length > 0) ? initialSms[0].text : null

    console.log('[nokos-create-order] Saving order to DB, initial status from 5SIM:', initialStatus)
    const orderPayload = {
      user_id:     user.id,
      service:     product,
      country:     country,
      operator:    fivesimOrder.operator ?? operator,
      phone:       fivesimOrder.phone,
      upstream_id: fivesimOrder.id,
      status:      initialStatus,
      price_idr:   priceIDR,
      price_usd:   actual5simCostUSD > 0 ? actual5simCostUSD : catalog.cost_usd,
      expires_at:  expiresAt,
      otp:         initialOtp,
      sms_text:    initialSmsText,
    }

    let order: any = null
    let orderError: any = null

    for (let attempt = 1; attempt <= 3; attempt++) {
      const result = await supabase
        .from('nokos_orders')
        .insert(orderPayload)
        .select()
        .single()

      if (!result.error) {
        order = result.data
        orderError = null
        break
      }

      orderError = result.error
      console.log(`[nokos-create-order] Order save attempt ${attempt} failed:`, result.error)

      if (attempt < 3) {
        await new Promise(r => setTimeout(r, attempt * 200 + 100))
      }
    }

    if (orderError || !order) {
      console.error('[nokos-create-order] Order save failed after retries:', orderError)
      try {
        await supabase.rpc('secure_wallet_credit', {
          p_user_id: user.id,
          p_amount: priceIDR,
          p_description: `Refund Nokos: DB save failed - ${product} (${country})`,
          p_reference_type: 'nokos_refund',
          p_reference_id: null,
        })
        console.log('[nokos-create-order] Balance refunded after DB failure')
      } catch (refundErr) {
        console.error('[nokos-create-order] CRITICAL: Balance refund also failed:', refundErr)
      }
      try {
        await fivesimFetch(`/user/cancel/${fivesimOrder.id}`)
        console.log('[nokos-create-order] 5SIM order cancelled after DB failure')
      } catch (_) {
        console.error('[nokos-create-order] Could not cancel 5SIM order:', fivesimOrder.id)
      }
      return respond({
        error: 'Gagal menyimpan order ke database. Saldo telah dikembalikan. Silakan coba lagi.',
      }, 500)
    }

    console.log('[nokos-create-order] Order saved:', order.id)

    const immediateRefundStatuses = ['CANCELED', 'TIMEOUT', 'BANNED']
    
    if (immediateRefundStatuses.includes(initialStatus)) {
      console.log(`[nokos-create-order] 5SIM returned immediate failed status: ${initialStatus}, triggering refund`)

      try {
        const refundResponse = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/nokos-process-refund`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            order_id: order.id,
            reason: `5SIM langsung return status ${initialStatus} saat pembelian`,
          }),
        })
        
        if (refundResponse.ok) {
          console.log(`[nokos-create-order] Immediate refund processed for order ${order.id}`)
        } else {
          console.error(`[nokos-create-order] Immediate refund failed:`, await refundResponse.text())
        }
      } catch (refundErr) {
        console.error('[nokos-create-order] Immediate refund error:', refundErr)
      }

      const { data: refundedOrder } = await supabase
        .from('nokos_orders')
        .select('*')
        .eq('id', order.id)
        .single()

      return respond({ data: refundedOrder ?? { ...order, status: initialStatus } })
    }

    console.log('[nokos-create-order] Order completed successfully, returning response immediately')
    const response = respond({ data: order })

    try {
      supabase.from('notifications').insert({
        user_id:     user.id,
        type:        'order',
        title:       'Pesanan Nokos Berhasil',
        body:        `Anda telah membeli nomor virtual ${fivesimOrder.phone} untuk layanan ${product} (${country})`,
        link:        `/dashboard/nokos`,
        is_read:     false,
        metadata:    {
          order_id:   order.id,
          order_type: 'nokos',
          phone:      fivesimOrder.phone,
          amount:     priceIDR,
        },
      }).then(({ error: notifError }) => {
        if (notifError) console.error('[nokos-create-order] User notification failed:', notifError)
      })

      supabase.rpc('create_admin_notification', {
        p_type: 'admin_alert',
        p_title: 'Order Nokos Baru',
        p_body: `User ${user.email || user.id} membeli nomor ${fivesimOrder.phone} untuk ${product} (${country}) - ${formatPrice(priceIDR)}`,
        p_link: '/admin/nokos-orders',
        p_metadata: {
          order_id:   order.id,
          order_type: 'nokos',
          user_id:    user.id,
          user_email: user.email || null,
          phone:      fivesimOrder.phone,
          amount:     priceIDR,
        },
      }).then(({ error: adminNotifError }) => {
        if (adminNotifError) console.error('[nokos-create-order] Admin notification failed:', adminNotifError)
      })
    } catch (notifErr) {
      console.error('[nokos-create-order] Notification setup error:', notifErr)
    }

    return response
  } catch (err) {
    console.error('[nokos-create-order] Unhandled error:', err)
    const errorMessage = err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses order'
    return respond({ error: errorMessage }, 500)
  }
})
