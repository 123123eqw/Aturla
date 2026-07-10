// Deno runtime — TypeScript types for Deno are resolved at deploy time
// via Supabase Edge Functions.  IDE-level errors (e.g., "Cannot find name 'Deno'")
// are expected locally and can be safely ignored.

/*
 * CRON: Sync active nokos orders with 5SIM
 * Called by pg_cron every 5 minutes
 * Only syncs orders that are PENDING or RECEIVED (not terminal)
 * Does NOT require user authentication — uses service role
 * Auto-refunds failed orders
 */
import { corsHeaders } from '../_shared/cors.ts'
import { fivesimFetch } from '../_shared/fivesim.ts'
import { getAdminClient } from '../_shared/supabase-admin.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const respond = (data: any, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  try {
    // No auth check needed — Supabase gateway handles JWT verification
    // This function is called by pg_cron or admin manually
    const supabase = getAdminClient()

    // Get ALL active orders across all users (PENDING or RECEIVED, not expired beyond 30 min)
    const { data: activeOrders, error: fetchError } = await supabase
      .from('nokos_orders')
      .select('*')
      .in('status', ['PENDING', 'RECEIVED'])
      .is('refunded_at', null)
      .order('created_at', { ascending: false })
      .limit(50) // Safety limit

    if (fetchError) throw fetchError
    if (!activeOrders || activeOrders.length === 0) {
      return respond({ success: true, message: 'No active orders to sync', synced: 0 })
    }

    console.log(`[nokos-cron-sync-active] Found ${activeOrders.length} active orders to sync`)

    const results = []
    const refundableStatuses = ['CANCELED', 'TIMEOUT', 'BANNED']

    // HARD TIMEOUT: 20 minutes max regardless of 5SIM expires_at
    const HARD_TIMEOUT_MS = 20 * 60 * 1000

    for (const order of activeOrders) {
      try {
        const orderAge = Date.now() - new Date(order.created_at).getTime()

        // HARD TIMEOUT CHECK: If order is older than 20 minutes without OTP, force TIMEOUT + refund
        // This catches cases where 5SIM gives a very long expires_at or cron was delayed
        if (orderAge > HARD_TIMEOUT_MS && !order.otp) {
          console.log(`[nokos-cron-sync-active] Order ${order.id} exceeded hard timeout (${Math.round(orderAge / 60000)} min) → TIMEOUT + refund`)
          
          // Try to cancel on 5SIM first (best effort)
          try {
            await fivesimFetch(`/user/cancel/${order.upstream_id}`)
            console.log(`[nokos-cron-sync-active] Cancelled on 5SIM: ${order.upstream_id}`)
          } catch (cancelErr) {
            // Not critical — order might already be expired on 5SIM
            console.log(`[nokos-cron-sync-active] 5SIM cancel attempt for ${order.upstream_id}:`, cancelErr.message)
          }

          await supabase
            .from('nokos_orders')
            .update({ status: 'TIMEOUT' })
            .eq('id', order.id)

          await triggerRefund(order.id, `Cron: Hard timeout — order sudah ${Math.round(orderAge / 60000)} menit tanpa OTP`)
          results.push({ order_id: order.id, status: 'TIMEOUT', refunded: true, reason: 'hard_timeout' })
          continue
        }

        // Check if expired locally (based on expires_at field)
        if (order.expires_at) {
          const expiresAt = new Date(order.expires_at).getTime()
          if (Date.now() > expiresAt) {
            console.log(`[nokos-cron-sync-active] Order ${order.id} expired locally → TIMEOUT + refund`)
            
            // Try to cancel on 5SIM first
            try {
              await fivesimFetch(`/user/cancel/${order.upstream_id}`)
            } catch (_) {}

            await supabase
              .from('nokos_orders')
              .update({ status: 'TIMEOUT' })
              .eq('id', order.id)

            await triggerRefund(order.id, 'Cron: Order expired (waktu habis)')
            results.push({ order_id: order.id, status: 'TIMEOUT', refunded: true })
            continue
          }
        }

        // Poll 5SIM API
        let fivesimData: any
        try {
          fivesimData = await fivesimFetch(`/user/check/${order.upstream_id}`)
        } catch (err: any) {
          const errMsg = err.message || ''
          console.error(`[nokos-cron-sync-active] 5SIM error for ${order.id}:`, errMsg)

          // If 5SIM returns 400/404, order is gone
          const isGone = errMsg.includes('400') || errMsg.includes('404') ||
            errMsg.toLowerCase().includes('not found') || errMsg.toLowerCase().includes('bad request')

          if (isGone) {
            await supabase.from('nokos_orders').update({ status: 'TIMEOUT' }).eq('id', order.id)
            await triggerRefund(order.id, 'Cron: Order tidak ditemukan di 5SIM')
            results.push({ order_id: order.id, status: 'TIMEOUT', refunded: true })
          } else {
            results.push({ order_id: order.id, error: errMsg, skipped: true })
          }
          continue
        }

        // Extract data from 5SIM response
        const sms = fivesimData.sms
        const otp = (Array.isArray(sms) && sms.length > 0) ? sms[0].code : null
        const smsText = (Array.isArray(sms) && sms.length > 0) ? sms[0].text : null
        const newStatus = fivesimData.status ?? order.status

        // Update DB
        await supabase
          .from('nokos_orders')
          .update({
            status: newStatus,
            otp: otp ?? order.otp,
            sms_text: smsText ?? order.sms_text,
          })
          .eq('id', order.id)

        console.log(`[nokos-cron-sync-active] Order ${order.id}: ${order.status} → ${newStatus}`)

        // Auto-finish on 5SIM if OTP received
        if (otp && !order.otp) {
          try {
            await fivesimFetch(`/user/finish/${order.upstream_id}`)
            await supabase.from('nokos_orders').update({ status: 'FINISHED' }).eq('id', order.id)
            
            // Notify user
            await supabase.from('notifications').insert({
              user_id: order.user_id,
              type: 'order',
              title: '🔑 Kode OTP Masuk!',
              body: `Kode verifikasi untuk ${order.service} (${order.country}): ${otp}`,
              link: '/nokos',
              is_read: false,
              metadata: { order_id: order.id, otp, phone: order.phone },
            })
            
            results.push({ order_id: order.id, status: 'FINISHED', otp_received: true })
          } catch (finishErr) {
            results.push({ order_id: order.id, status: newStatus, otp_received: true, finish_failed: true })
          }
          continue
        }

        // Auto-refund if status is now terminal
        if (refundableStatuses.includes(newStatus)) {
          await triggerRefund(order.id, `Cron: Status dari 5SIM = ${newStatus}`)
          results.push({ order_id: order.id, status: newStatus, refunded: true })
        } else if (newStatus === 'FINISHED' && !otp && !order.otp) {
          await triggerRefund(order.id, 'Cron: FINISHED tapi OTP tidak masuk')
          results.push({ order_id: order.id, status: 'FINISHED', refunded: true })
        } else {
          results.push({ order_id: order.id, status: newStatus, updated: true })
        }

      } catch (err: any) {
        console.error(`[nokos-cron-sync-active] Error syncing ${order.id}:`, err)
        results.push({ order_id: order.id, error: err.message })
      }
    }

    return respond({
      success: true,
      total: activeOrders.length,
      synced: results.filter(r => !r.error).length,
      refunded: results.filter(r => r.refunded).length,
      results,
    })

  } catch (err) {
    console.error('[nokos-cron-sync-active] Error:', err)
    return respond({ error: err.message }, 500)
  }
})

// Helper: trigger refund
async function triggerRefund(orderId: string, reason: string) {
  try {
    const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/nokos-process-refund`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ order_id: orderId, reason }),
    })
    if (!res.ok) {
      console.error(`[nokos-cron-sync-active] Refund failed for ${orderId}:`, await res.text())
    }
  } catch (err) {
    console.error(`[nokos-cron-sync-active] Refund error for ${orderId}:`, err)
  }
}
