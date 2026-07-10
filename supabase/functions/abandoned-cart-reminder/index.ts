/**
 * Abandoned Cart Recovery - Supabase Edge Function
 * Sends email and WhatsApp reminders for abandoned carts
 * 
 * Schedule: Run every 30 minutes via cron job
 * Trigger: carts updated > 30 minutes ago, no purchase, no reminder sent
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const WHATSAPP_API_KEY = Deno.env.get('WHATSAPP_API_KEY');
const WHATSAPP_SENDER = Deno.env.get('WHATSAPP_SENDER') || 'Zuxop Store';
const SITE_URL = Deno.env.get('SITE_URL') || 'https://zuxop.com';

interface CartItem {
  product_id: string;
  variant_id: string;
  quantity: number;
  product_name: string;
  price: number;
}

interface AbandonedCart {
  id: string;
  user_id: string;
  email: string;
  whatsapp?: string;
  items: CartItem[];
  total_amount: number;
  created_at: string;
  updated_at: string;
  reminder_sent_at?: string;
  reminder_count: number;
}

import { getCorsHeaders } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  // SECURITY: Dynamic CORS — restrict to allowed origins, never wildcard
  const corsHeaders = getCorsHeaders(req.headers.get('origin'));

  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Create Supabase admin client
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') || '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
    );

    // Find abandoned carts (updated > 30 mins ago, no purchase, reminder not sent in last 24h)
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const { data: abandonedCarts, error: fetchError } = await supabase
      .from('carts')
      .select(`
        id,
        user_id,
        items,
        total_amount,
        created_at,
        updated_at,
        reminder_sent_at,
        reminder_count,
        profiles:user_id(email, whatsapp, name)
      `)
      .eq('status', 'active')
      .lt('updated_at', thirtyMinutesAgo)
      .or(`reminder_sent_at.is.null,reminder_sent_at.lt.${twentyFourHoursAgo}`)
      .lt('reminder_count', 3) // Max 3 reminders
      .limit(50);

    if (fetchError) {
      console.error('Error fetching abandoned carts:', fetchError);
      throw fetchError;
    }

    if (!abandonedCarts || abandonedCarts.length === 0) {
      return new Response(
        JSON.stringify({ message: 'No abandoned carts to process' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    // Process each abandoned cart
    const results = await Promise.allSettled(
      abandonedCarts.map(async (cart: any) => {
        const profile = cart.profiles;
        if (!profile?.email) {
          console.log(`Skipping cart ${cart.id} - no email`);
          return { cartId: cart.id, status: 'skipped', reason: 'no_email' };
        }

        const abandonedCart: AbandonedCart = {
          id: cart.id,
          user_id: cart.user_id,
          email: profile.email,
          whatsapp: profile.whatsapp,
          items: cart.items,
          total_amount: cart.total_amount,
          created_at: cart.created_at,
          updated_at: cart.updated_at,
          reminder_sent_at: cart.reminder_sent_at,
          reminder_count: cart.reminder_count || 0,
        };

        // Send reminders
        const emailResult = await sendEmailReminder(abandonedCart);
        const whatsappResult = profile.whatsapp 
          ? await sendWhatsAppReminder(abandonedCart)
          : null;

        // Update cart reminder status
        const { error: updateError } = await supabase
          .from('carts')
          .update({
            reminder_sent_at: new Date().toISOString(),
            reminder_count: (cart.reminder_count || 0) + 1,
          })
          .eq('id', cart.id);

        if (updateError) {
          console.error(`Failed to update cart ${cart.id}:`, updateError);
        }

        return {
          cartId: cart.id,
          email: emailResult.success,
          whatsapp: whatsappResult?.success || false,
          reminderCount: (cart.reminder_count || 0) + 1,
        };
      })
    );

    const successful = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.filter(r => r.status === 'rejected').length;

    return new Response(
      JSON.stringify({
        message: 'Abandoned cart reminders processed',
        processed: abandonedCarts.length,
        successful,
        failed,
        details: results.map(r => r.status === 'fulfilled' ? r.value : r.reason),
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );

  } catch (error) {
    console.error('Edge function error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});

/**
 * Send email reminder via Resend
 */
async function sendEmailReminder(cart: AbandonedCart): Promise<{ success: boolean; error?: string }> {
  if (!RESEND_API_KEY) {
    console.log('Resend API key not configured, skipping email');
    return { success: false, error: 'RESEND_API_KEY not configured' };
  }

  try {
    const itemsHtml = cart.items.map(item => `
      <tr>
        <td style="padding: 10px; border-bottom: 1px solid #eee;">${item.product_name}</td>
        <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
        <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">Rp ${item.price.toLocaleString('id-ID')}</td>
      </tr>
    `).join('');

    const discount = cart.reminder_count === 0 ? 10 : 5; // 10% on first reminder, 5% on subsequent
    const discountCode = cart.reminder_count === 0 ? 'COMEBACK10' : 'SAVE5NOW';

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Jangan Lupa Checkout - Zuxop Store</title>
      </head>
      <body style="font-family: Arial, sans-serif; background: #f5f5f5; margin: 0; padding: 20px;">
        <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <div style="background: linear-gradient(135deg, #685AFF, #8B5CF6); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 24px;">⏰ Jangan Lewatkan!</h1>
            <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0;">Item di keranjang Anda menunggu</p>
          </div>
          
          <div style="padding: 30px;">
            <p style="font-size: 16px; color: #333;">Hai ${cart.email.split('@')[0]},</p>
            <p style="color: #666; line-height: 1.6;">
              Anda meninggalkan item di keranjang. Stok terbatas - jangan sampai kehabisan!
            </p>
            
            <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
              <thead>
                <tr style="background: #f8f9fa;">
                  <th style="padding: 10px; text-align: left;">Produk</th>
                  <th style="padding: 10px; text-align: center;">Qty</th>
                  <th style="padding: 10px; text-align: right;">Harga</th>
                </tr>
              </thead>
              <tbody>
                ${itemsHtml}
              </tbody>
              <tfoot>
                <tr style="background: #f8f9fa; font-weight: bold;">
                  <td colspan="2" style="padding: 10px; text-align: right;">Total:</td>
                  <td style="padding: 10px; text-align: right;">Rp ${cart.total_amount.toLocaleString('id-ID')}</td>
                </tr>
              </tfoot>
            </table>
            
            <div style="background: #fef3c7; border: 1px solid #f59e0b; border-radius: 8px; padding: 20px; margin: 20px 0; text-align: center;">
              <p style="margin: 0 0 10px; color: #92400e; font-weight: bold;">🎉 Diskon Spesial ${discount}%!</p>
              <p style="margin: 0; color: #92400e; font-size: 14px;">
                Gunakan kode: <code style="background: white; padding: 4px 8px; border-radius: 4px; font-weight: bold;">${discountCode}</code>
              </p>
            </div>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${SITE_URL}/cart?restore=${cart.id}&discount=${discountCode}" 
                 style="display: inline-block; background: #685AFF; color: white; padding: 15px 40px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px;">
                Lanjutkan Checkout →
              </a>
            </div>
            
            <p style="color: #999; font-size: 12px; text-align: center; margin-top: 30px;">
              Email ini dikirim otomatis. Jika Anda sudah checkout, abaikan email ini.
            </p>
          </div>
        </div>
      </body>
      </html>
    `;

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Zuxop Store <noreply@zuxop.com>',
        to: cart.email,
        subject: `⏰ Jangan Lewatkan! ${cart.items.length} Item Menunggu di Keranjang`,
        html,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Resend API error: ${error}`);
    }

    console.log(`Email sent to ${cart.email}`);
    return { success: true };

  } catch (error) {
    console.error('Failed to send email:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Send WhatsApp reminder via Fonnte or similar API
 */
async function sendWhatsAppReminder(cart: AbandonedCart): Promise<{ success: boolean; error?: string }> {
  if (!WHATSAPP_API_KEY || !cart.whatsapp) {
    return { success: false, error: 'WhatsApp not configured' };
  }

  try {
    const discount = cart.reminder_count === 0 ? 10 : 5;
    const discountCode = cart.reminder_count === 0 ? 'COMEBACK10' : 'SAVE5NOW';

    const message = `⏰ *Jangan Lewatkan!*

Hai ${cart.email.split('@')[0]},

Anda punya ${cart.items.length} item di keranjang yang belum dicheckout:
${cart.items.map(item => `• ${item.product_name} (x${item.quantity}) - Rp ${item.price.toLocaleString('id-ID')}`).join('\n')}

💰 *Total: Rp ${cart.total_amount.toLocaleString('id-ID')}*

🎉 *Diskon ${discount}% dengan kode: ${discountCode}*

Lanjutkan checkout: ${SITE_URL}/cart?restore=${cart.id}

_Zuxop Store - Belanja Digital Mudah_`;

    // Fonnte API (replace with your WhatsApp provider)
    const response = await fetch('https://api.fonnte.com/send', {
      method: 'POST',
      headers: {
        'Authorization': WHATSAPP_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        target: cart.whatsapp,
        message,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`WhatsApp API error: ${error}`);
    }

    console.log(`WhatsApp sent to ${cart.whatsapp}`);
    return { success: true };

  } catch (error) {
    console.error('Failed to send WhatsApp:', error);
    return { success: false, error: error.message };
  }
}
