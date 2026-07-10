// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

/*
 * Checks order status from 5SIM
 * GET /user/check/{upstream_id}
 * SMS OTP is in response.sms[0].code
 * Status: PENDING | RECEIVED | CANCELED | TIMEOUT | FINISHED | BANNED
 *
 * PERBAIKAN:
 * - Jika 5SIM mengembalikan error 400/404 (order sudah expired/tidak ada),
 *   maka status otomatis diubah ke CANCELED dan refund diproses.
 * - Auto-refund untuk SEMUA order yang gagal (CANCELED, TIMEOUT, BANNED)
 *   termasuk yang sudah terminal tapi belum di-refund.
 * - Cek expires_at lokal — jika sudah lewat, langsung TIMEOUT + refund.
 * - Notifikasi dikirim ke user dan admin via nokos-process-refund.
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

    // Get order from DB
    const { data: order, error } = await supabase
      .from('nokos_orders')
      .select('*')
      .eq('id', order_id)
      .eq('user_id', user.id)
      .single()

    if (error || !order) return respond({ error: 'Order tidak ditemukan' }, 404)

    const refundableStatuses = ['CANCELED', 'TIMEOUT', 'BANNED']

    // Skip if already in terminal state AND already refunded
    if (refundableStatuses.includes(order.status) && order.refunded_at) {
      console.log(`[nokos-check-order] Order ${order_id} already terminal & refunded, skipping`)
      return respond({ data: order })
    }

    // If FINISHED with OTP, no need to poll — order completed successfully
    if (order.status === 'FINISHED' && order.otp) {
      return respond({ data: order })
    }

    // If FINISHED without OTP — kode tidak pernah masuk, refund
    if (order.status === 'FINISHED' && !order.otp && !order.refunded_at) {
      console.log(`[nokos-check-order] Order ${order_id} FINISHED but no OTP, triggering refund`)
      await triggerRefund(order_id, 'Order FINISHED tapi OTP tidak pernah masuk')
      const { data: refreshed } = await supabase
        .from('nokos_orders')
        .select('*')
        .eq('id', order_id)
        .single()
      return respond({ data: refreshed ?? order })
    }

    // If FINISHED without OTP but already refunded
    if (order.status === 'FINISHED' && !order.otp && order.refunded_at) {
      return respond({ data: order })
    }

    // If already in refundable status but NOT yet refunded, trigger refund immediately
    if (refundableStatuses.includes(order.status) && !order.refunded_at) {
      console.log(`[nokos-check-order] Order ${order_id} is ${order.status} but not refunded, triggering refund now`)
      await triggerRefund(order_id, `Auto-refund: Order already ${order.status}`)
      const { data: refreshed } = await supabase
        .from('nokos_orders')
        .select('*')
        .eq('id', order_id)
        .single()
      return respond({ data: refreshed ?? order })
    }

    // HARD TIMEOUT: 20 minutes max regardless of expires_at from 5SIM
    const HARD_TIMEOUT_MS = 20 * 60 * 1000
    const orderAge = Date.now() - new Date(order.created_at).getTime()

    if (['PENDING', 'RECEIVED'].includes(order.status) && !order.otp && orderAge > HARD_TIMEOUT_MS) {
      console.log(`[nokos-check-order] Order ${order_id} exceeded hard timeout (${Math.round(orderAge / 60000)} min), marking TIMEOUT`)
      
      try {
        await fivesimFetch(`/user/cancel/${order.upstream_id}`)
        console.log(`[nokos-check-order] Cancelled on 5SIM: ${order.upstream_id}`)
      } catch (cancelErr) {
        console.log(`[nokos-check-order] 5SIM cancel attempt:`, cancelErr.message)
      }

      const { data: timedOut } = await supabase
        .from('nokos_orders')
        .update({ status: 'TIMEOUT' })
        .eq('id', order_id)
        .select()
        .single()

      await triggerRefund(order_id, `Hard timeout: Order sudah ${Math.round(orderAge / 60000)} menit tanpa OTP`)
      return respond({ data: timedOut ?? { ...order, status: 'TIMEOUT' } })
    }

    // Check if order has expired locally (past expires_at) but status still PENDING
    if (order.status === 'PENDING' && order.expires_at) {
      const expiresAt = new Date(order.expires_at).getTime()
      if (Date.now() > expiresAt) {
        console.log(`[nokos-check-order] Order ${order_id} expired locally, marking TIMEOUT`)
        
        try {
          await fivesimFetch(`/user/cancel/${order.upstream_id}`)
        } catch (_) {}

        const { data: timedOut } = await supabase
          .from('nokos_orders')
          .update({ status: 'TIMEOUT' })
          .eq('id', order_id)
          .select()
          .single()

        await triggerRefund(order_id, 'Order expired (timeout)')
        return respond({ data: timedOut ?? { ...order, status: 'TIMEOUT' } })
      }
    }

    // Check if order RECEIVED but expired without OTP
    if (order.status === 'RECEIVED' && !order.otp && order.expires_at) {
      const expiresAt = new Date(order.expires_at).getTime()
      if (Date.now() > expiresAt) {
        console.log(`[nokos-check-order] Order ${order_id} RECEIVED but expired without OTP, marking TIMEOUT`)
        
        try {
          await fivesimFetch(`/user/cancel/${order.upstream_id}`)
        } catch (_) {}

        const { data: timedOut } = await supabase
          .from('nokos_orders')
          .update({ status: 'TIMEOUT' })
          .eq('id', order_id)
          .select()
          .single()

        await triggerRefund(order_id, 'Order RECEIVED tapi OTP tidak masuk (timeout)')
        return respond({ data: timedOut ?? { ...order, status: 'TIMEOUT' } })
      }
    }

    // Poll 5SIM API
    let fivesimData: any
    let fivesimError: string | null = null

    try {
      fivesimData = await fivesimFetch(`/user/check/${order.upstream_id}`)
    } catch (err: any) {
      fivesimError = err.message || 'Unknown 5SIM error'
      console.error('[nokos-check-order] 5SIM error:', fivesimError)

      const isExpiredOrNotFound =
        fivesimError.includes('400') ||
        fivesimError.includes('404') ||
        fivesimError.toLowerCase().includes('not found') ||
        fivesimError.toLowerCase().includes('order not found') ||
        fivesimError.toLowerCase().includes('bad request')

      if (isExpiredOrNotFound && !refundableStatuses.includes(order.status)) {
        if (order.otp) {
          console.log(`[nokos-check-order] 5SIM says order gone but OTP already received, marking FINISHED`)
          const { data: finished } = await supabase
            .from('nokos_orders')
            .update({ status: 'FINISHED' })
            .eq('id', order_id)
            .select()
            .single()
          return respond({ data: finished ?? { ...order, status: 'FINISHED' } })
        }

        console.log(`[nokos-check-order] 5SIM says order ${order.upstream_id} is gone → marking TIMEOUT`)

        const { data: timedOut } = await supabase
          .from('nokos_orders')
          .update({ status: 'TIMEOUT' })
          .eq('id', order_id)
          .select()
          .single()

        if (!order.refunded_at) {
          await triggerRefund(order_id, 'Order tidak ditemukan di 5SIM (kemungkinan expired)')
        }

        return respond({ data: timedOut ?? { ...order, status: 'TIMEOUT' } })
      }

      return respond({ data: order })
    }

    // Extract OTP: it's in sms[0].code
    const sms = fivesimData.sms
    const otp = (Array.isArray(sms) && sms.length > 0) ? sms[0].code : null
    const smsText = (Array.isArray(sms) && sms.length > 0) ? sms[0].text : null
    const newStatus = fivesimData.status ?? order.status

    // Always update DB with latest 5SIM status
    const { data: updated } = await supabase
      .from('nokos_orders')
      .update({
        status:   newStatus,
        otp:      otp ?? order.otp,
        sms_text: smsText ?? order.sms_text,
      })
      .eq('id', order_id)
      .select()
      .single()

    // Send notification when OTP is first received
    const otpJustReceived = otp && !order.otp
    if (otpJustReceived) {
      console.log(`[nokos-check-order] OTP received for order ${order_id}: ${otp}`)
      
      try {
        await supabase.from('notifications').insert({
          user_id: user.id,
          type: 'order',
          title: '🔑 Kode OTP Masuk!',
          body: `Kode verifikasi untuk ${order.service} (${order.country}): ${otp}`,
          link: '/nokos',
          is_read: false,
          metadata: {
            order_id: order.id,
            order_type: 'nokos',
            service: order.service,
            country: order.country,
            otp: otp,
            phone: order.phone,
          },
        })
      } catch (notifErr) {
        console.error('[nokos-check-order] OTP notification failed:', notifErr)
      }

      try {
        await fivesimFetch(`/user/finish/${order.upstream_id}`)
        console.log(`[nokos-check-order] Order ${order_id} marked FINISHED on 5SIM`)
      } catch (finishErr) {
        console.error('[nokos-check-order] 5SIM finish failed (non-critical):', finishErr)
      }

      await supabase
        .from('nokos_orders')
        .update({ status: 'FINISHED' })
        .eq('id', order_id)
      
      const { data: finished } = await supabase
        .from('nokos_orders')
        .select('*')
        .eq('id', order_id)
        .single()
      
      return respond({ data: finished ?? { ...updated, status: 'FINISHED' } })
    }

    // Auto-refund if status is now refundable and not yet refunded
    const isNowRefundable = refundableStatuses.includes(newStatus)
    const isFinishedWithoutOtp = newStatus === 'FINISHED' && !otp && !order.otp

    if ((isNowRefundable || isFinishedWithoutOtp) && !order.refunded_at) {
      const reason = isFinishedWithoutOtp 
        ? 'Order FINISHED tapi OTP tidak masuk dari 5SIM'
        : `Status dari 5SIM: ${newStatus}`
      console.log(`[nokos-check-order] Order ${order_id} status=${newStatus}, otp=${otp ? 'yes' : 'no'}, triggering refund`)
      await triggerRefund(order_id, reason)
      
      const { data: refreshed } = await supabase
        .from('nokos_orders')
        .select('*')
        .eq('id', order_id)
        .single()
      
      return respond({ data: refreshed ?? updated ?? order })
    }

    return respond({ data: updated ?? order })
  } catch (err) {
    console.error('[nokos-check-order] Error:', err)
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
      console.error(`[nokos-check-order] Refund failed: ${errorText}`)
    } else {
      const refundResult = await refundResponse.json()
      console.log(`[nokos-check-order] Refund processed:`, refundResult)
    }
  } catch (refundError) {
    console.error('[nokos-check-order] Refund error:', refundError)
  }
}
