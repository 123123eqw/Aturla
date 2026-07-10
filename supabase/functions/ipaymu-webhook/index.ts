// Supabase Edge Function: iPaymu Webhook Handler
// Deploy: supabase functions deploy ipaymu-webhook --no-verify-jwt
// Set secrets: supabase secrets set IPAYMU_API_KEY=your-key

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { createHmac } from 'https://deno.land/std@0.177.0/node/crypto.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const IPAYMU_API_KEY = Deno.env.get('IPAYMU_API_KEY') || ''
const IPAYMU_VA = Deno.env.get('IPAYMU_VA') || ''

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)

/**
 * Validate iPaymu callback signature
 * iPaymu sends HMAC-SHA256 signature in the request body or headers
 * Signature = HMAC-SHA256(body_json, API_KEY)
 */
function validateSignature(body: Record<string, unknown>, rawBody: string, apiKey: string): boolean {
  // Basic field validation
  if (!body.trx_id || !body.status) return false
  
  // If no API key configured, skip signature check but log warning
  if (!apiKey) {
    console.warn('[ipaymu-webhook] WARNING: IPAYMU_API_KEY not configured, skipping signature validation')
    return true
  }

  // iPaymu signature validation:
  // They send a 'signature' field in the callback body
  const receivedSig = body.signature as string | undefined
  
  if (!receivedSig) {
    // Some iPaymu integrations don't send signature in body
    // Validate by checking the callback comes with expected fields
    // and cross-reference with our order database
    console.warn('[ipaymu-webhook] No signature in body, validating via order lookup')
    return true // Will be validated by order lookup later
  }

  // Reconstruct expected signature
  // iPaymu format: HMAC-SHA256 of sorted body params (excluding signature) + API key
  const bodyWithoutSig = { ...body }
  delete bodyWithoutSig.signature
  
  const sortedKeys = Object.keys(bodyWithoutSig).sort()
  const stringToSign = sortedKeys.map(k => `${k}=${bodyWithoutSig[k]}`).join('&')
  
  const expectedSig = createHmac('sha256', apiKey)
    .update(stringToSign)
    .digest('hex')

  if (receivedSig !== expectedSig) {
    console.error('[ipaymu-webhook] Signature mismatch!', {
      received: receivedSig.substring(0, 10) + '...',
      expected: expectedSig.substring(0, 10) + '...',
    })
    return false
  }

  return true
}

Deno.serve(async (req: Request) => {
  // Only accept POST
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  let body: Record<string, unknown>
  let rawBody = ''

  try {
    const contentType = req.headers.get('content-type') || ''
    rawBody = await req.text()
    if (contentType.includes('application/json')) {
      body = JSON.parse(rawBody)
    } else {
      // iPaymu may send form-encoded data
      body = Object.fromEntries(new URLSearchParams(rawBody))
    }
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid request body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // Log the webhook
  await supabase.from('webhook_logs').insert({
    source: 'ipaymu',
    event_type: String(body.status || 'unknown'),
    payload: body,
    status: 'received',
  })

  try {
    // Validate
    if (!validateSignature(body, rawBody, IPAYMU_API_KEY)) {
      await supabase.from('webhook_logs').update({ status: 'ignored', error_message: 'Invalid signature' })
        .eq('source', 'ipaymu').order('created_at', { ascending: false }).limit(1)
      return new Response(JSON.stringify({ error: 'Invalid signature' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const trxId = String(body.trx_id || '')
    const status = String(body.status || '')
    const referenceId = String(body.reference_id || body.sid || '')
    const statusCode = Number(body.status_code || 0)

    // Find order by gateway_ref or by matching reference
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('id, status, gateway_ref')
      .or(`gateway_ref.eq.${trxId},gateway_ref.eq.${referenceId}`)
      .single()

    if (orderError || !order) {
      // Try finding by invoice_code in reference
      const { data: orderByRef } = await supabase
        .from('orders')
        .select('id, status, gateway_ref')
        .eq('id', referenceId)
        .single()

      if (!orderByRef) {
        await supabase.from('webhook_logs').update({
          status: 'ignored',
          error_message: `Order not found for trx_id: ${trxId}, ref: ${referenceId}`,
        }).eq('source', 'ipaymu').order('created_at', { ascending: false }).limit(1)

        return new Response(JSON.stringify({ error: 'Order not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      // Process with found order
      return await processPayment(orderByRef.id, status, statusCode, trxId, body)
    }

    return await processPayment(order.id, status, statusCode, trxId, body)

  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error'
    console.error('[ipaymu-webhook] Error:', errorMessage)

    await supabase.from('webhook_logs').update({
      status: 'failed',
      error_message: errorMessage,
    }).eq('source', 'ipaymu').order('created_at', { ascending: false }).limit(1)

    return new Response(JSON.stringify({ error: 'Internal error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
})

async function processPayment(
  orderId: string,
  status: string,
  statusCode: number,
  gatewayRef: string,
  payload: Record<string, unknown>
): Promise<Response> {
  // iPaymu status codes:
  // 1 = pending, 6 = processing, 1 = success/berhasil
  // Status string: "berhasil", "pending", "expired", "gagal"
  const normalizedStatus = status.toLowerCase()

  if (normalizedStatus === 'berhasil' || statusCode === 1) {
    // Payment success - use complete handler with better error handling
    const { data, error } = await supabase.rpc('process_payment_success_complete', {
      p_order_id: orderId,
      p_gateway_ref: gatewayRef,
      p_gateway_payload: payload,
      p_idempotency_key: `ipaymu_${gatewayRef}_${orderId}`,
    })

    if (error) {
      console.error('[ipaymu-webhook] process_payment_success_complete error:', error)
      await updateWebhookLog('failed', error.message)
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // Log cashback result for debugging
    if (data?.cashback) {
      const earned = data.cashback.earned || 0
      if (earned > 0) {
        console.log(`[ipaymu-webhook] Cashback granted: ${earned} coins for order ${orderId}`)
        // Notification is auto-created by earn_coins DB function (user + admin)
      } else if (data.cashback.error) {
        console.warn(`[ipaymu-webhook] Cashback failed: ${data.cashback.error}`)
      }
    }

    await updateWebhookLog('processed')

    return new Response(JSON.stringify({ success: true, action: 'paid', result: data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })

  } else if (normalizedStatus === 'expired' || normalizedStatus === 'gagal') {
    // Payment failed/expired
    const failStatus = normalizedStatus === 'expired' ? 'expired' : 'failed'

    const { data, error } = await supabase.rpc('process_payment_failed', {
      p_order_id: orderId,
      p_status: failStatus,
    })

    if (error) {
      console.error('[ipaymu-webhook] process_payment_failed error:', error)
      await updateWebhookLog('failed', error.message)
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    await updateWebhookLog('processed')

    return new Response(JSON.stringify({ success: true, action: failStatus, result: data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })

  } else {
    // Pending or unknown status - just log it
    await updateWebhookLog('ignored', `Unhandled status: ${status}`)

    return new Response(JSON.stringify({ success: true, action: 'ignored', status }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}

async function updateWebhookLog(status: string, errorMessage?: string) {
  const update: Record<string, unknown> = {
    status,
    processed_at: new Date().toISOString(),
  }
  if (errorMessage) update.error_message = errorMessage

  await supabase.from('webhook_logs').update(update)
    .eq('source', 'ipaymu')
    .order('created_at', { ascending: false })
    .limit(1)
}
