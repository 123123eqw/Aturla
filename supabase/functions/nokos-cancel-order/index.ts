// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

/*
 * Cancels an order and refunds balance
 * 1. Check 5SIM status
 * 2. Cancel on 5SIM if still possible
 * 3. Update local DB status to CANCELED
 * 4. Trigger auto-refund via nokos-process-refund
 */
import { corsHeaders } from '../_shared/cors.ts'
import { fivesimFetch } from '../_shared/fivesim.ts'
import { getAdminClient, getAuthedUser } from '../_shared/supabase-admin.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const respond = (data: any, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  try {
    const user = await getAuthedUser(req.headers.get('Authorization'))
    const { order_id } = await req.json()

    const supabase = getAdminClient()

    const { data: order, error } = await supabase
      .from('nokos_orders')
      .select('*')
      .eq('id', order_id)
      .eq('user_id', user.id)
      .single()

    if (error || !order) return respond({ error: 'Order tidak ditemukan' }, 404)

    // If already canceled/timeout and already refunded
    if (['CANCELED', 'TIMEOUT', 'BANNED'].includes(order.status) && order.refunded_at) {
      return respond({ data: { success: true, alreadyCanceled: true, alreadyRefunded: true, refunded: order.price_idr } })
    }

    // If already canceled/timeout but NOT refunded → trigger refund
    if (['CANCELED', 'TIMEOUT', 'BANNED'].includes(order.status) && !order.refunded_at) {
      console.log(`[nokos-cancel-order] Order ${order_id} already ${order.status}, triggering refund`)
      await triggerRefund(order_id, `User cancel: order sudah ${order.status}`)
      return respond({ data: { success: true, refunded: order.price_idr } })
    }

    // Only allow cancel for PENDING or RECEIVED (if no OTP yet)
    if (!['PENDING', 'RECEIVED'].includes(order.status)) {
      return respond({ error: `Tidak bisa membatalkan order dengan status ${order.status}` }, 400)
    }

    // If RECEIVED and already has OTP, don't allow cancel
    if (order.status === 'RECEIVED' && order.otp) {
      return respond({ error: 'Order sudah menerima OTP, tidak bisa dibatalkan' }, 400)
    }

    // Check 5SIM status first to sync
    let fivesimStatus = order.status
    try {
      const fivesimData = await fivesimFetch(`/user/check/${order.upstream_id}`)
      fivesimStatus = fivesimData.status || order.status

      // If 5SIM shows OTP received, don't cancel
      if (fivesimData.sms && Array.isArray(fivesimData.sms) && fivesimData.sms.length > 0) {
        const otp = fivesimData.sms[0].code
        const smsText = fivesimData.sms[0].text
        await supabase
          .from('nokos_orders')
          .update({ status: 'RECEIVED', otp, sms_text: smsText })
          .eq('id', order_id)

        return respond({ error: 'Order sudah menerima OTP dari 5SIM, tidak bisa dibatalkan' }, 400)
      }
    } catch (err) {
      console.error('[nokos-cancel-order] 5SIM check error:', err)
    }

    // If 5SIM already canceled/timeout, just update local and refund
    if (['CANCELED', 'TIMEOUT', 'BANNED'].includes(fivesimStatus)) {
      await supabase
        .from('nokos_orders')
        .update({ status: fivesimStatus })
        .eq('id', order_id)

      if (!order.refunded_at) {
        await triggerRefund(order_id, `Cancel oleh user: 5SIM status = ${fivesimStatus}`)
      }

      return respond({ data: { success: true, refunded: order.price_idr } })
    }

    // Cancel on 5SIM
    try {
      await fivesimFetch(`/user/cancel/${order.upstream_id}`)
      console.log(`[nokos-cancel-order] 5SIM cancel success for order ${order.upstream_id}`)
    } catch (err) {
      console.error('[nokos-cancel-order] 5SIM cancel error:', err)
    }

    // Update order status to CANCELED
    await supabase
      .from('nokos_orders')
      .update({ status: 'CANCELED' })
      .eq('id', order_id)

    // Trigger refund
    await triggerRefund(order_id, 'Dibatalkan oleh user')

    return respond({ data: { success: true, refunded: order.price_idr } })
  } catch (err) {
    console.error('[nokos-cancel-order] Error:', err)
    return respond({ error: err.message }, 500)
  }
})

async function triggerRefund(orderId: string, reason: string) {
  try {
    const refundResponse = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/nokos-process-refund`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ order_id: orderId, reason }),
    })

    if (!refundResponse.ok) {
      const errorText = await refundResponse.text()
      console.error(`[nokos-cancel-order] Refund failed: ${errorText}`)
    } else {
      const refundResult = await refundResponse.json()
      console.log(`[nokos-cancel-order] Refund processed:`, refundResult)
    }
  } catch (refundError) {
    console.error('[nokos-cancel-order] Refund error:', refundError)
  }
}
