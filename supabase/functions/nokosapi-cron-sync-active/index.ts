// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

/**
 * NOKOSAPI Cron: Sync active orders — nokos.co.id provider
 * ──────────────────────────────────────────────────────────
 * Called by pg_cron every 5 minutes.
 * Polls NOKOS API for PENDING/RECEIVED orders and auto-refunds failed ones.
 */
import { corsHeaders } from '../_shared/cors.ts'
import { getAdminClient } from '../_shared/supabase-admin.ts'

const NOKOS_BASE = 'https://nokos.co.id/api/'
const NOKOS_API_KEY = Deno.env.get('NOKOS_API_KEY') || '1aa95323bc50ebb0cf18ba86c0e1cecba20a4abb13cc387f341a03ec01cefdaf'

async function nokosGetStatus(activationId: number): Promise<{ status: string; code?: string; sms?: string }> {
  const res = await fetch(`${NOKOS_BASE}?action=getStatus&id=${activationId}`, {
    headers: { 'X-API-Key': NOKOS_API_KEY, 'Accept': 'application/json' }
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`)
  const json = await res.json()
  if (!json.success) throw new Error(json.error || 'unknown')
  return json.data
}

async function nokosCancelActivation(activationId: number): Promise<void> {
  const form = new URLSearchParams({ id: String(activationId) })
  await fetch(`${NOKOS_BASE}?action=cancelActivation`, {
    method: 'POST',
    headers: { 'X-API-Key': NOKOS_API_KEY, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  })
}

async function nokosFinishActivation(activationId: number): Promise<void> {
  const form = new URLSearchParams({ id: String(activationId), status: '6' })
  await fetch(`${NOKOS_BASE}?action=setStatus`, {
    method: 'POST',
    headers: { 'X-API-Key': NOKOS_API_KEY, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const respond = (data: any, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  try {
    const supabase = getAdminClient()
    const { data: activeOrders, error: fetchErr } = await supabase
      .from('nokosapi_orders')
      .select('*')
      .in('status', ['PENDING', 'RECEIVED'])
      .is('refunded_at', null)
      .order('created_at', { ascending: false })
      .limit(50)

    if (fetchErr) throw fetchErr
    if (!activeOrders || activeOrders.length === 0) {
      return respond({ success: true, message: 'No active NOKOS orders', synced: 0 })
    }

    console.log(`[nokosapi-cron] Found ${activeOrders.length} active NOKOS orders`)

    const HARD_TIMEOUT_MS = 20 * 60 * 1000
    const refundable = ['CANCELED', 'TIMEOUT', 'BANNED']
    const results = []

    for (const order of activeOrders) {
      try {
        const age = Date.now() - new Date(order.created_at).getTime()

        // Hard timeout
        if (age > HARD_TIMEOUT_MS && !order.otp) {
          try { await nokosCancelActivation(order.activation_id) } catch (_) {}
          await supabase.from('nokosapi_orders').update({ status: 'TIMEOUT' }).eq('id', order.id)
          await triggerRefund(order.id, `Cron: Hard timeout ${Math.round(age / 60000)} min`)
          results.push({ order_id: order.id, status: 'TIMEOUT', refunded: true })
          continue
        }

        // Local expiry
        if (order.expires_at && Date.now() > new Date(order.expires_at).getTime()) {
          try { await nokosCancelActivation(order.activation_id) } catch (_) {}
          await supabase.from('nokosapi_orders').update({ status: 'TIMEOUT' }).eq('id', order.id)
          await triggerRefund(order.id, 'Cron: Order expired')
          results.push({ order_id: order.id, status: 'TIMEOUT', refunded: true })
          continue
        }

        // Poll NOKOS
        let nokosStatus: { status: string; code?: string; sms?: string }
        try {
          nokosStatus = await nokosGetStatus(order.activation_id)
        } catch (err: any) {
          const msg = err.message || ''
          const isGone = msg.includes('400') || msg.includes('404') || msg.toLowerCase().includes('not found')
          if (isGone) {
            await supabase.from('nokosapi_orders').update({ status: 'TIMEOUT' }).eq('id', order.id)
            await triggerRefund(order.id, 'Cron: NOKOS activation not found')
            results.push({ order_id: order.id, status: 'TIMEOUT', refunded: true })
          } else {
            results.push({ order_id: order.id, error: msg, skipped: true })
          }
          continue
        }

        const { status: nokosCode, code: otp, sms: smsText } = nokosStatus
        let newStatus: string
        if (nokosCode === 'STATUS_OK') newStatus = 'FINISHED'
        else if (nokosCode === 'STATUS_CANCEL') newStatus = 'CANCELED'
        else if (nokosCode === 'STATUS_WAIT_RETRY') newStatus = 'RECEIVED'
        else newStatus = 'PENDING'

        await supabase.from('nokosapi_orders')
          .update({ status: newStatus, otp: otp ?? order.otp, sms_text: smsText ?? order.sms_text })
          .eq('id', order.id)

        // OTP received
        if (otp && !order.otp) {
          try { await nokosFinishActivation(order.activation_id) } catch (_) {}
          await supabase.from('nokosapi_orders').update({ status: 'FINISHED' }).eq('id', order.id)
          await supabase.from('notifications').insert({
            user_id: order.user_id, type: 'order',
            title: '🔑 Kode OTP NOKOS Masuk!',
            body: `Kode untuk ${order.service} (${order.country}): ${otp}`,
            link: '/nokos', is_read: false,
            metadata: { order_id: order.id, order_type: 'nokosapi', otp, phone: order.phone },
          }).catch(console.error)
          results.push({ order_id: order.id, status: 'FINISHED', otp_received: true })
          continue
        }

        // Auto-refund terminal
        if (refundable.includes(newStatus)) {
          await triggerRefund(order.id, `Cron: NOKOS status ${nokosCode}`)
          results.push({ order_id: order.id, status: newStatus, refunded: true })
        } else {
          results.push({ order_id: order.id, status: newStatus, updated: true })
        }

      } catch (err: any) {
        console.error(`[nokosapi-cron] Error syncing ${order.id}:`, err)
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
    console.error('[nokosapi-cron] Error:', err)
    return respond({ error: err?.message }, 500)
  }
})

async function triggerRefund(orderId: string, reason: string) {
  try {
    const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/nokosapi-process-refund`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ order_id: orderId, reason }),
    })
    if (!res.ok) console.error(`[nokosapi-cron] Refund failed ${orderId}:`, await res.text())
  } catch (err) { console.error(`[nokosapi-cron] Refund error ${orderId}:`, err) }
}
