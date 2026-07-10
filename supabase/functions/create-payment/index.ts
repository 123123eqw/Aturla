// Supabase Edge Function: Create iPaymu Payment
// Deploy: supabase functions deploy create-payment
// Required secrets:
//   supabase secrets set IPAYMU_VA=xxx IPAYMU_API_KEY=xxx IPAYMU_BASE_URL=https://my.ipaymu.com

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { createHmac } from 'https://deno.land/std@0.177.0/node/crypto.ts'
import { getCorsHeaders } from '../_shared/cors.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const IPAYMU_VA = Deno.env.get('IPAYMU_VA') ?? ''
const IPAYMU_API_KEY = Deno.env.get('IPAYMU_API_KEY') ?? ''

// SECURITY: Production-only — never fall back to sandbox.
// If IPAYMU_BASE_URL is not set the request will fail loudly instead of silently
// routing real money to the sandbox environment.
const IPAYMU_BASE_URL = Deno.env.get('IPAYMU_BASE_URL')
if (!IPAYMU_BASE_URL) {
  throw new Error('[create-payment] FATAL: IPAYMU_BASE_URL environment variable is not set.')
}

const CALLBACK_URL = Deno.env.get('IPAYMU_CALLBACK_URL') || ''
const RETURN_URL = Deno.env.get('IPAYMU_RETURN_URL') || ''
const CANCEL_URL = Deno.env.get('IPAYMU_CANCEL_URL') || ''

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)

// ── Types ─────────────────────────────────────────────────────────
interface PaymentRequest {
  order_id: string
  invoice_code?: string
  amount?: number
  customer_name?: string
  customer_email?: string
  customer_phone?: string
  product_name?: string
  payment_method?: string
}

// ── Helpers ───────────────────────────────────────────────────────
function generateSignature(method: string, body: string, va: string, apiKey: string): string {
  const bodyHash = createHmac('sha256', apiKey).update(body).digest('hex')
  const stringToSign = `${method}:${va}:${bodyHash}:${apiKey}`
  return createHmac('sha256', apiKey).update(stringToSign).digest('hex')
}

function jsonResponse(data: Record<string, unknown>, status: number, corsHeaders: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req: Request) => {
  // SECURITY: Dynamic CORS — restrict to allowed origins, never wildcard
  const corsHeaders = getCorsHeaders(req.headers.get('origin'))

  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders)
  }

  try {
    // ── Authentication ────────────────────────────────────────────
    // SECURITY: Require valid Supabase JWT.  Guest checkout must obtain
    // an anonymous token via signInAnonymously() or a dedicated guest-token
    // endpoint before calling this function.
    const authHeader = req.headers.get('Authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return jsonResponse({ success: false, error: 'Unauthorized — Bearer token required' }, 401, corsHeaders)
    }

    const token = authHeader.replace('Bearer ', '')
    const { data: authData, error: authError } = await supabase.auth.getUser(token)
    if (authError || !authData?.user) {
      console.warn('[create-payment] Invalid or expired token')
      return jsonResponse({ success: false, error: 'Unauthorized — invalid token' }, 401, corsHeaders)
    }

    const body: PaymentRequest = await req.json()
    const {
      order_id,
      invoice_code,
      amount,
      customer_name,
      customer_email,
      customer_phone,
      product_name,
      payment_method = 'qris',
    } = body

    // Validate required fields
    if (!order_id) {
      return jsonResponse({ success: false, error: 'Missing required field: order_id' }, 400, corsHeaders)
    }

    // Verify order exists and is pending
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('id, status, final_amount')
      .eq('id', order_id)
      .single()

    if (orderError || !order) {
      return jsonResponse({ success: false, error: 'Order not found' }, 404, corsHeaders)
    }

    if (order.status !== 'pending') {
      return jsonResponse({ success: false, error: 'Order is not pending' }, 400, corsHeaders)
    }

    // SECURITY: Always use DB amount, never trust client-submitted amount
    const paymentAmount = order.final_amount
    if (amount && Math.abs(amount - paymentAmount) > 1) {
      console.warn(`[create-payment] Client amount (${amount}) differs from DB amount (${paymentAmount}). Using DB amount.`)
    }

    // Build iPaymu request
    const ipaymuBody = JSON.stringify({
      product: [product_name || `Order #${invoice_code}`],
      qty: [1],
      price: [paymentAmount],
      returnUrl: RETURN_URL || `${req.headers.get('origin')}/invoice/${invoice_code}`,
      cancelUrl: CANCEL_URL || `${req.headers.get('origin')}/cart`,
      notifyUrl: CALLBACK_URL,
      referenceId: order_id,
      buyerName: customer_name,
      buyerEmail: customer_email,
      buyerPhone: customer_phone,
      paymentMethod: payment_method,
    })

    const signature = generateSignature('POST', ipaymuBody, IPAYMU_VA, IPAYMU_API_KEY)
    const timestamp = new Date().toISOString()

    // Call iPaymu API
    const ipaymuResponse = await fetch(`${IPAYMU_BASE_URL}/api/v2/payment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'va': IPAYMU_VA,
        'signature': signature,
        'timestamp': timestamp,
      },
      body: ipaymuBody,
    })

    const ipaymuData = await ipaymuResponse.json()

    if (!ipaymuResponse.ok || ipaymuData.Status !== 200) {
      console.error('[create-payment] iPaymu error:', ipaymuData)
      return jsonResponse({
        success: false,
        error: ipaymuData.Message || 'Payment gateway error',
      }, 502, corsHeaders)
    }

    const paymentUrl: string = ipaymuData.Data?.Url || ipaymuData.Data?.url || ''
    const sessionId: string = ipaymuData.Data?.SessionID || ipaymuData.Data?.TransactionId || ''

    // Update order with payment info
    await supabase
      .from('orders')
      .update({
        payment_url: paymentUrl,
        gateway_ref: sessionId || String(ipaymuData.Data?.TransactionId || ''),
        payment_gateway: 'ipaymu',
        gateway_payload: ipaymuData,
      })
      .eq('id', order_id)

    return jsonResponse({
      success: true,
      payment_url: paymentUrl,
      gateway_ref: sessionId,
    }, 200, corsHeaders)

  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error'
    console.error('[create-payment] Error:', errorMessage)
    return jsonResponse({ success: false, error: errorMessage }, 500, corsHeaders)
  }
})
