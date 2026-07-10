// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

/**
 * NOKOSAPI Check Order — nokos.co.id provider
 * ─────────────────────────────────────────────
 * Polls GET ?action=getStatus&id={activation_id}
 * Status map:
 *   STATUS_WAIT_CODE  → PENDING
 *   STATUS_OK         → FINISHED (OTP in .code)
 *   STATUS_CANCEL     → CANCELED → refund
 *   STATUS_WAIT_RETRY → RECEIVED (waiting for another SMS)
 */
import { corsHeaders } from '../_shared/cors.ts'
import { getAdminClient, getAuthedUser } from '../_shared/supabase-admin.ts'

const NOKOS_BASE = 'https://nokos.co.id/api/'
const NOKOS_API_KEY = Deno.env.get('NOKOS_API_KEY') || '1aa95323bc50ebb0cf18ba86c0e1cecba20a4abb13cc387f341a03ec01cefdaf'

async function nokosGetStatus(activationId: number): Promise<{ status: string; code?: string; sms?: string }> {
  const url = `${NOKOS_BASE}?action=getStatus&id=${activationId}`
  const res = await fetch(url, { headers: { 'X-API-Key': NOKOS_API_KEY, 'Accept': 'application/json' } })
  if (!res.ok) throw new Error(`NOKOS getStatus HTTP ${res.status}: ${await res.text()}`)
  const json = await res.json()
  if (!json.success) throw new Error(`NOKOS getStatus: ${json.error || 'unknown'}`)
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
    const user = await getAuthedUser(req.headers.get('Authorization'))
    const { order_id } = await req.json()
    const supabase = getAdminClient()

    const { data: order, error } = await supabase
      .from('nokosapi_orders')
      .select('*')
      .eq('id', order_id)
      .eq('user_id', user.id)
      .single()

    if (error || !order) return respond({ error: 'Order tidak ditemukan' }, 404)

    const refundable = ['CANCELED', 'TIMEOUT', 'BANNED']

    // Already terminal + refunded
    if (refundable.includes(order.status) && order.refunded_at) return respond({ data: order })
    // Already done with OTP
    if (order.status === 'FINISHED' && order.otp) return respond({ data: order })

    // Terminal not yet refunded
    if (refundable.includes(order.status) && !order.refunded_at) {
      await triggerRefund(order_id, `Auto-refund: ${order.status}`)
      const { data: r } = await supabase.from('nokosapi_orders').select('*').eq('id', order_id).single()
      return respond({ data: r ?? order })
    }

    // HARD TIMEOUT: 20 minutes
    const HARD_TIMEOUT_MS = 20 * 60 * 1000
    const age = Date.now() - new Date(order.created_at).getTime()
    if (['PENDING', 'RECEIVED'].includes(order.status) && !order.otp && age > HARD_TIMEOUT_MS) {
      try { await nokosCancelActivation(order.activation_id) } catch (_) {}
      await supabase.from('nokosapi_orders').update({ status: 'TIMEOUT' }).eq('id', order_id)
      await triggerRefund(order_id, `Hard timeout: ${Math.round(age / 60000)} min`)
      const { data: r } = await supabase.from('nokosapi_orders').select('*').eq('id', order_id).single()
      return respond({ data: r ?? { ...order, status: 'TIMEOUT' } })
    }

    // Local expiry
    if (order.status === 'PENDING' && order.expires_at && Date.now() > new Date(order.expires_at).getTime()) {
      try { await nokosCancelActivation(order.activation_id) } catch (_) {}
      await supabase.from('nokosapi_orders').update({ status: 'TIMEOUT' }).eq('id', order_id)
      await triggerRefund(order_id, 'Order expired')
      const { data: r } = await supabase.from('nokosapi_orders').select('*').eq('id', order_id).single()
      return respond({ data: r ?? { ...order, status: 'TIMEOUT' } })
    }

    // Poll NOKOS API
    let nokosStatus: { status: string; code?: string; sms?: string }
    try {
      nokosStatus = await nokosGetStatus(order.activation_id)
    } catch (err: any) {
      const msg = err?.message || ''
      const isGone = msg.includes('400') || msg.includes('404') || msg.toLowerCase().includes('not found')
      if (isGone && !order.otp) {
        await supabase.from('nokosapi_orders').update({ status: 'TIMEOUT' }).eq('id', order_id)
        if (!order.refunded_at) await triggerRefund(order_id, 'NOKOS: activation not found')
        const { data: r } = await supabase.from('nokosapi_orders').select('*').eq('id', order_id).single()
        return respond({ data: r ?? { ...order, status: 'TIMEOUT' } })
      }
      return respond({ data: order })
    }

    const { status: nokosCode, code: otp, sms: smsText } = nokosStatus

    // Map NOKOS status → internal status
    let newStatus: string
    if (nokosCode === 'STATUS_OK') newStatus = 'FINISHED'
    else if (nokosCode === 'STATUS_CANCEL') newStatus = 'CANCELED'
    else if (nokosCode === 'STATUS_WAIT_RETRY') newStatus = 'RECEIVED'
    else newStatus = 'PENDING'

    const { data: updated } = await supabase
      .from('nokosapi_orders')
      .update({ status: newStatus, otp: otp ?? order.otp, sms_text: smsText ?? order.sms_text })
      .eq('id', order_id)
      .select()
      .single()

    // OTP just received
    if (otp && !order.otp) {
      console.log(`[nokosapi-check-order] OTP received: ${otp}`)
      // Notify user
      supabase.from('notifications').insert({
        user_id: user.id, type: 'order',
        title: '🔑 Kode OTP NOKOS Masuk!',
        body: `Kode untuk ${order.service} (${order.country}): ${otp}`,
        link: '/nokos', is_read: false,
        metadata: { order_id: order.id, order_type: 'nokosapi', otp, phone: order.phone },
      }).catch(console.error)
      // Finish activation on NOKOS
      try { await nokosFinishActivation(order.activation_id) } catch (_) {}
      await supabase.from('nokosapi_orders').update({ status: 'FINISHED' }).eq('id', order_id)
      const { data: finished } = await supabase.from('nokosapi_orders').select('*').eq('id', order_id).single()
      return respond({ data: finished ?? { ...(updated ?? order), status: 'FINISHED' } })
    }

    // Auto-refund for terminal statuses
    if (refundable.includes(newStatus) && !order.refunded_at) {
      await triggerRefund(order_id, `NOKOS status: ${nokosCode}`)
      const { data: r } = await supabase.from('nokosapi_orders').select('*').eq('id', order_id).single()
      return respond({ data: r ?? updated ?? order })
    }

    return respond({ data: updated ?? order })

  } catch (err) {
    console.error('[nokosapi-check-order] Error:', err)
    return respond({ error: err?.message || 'Server error' }, 500)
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
    if (!res.ok) console.error('[nokosapi-check-order] Refund failed:', await res.text())
  } catch (err) { console.error('[nokosapi-check-order] Refund error:', err) }
}
