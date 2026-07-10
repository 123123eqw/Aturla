// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

/**
 * NOKOSAPI Process Refund — nokos.co.id provider
 * ────────────────────────────────────────────────
 * Refunds wallet balance for failed nokosapi_orders.
 * Identical logic to nokos-process-refund but for the NOKOS.CO.ID provider.
 * Uses atomic claim (refunded_at IS NULL) to prevent double-refund.
 */
import { corsHeaders } from '../_shared/cors.ts'
import { getAdminClient } from '../_shared/supabase-admin.ts'

function formatPrice(amount: number): string {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount)
}

function getStatusLabel(status: string): string {
  switch (status) {
    case 'CANCELED': return 'dibatalkan'
    case 'TIMEOUT':  return 'timeout / kadaluarsa'
    case 'BANNED':   return 'nomor dibanned'
    default:         return status.toLowerCase()
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const respond = (data: any, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  try {
    const { order_id, reason = 'auto' } = await req.json()
    const supabase = getAdminClient()

    const { data: order, error: orderErr } = await supabase
      .from('nokosapi_orders')
      .select('*')
      .eq('id', order_id)
      .single()

    if (orderErr || !order) return respond({ error: 'Order tidak ditemukan' }, 404)

    const refundable = ['CANCELED', 'TIMEOUT', 'BANNED']
    const isFinishedNoOtp = order.status === 'FINISHED' && !order.otp

    if (!refundable.includes(order.status) && !isFinishedNoOtp) {
      return respond({ error: `Order tidak memenuhi syarat refund (status: ${order.status})` }, 400)
    }
    if (order.refunded_at) {
      return respond({ success: true, already_refunded: true, data: { order_id, refunded_at: order.refunded_at } })
    }

    const refundedAt = new Date().toISOString()

    // Atomic claim — first caller wins
    const { data: claimed, error: claimErr } = await supabase
      .from('nokosapi_orders')
      .update({ refunded_at: refundedAt, refund_reason: reason })
      .eq('id', order_id)
      .is('refunded_at', null)
      .select()
      .single()

    if (claimErr || !claimed) {
      return respond({ success: true, already_refunded: true, data: { order_id } })
    }

    // Credit wallet
    const { data: creditResult, error: creditErr } = await supabase.rpc('secure_wallet_credit', {
      p_user_id: order.user_id,
      p_amount: order.price_idr,
      p_description: `Refund NOKOS.id: ${order.service} (${order.country}) — ${getStatusLabel(order.status)}`,
      p_reference_type: 'nokosapi_order',
      p_reference_id: order.id,
    })

    if (creditErr || !creditResult?.success) {
      // Release claim so retry can pick it up
      await supabase.from('nokosapi_orders')
        .update({ refunded_at: null, refund_reason: null })
        .eq('id', order_id)
      return respond({ error: 'Gagal memproses refund NOKOS. Akan dicoba lagi.' }, 500)
    }

    const newBalance = Number(creditResult.balance)

    // Notify user
    await supabase.from('notifications').insert({
      user_id: order.user_id,
      type: 'refund',
      title: '💰 Refund NOKOS Berhasil',
      body: `Saldo ${formatPrice(order.price_idr)} dikembalikan. Order ${order.service} (${order.country}) ${getStatusLabel(order.status)}.`,
      link: '/dashboard/wallet',
      is_read: false,
      metadata: {
        order_id: order.id, order_type: 'nokosapi',
        refund_amount: order.price_idr, new_balance: newBalance,
        status: order.status, reason,
      },
    }).catch(console.error)

    console.log(`[nokosapi-process-refund] ✅ Refund ${order_id}: ${formatPrice(order.price_idr)} → balance ${formatPrice(newBalance)}`)

    return respond({
      success: true,
      data: {
        order_id, service: order.service, country: order.country,
        status: order.status, refund_amount: order.price_idr,
        new_balance: newBalance, refunded_at: refundedAt, reason,
      }
    })

  } catch (err) {
    console.error('[nokosapi-process-refund] Error:', err)
    return respond({ error: err?.message }, 500)
  }
})
