// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

/**
 * NOKOSAPI Cancel Order — nokos.co.id provider
 * ─────────────────────────────────────────────
 * POST ?action=cancelActivation body: id={activation_id}
 * NOKOS guarantees 100% refund if OTP not yet received.
 */
import { corsHeaders } from '../_shared/cors.ts'
import { getAdminClient, getAuthedUser } from '../_shared/supabase-admin.ts'

const NOKOS_BASE = 'https://nokos.co.id/api/'
const NOKOS_API_KEY = Deno.env.get('NOKOS_API_KEY') || '1aa95323bc50ebb0cf18ba86c0e1cecba20a4abb13cc387f341a03ec01cefdaf'

async function nokosCancelActivation(activationId: number): Promise<void> {
  const form = new URLSearchParams({ id: String(activationId) })
  await fetch(`${NOKOS_BASE}?action=cancelActivation`, {
    method: 'POST',
    headers: { 'X-API-Key': NOKOS_API_KEY, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  })
}

async function nokosGetStatus(activationId: number): Promise<{ status: string; code?: string }> {
  const res = await fetch(`${NOKOS_BASE}?action=getStatus&id=${activationId}`, {
    headers: { 'X-API-Key': NOKOS_API_KEY, 'Accept': 'application/json' }
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const json = await res.json()
  if (!json.success) throw new Error(json.error || 'unknown')
  return json.data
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

    // Already terminal + refunded
    if (['CANCELED', 'TIMEOUT', 'BANNED'].includes(order.status) && order.refunded_at) {
      return respond({ data: { success: true, alreadyCanceled: true, alreadyRefunded: true, refunded: order.price_idr } })
    }
    // Terminal but not refunded
    if (['CANCELED', 'TIMEOUT', 'BANNED'].includes(order.status) && !order.refunded_at) {
      await triggerRefund(order_id, `User cancel: already ${order.status}`)
      return respond({ data: { success: true, refunded: order.price_idr } })
    }
    if (!['PENDING', 'RECEIVED'].includes(order.status)) {
      return respond({ error: `Tidak bisa batalkan order status ${order.status}` }, 400)
    }
    if (order.status === 'RECEIVED' && order.otp) {
      return respond({ error: 'OTP sudah diterima, tidak bisa dibatalkan' }, 400)
    }

    // Check current NOKOS status first
    try {
      const nokosStatus = await nokosGetStatus(order.activation_id)
      if (nokosStatus.status === 'STATUS_OK' && nokosStatus.code) {
        await supabase.from('nokosapi_orders')
          .update({ status: 'FINISHED', otp: nokosStatus.code })
          .eq('id', order_id)
        return respond({ error: 'OTP sudah masuk dari NOKOS, tidak bisa dibatalkan' }, 400)
      }
      if (nokosStatus.status === 'STATUS_CANCEL') {
        await supabase.from('nokosapi_orders').update({ status: 'CANCELED' }).eq('id', order_id)
        if (!order.refunded_at) await triggerRefund(order_id, 'NOKOS: STATUS_CANCEL')
        return respond({ data: { success: true, refunded: order.price_idr } })
      }
    } catch (err) {
      console.warn('[nokosapi-cancel-order] Status check (non-fatal):', err?.message)
    }

    // Cancel on NOKOS
    try {
      await nokosCancelActivation(order.activation_id)
      console.log(`[nokosapi-cancel-order] Cancelled activation ${order.activation_id}`)
    } catch (err) {
      console.error('[nokosapi-cancel-order] NOKOS cancel error (continuing):', err?.message)
    }

    await supabase.from('nokosapi_orders').update({ status: 'CANCELED' }).eq('id', order_id)
    await triggerRefund(order_id, 'Dibatalkan oleh user')

    return respond({ data: { success: true, refunded: order.price_idr } })

  } catch (err) {
    console.error('[nokosapi-cancel-order] Error:', err)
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
    if (!res.ok) console.error('[nokosapi-cancel-order] Refund failed:', await res.text())
  } catch (err) { console.error('[nokosapi-cancel-order] Refund error:', err) }
}
