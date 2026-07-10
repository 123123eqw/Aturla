// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

/*
 * Process refund for failed nokos orders
 * - Refunds wallet balance for orders that are CANCELED, TIMEOUT, or BANNED
 * - Creates wallet transaction and notifications
 * - Updates order status to mark as refunded
 * - Sends notifications to BOTH user AND admin
 */
import { corsHeaders } from '../_shared/cors.ts'
import { getAdminClient } from '../_shared/supabase-admin.ts'

function formatPrice(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount)
}

function getStatusLabel(status: string): string {
  switch (status) {
    case 'CANCELED': return 'dibatalkan oleh provider'
    case 'TIMEOUT': return 'timeout / kadaluarsa'
    case 'BANNED': return 'nomor dibanned oleh provider'
    default: return status.toLowerCase()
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

    // Get order details
    const { data: order, error: orderError } = await supabase
      .from('nokos_orders')
      .select('*')
      .eq('id', order_id)
      .single()

    if (orderError || !order) {
      return respond({ error: 'Order tidak ditemukan' }, 404)
    }

    // Check if order is eligible for refund
    // CANCELED, TIMEOUT, BANNED → always refund
    // FINISHED without OTP → kode tidak masuk, refund
    const refundableStatuses = ['CANCELED', 'TIMEOUT', 'BANNED']
    const isFinishedWithoutOtp = order.status === 'FINISHED' && !order.otp
    
    if (!refundableStatuses.includes(order.status) && !isFinishedWithoutOtp) {
      return respond({ error: `Order tidak memenuhi syarat refund (status: ${order.status})` }, 400)
    }

    // Check if already refunded (idempotent guard)
    if (order.refunded_at) {
      console.log(`[nokos-process-refund] Order ${order_id} already refunded at ${order.refunded_at}`)
      return respond({ success: true, already_refunded: true, data: { order_id, refunded_at: order.refunded_at } })
    }

    console.log(`[nokos-process-refund] Processing refund for order ${order_id}, amount: ${order.price_idr}, status: ${order.status}`)

    const statusLabel = getStatusLabel(order.status)
    const refundedAt = new Date().toISOString()

    // ─── ATOMIC CLAIM (race-condition guard) ───────────────────────────────
    // This function is called concurrently for the same order by:
    //   - frontend polling (nokos-check-order)
    //   - user cancel (nokos-cancel-order)
    //   - pg_cron auto-refund (nokos_auto_timeout_and_refund)
    // Set refunded_at ONLY while it is still NULL. The first caller "wins" the
    // claim (returns 1 row); every other concurrent caller matches 0 rows and
    // exits as a no-op. This is what prevents the wallet being credited twice.
    const { data: claimedOrder, error: claimError } = await supabase
      .from('nokos_orders')
      .update({ refunded_at: refundedAt, refund_reason: reason })
      .eq('id', order_id)
      .is('refunded_at', null)
      .select()
      .single()

    if (claimError || !claimedOrder) {
      // Another process already claimed/refunded this order — safe no-op.
      console.log(`[nokos-process-refund] Order ${order_id} already claimed by another process, skipping credit`)
      return respond({ success: true, already_refunded: true, data: { order_id } })
    }

    // ─── CREDIT WALLET ATOMICALLY ──────────────────────────────────────────
    // Use the row-locking RPC (FOR UPDATE) instead of a read-then-write, so a
    // concurrent wallet operation (e.g. another order's debit) cannot clobber
    // the balance. The RPC also writes the wallet_transactions record with
    // balance_before/after atomically.
    const { data: creditResult, error: creditError } = await supabase.rpc('secure_wallet_credit', {
      p_user_id: order.user_id,
      p_amount: order.price_idr,
      p_description: `Refund otomatis: Nokos ${order.service} (${order.country}) — ${statusLabel}`,
      p_reference_type: 'nokos_order',
      p_reference_id: order.id,
    })

    if (creditError || !creditResult?.success) {
      // Credit failed — release the claim so a later retry (poll/cron) refunds it.
      console.error('[nokos-process-refund] secure_wallet_credit failed, releasing claim:', creditError || creditResult?.error)
      await supabase
        .from('nokos_orders')
        .update({ refunded_at: null, refund_reason: null })
        .eq('id', order_id)
      return respond({ error: 'Gagal memproses refund ke wallet. Akan dicoba lagi otomatis.' }, 500)
    }

    const newBalance = Number(creditResult.balance)

    // Get user email for notification
    const { data: userProfile } = await supabase
      .from('profiles')
      .select('email')
      .eq('id', order.user_id)
      .single()

    const userEmail = userProfile?.email || order.user_id

    // === Notifikasi untuk USER ===
    const { error: userNotifError } = await supabase
      .from('notifications')
      .insert({
        user_id: order.user_id,
        type: 'refund',
        title: '💰 Refund Berhasil Diproses',
        body: `Saldo ${formatPrice(order.price_idr)} telah dikembalikan ke wallet Anda.\n\nDetail: Order Nokos ${order.service} (${order.country}) ${statusLabel}.\nSaldo baru: ${formatPrice(newBalance)}`,
        link: '/dashboard/wallet',
        is_read: false,
        metadata: {
          order_id: order.id,
          order_type: 'nokos',
          service: order.service,
          country: order.country,
          refund_amount: order.price_idr,
          refund_reason: reason,
          new_balance: newBalance,
          status: order.status,
        },
      })

    if (userNotifError) {
      console.error('[nokos-process-refund] Failed to create user notification:', userNotifError)
    }

    // === Notifikasi untuk ADMIN (using RPC to send to all admins) ===
    const { error: adminNotifError } = await supabase.rpc('create_admin_notification', {
      p_type: 'admin_alert',
      p_title: '🔄 Refund Nokos Diproses',
      p_body: `Refund otomatis sebesar ${formatPrice(order.price_idr)} telah diproses.\n\nUser: ${userEmail}\nService: ${order.service} (${order.country})\nStatus: ${order.status} — ${statusLabel}\nAlasan: ${reason}\nSaldo baru user: ${formatPrice(newBalance)}`,
      p_link: '/admin/nokos-orders',
      p_metadata: {
        order_id: order.id,
        order_type: 'nokos',
        user_id: order.user_id,
        user_email: userEmail,
        service: order.service,
        country: order.country,
        refund_amount: order.price_idr,
        refund_reason: reason,
        status: order.status,
        new_balance: newBalance,
      },
    })

    if (adminNotifError) {
      console.error('[nokos-process-refund] Failed to create admin notification:', adminNotifError)
    }

    console.log(`[nokos-process-refund] ✅ Refund complete for order ${order_id}. New balance: ${newBalance}`)

    return respond({
      success: true,
      data: {
        order_id,
        service: order.service,
        country: order.country,
        status: order.status,
        refund_amount: order.price_idr,
        new_balance: newBalance,
        refunded_at: refundedAt,
        reason,
      }
    })

  } catch (err) {
    console.error('[nokos-process-refund] Error:', err)
    return respond({ error: err.message }, 500)
  }
})
