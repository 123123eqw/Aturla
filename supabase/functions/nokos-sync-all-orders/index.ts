// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

/*
 * Sync all nokos orders from 5SIM API
 * Fetches real-time status for all user orders
 * Updates database with latest 5SIM status
 * Triggers auto-refund for failed orders
 *
 * AUTO-REFUND LOGIC:
 * - Order CANCELED/TIMEOUT/BANNED yang belum di-refund → langsung refund
 * - Order PENDING yang sudah lewat expires_at → mark TIMEOUT + refund
 * - 5SIM return 400/404 (order expired) → mark TIMEOUT + refund
 * - Status berubah dari active ke failed → refund
 * - Semua refund via nokos-process-refund (idempotent)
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
    const supabase = getAdminClient()

    // Get all user's nokos orders
    const { data: orders, error: fetchError } = await supabase
      .from('nokos_orders')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (fetchError) throw fetchError
    if (!orders || orders.length === 0) {
      return respond({ data: [] })
    }

    console.log(`[nokos-sync-all-orders] Syncing ${orders.length} orders for user ${user.id}`)

    const results = []
    const refundableStatuses = ['CANCELED', 'TIMEOUT', 'BANNED']

    for (const order of orders) {
      try {
        // 1. Skip FINISHED orders with OTP (fully completed, no action needed)
        if (order.status === 'FINISHED' && order.otp) {
          results.push({ order_id: order.id, success: true, status: order.status, skipped: true })
          continue
        }

        // 1b. FINISHED without OTP — kode tidak pernah masuk, refund
        if (order.status === 'FINISHED' && !order.otp && !order.refunded_at) {
          console.log(`[nokos-sync-all-orders] Order ${order.id} FINISHED but no OTP received → refund`)
          const refundResult = await triggerRefund(order.id, 'Auto-sync: FINISHED tapi OTP tidak pernah masuk')
          results.push({ order_id: order.id, success: true, status: 'FINISHED', refunded: true, refund_result: refundResult })
          continue
        }

        // 2. Skip already refunded terminal orders
        if (refundableStatuses.includes(order.status) && order.refunded_at) {
          results.push({ order_id: order.id, success: true, status: order.status, skipped: true, already_refunded: true })
          continue
        }

        // 3. CATCH-UP: Order already in refundable status but NOT refunded → refund now
        if (refundableStatuses.includes(order.status) && !order.refunded_at) {
          console.log(`[nokos-sync-all-orders] Order ${order.id} is ${order.status} but not refunded → triggering refund`)
          const refundResult = await triggerRefund(order.id, `Auto-sync: Order ${order.status} belum di-refund`)
          results.push({ order_id: order.id, success: true, status: order.status, refunded: true, refund_result: refundResult })
          continue
        }

        // 4. Check if PENDING order has expired locally (past expires_at)
        if (order.status === 'PENDING' && order.expires_at) {
          const expiresAt = new Date(order.expires_at).getTime()
          if (Date.now() > expiresAt) {
            console.log(`[nokos-sync-all-orders] Order ${order.id} expired locally → TIMEOUT + refund`)
            await supabase
              .from('nokos_orders')
              .update({ status: 'TIMEOUT' })
              .eq('id', order.id)

            const refundResult = await triggerRefund(order.id, 'Auto-sync: Order expired (waktu habis)')
            results.push({ order_id: order.id, success: true, status: 'TIMEOUT', refunded: true, refund_result: refundResult })
            continue
          }
        }

        // 4b. Check if RECEIVED order expired without OTP (kode tidak masuk)
        if (order.status === 'RECEIVED' && !order.otp && order.expires_at) {
          const expiresAt = new Date(order.expires_at).getTime()
          if (Date.now() > expiresAt) {
            console.log(`[nokos-sync-all-orders] Order ${order.id} RECEIVED but expired without OTP → TIMEOUT + refund`)
            await supabase
              .from('nokos_orders')
              .update({ status: 'TIMEOUT' })
              .eq('id', order.id)

            const refundResult = await triggerRefund(order.id, 'Auto-sync: RECEIVED tapi OTP tidak masuk (timeout)')
            results.push({ order_id: order.id, success: true, status: 'TIMEOUT', refunded: true, refund_result: refundResult })
            continue
          }
        }

        // 5. Poll 5SIM API for latest status
        let fivesimData: any
        let fivesimError: string | null = null

        try {
          fivesimData = await fivesimFetch(`/user/check/${order.upstream_id}`)
        } catch (err: any) {
          fivesimError = err.message || 'Unknown 5SIM error'
          console.error(`[nokos-sync-all-orders] 5SIM error for order ${order.id}:`, fivesimError)

          // If 5SIM returns 400/404, order is gone → mark TIMEOUT + refund
          const isExpiredOrNotFound =
            fivesimError.includes('400') ||
            fivesimError.includes('404') ||
            fivesimError.toLowerCase().includes('not found') ||
            fivesimError.toLowerCase().includes('order not found') ||
            fivesimError.toLowerCase().includes('bad request')

          if (isExpiredOrNotFound) {
            console.log(`[nokos-sync-all-orders] Order ${order.id} expired on 5SIM → TIMEOUT + refund`)
            await supabase
              .from('nokos_orders')
              .update({ status: 'TIMEOUT' })
              .eq('id', order.id)

            const refundResult = await triggerRefund(order.id, 'Auto-sync: Order tidak ditemukan di 5SIM')
            results.push({ order_id: order.id, success: true, status: 'TIMEOUT', refunded: true, refund_result: refundResult })
            continue
          }

          // Generic network error - skip, don't fail the batch
          results.push({ order_id: order.id, success: false, error: fivesimError, skipped: true })
          continue
        }

        // 6. Extract OTP and SMS data from 5SIM response
        const sms = fivesimData.sms
        const otp = (Array.isArray(sms) && sms.length > 0) ? sms[0].code : null
        const smsText = (Array.isArray(sms) && sms.length > 0) ? sms[0].text : null
        const newStatus = fivesimData.status ?? order.status

        // 7. Update order in database
        const { error: updateError } = await supabase
          .from('nokos_orders')
          .update({
            status: newStatus,
            otp: otp ?? order.otp,
            sms_text: smsText ?? order.sms_text,
          })
          .eq('id', order.id)

        if (updateError) {
          console.error(`[nokos-sync-all-orders] Failed to update order ${order.id}:`, updateError)
          results.push({ order_id: order.id, success: false, error: updateError.message })
          continue
        }

        console.log(`[nokos-sync-all-orders] Order ${order.id}: ${order.status} → ${newStatus}`)

        // 8. Auto-refund if status is now refundable
        if (refundableStatuses.includes(newStatus) && !order.refunded_at) {
          console.log(`[nokos-sync-all-orders] Order ${order.id} → ${newStatus}, triggering refund`)
          const refundResult = await triggerRefund(order.id, `Auto-sync: Status dari 5SIM = ${newStatus}`)
          results.push({ order_id: order.id, success: true, status: newStatus, refunded: true, refund_result: refundResult })
        } else {
          results.push({ order_id: order.id, success: true, status: newStatus, updated: true })
        }

      } catch (err: any) {
        console.error(`[nokos-sync-all-orders] Failed to sync order ${order.id}:`, err)
        results.push({ order_id: order.id, success: false, error: err.message })
      }
    }

    return respond({
      success: true,
      data: results,
      total_orders: orders.length,
      synced_orders: results.filter(r => r.success).length,
      failed_orders: results.filter(r => !r.success).length,
    })

  } catch (err) {
    console.error('[nokos-sync-all-orders] Error:', err)
    return respond({ error: err.message }, 500)
  }
})

// Helper: trigger nokos-process-refund function (idempotent)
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
      console.error(`[nokos-sync-all-orders] Refund failed for ${orderId}: ${errorText}`)
      return { success: false, error: errorText }
    }

    const result = await refundResponse.json()
    console.log(`[nokos-sync-all-orders] Refund OK for ${orderId}:`, result)
    return { success: true, ...result.data }
  } catch (err: any) {
    console.error('[nokos-sync-all-orders] Refund error:', err)
    return { success: false, error: err.message }
  }
}
