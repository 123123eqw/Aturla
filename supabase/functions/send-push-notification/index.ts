// ============================================
// Send Push Notification Edge Function
// ============================================
// Fungsi untuk mengirim push notification ke user
// menggunakan Web Push Protocol dengan VAPID

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Web Push encryption utilities
const webPush = {
  // URL-safe base64 encoding
  urlBase64Encode(str: string): string {
    return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  },

  // URL-safe base64 decoding
  urlBase64Decode(str: string): string {
    const padding = '='.repeat((4 - str.length % 4) % 4);
    const base64 = str.replace(/-/g, '+').replace(/_/g, '/') + padding;
    return atob(base64);
  }
};

// VAPID JWT Header
const VAPID_HEADER = {
  typ: 'JWT',
  alg: 'ES256'
};

interface PushMessage {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  url?: string;
  image?: string;
  type?: string;
  requireInteraction?: boolean;
  actions?: Array<{ action: string; title: string; icon?: string }>;
  data?: Record<string, any>;
}

interface PushSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/**
 * Generate VAPID JWT token for authentication
 */
async function generateVapidToken(
  audience: string,
  subject: string,
  privateKey: string,
  publicKey: string
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    aud: audience,
    exp: now + 12 * 60 * 60, // 12 hours
    sub: subject,
    iat: now
  };

  const headerB64 = webPush.urlBase64Encode(JSON.stringify(VAPID_HEADER));
  const payloadB64 = webPush.urlBase64Encode(JSON.stringify(payload));
  const signingInput = `${headerB64}.${payloadB64}`;

  // Import private key and sign
  const keyData = base64ToArrayBuffer(privateKey.replace(/[-_]/g, (m) => m === '-' ? '+' : '/'));
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    keyData,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    cryptoKey,
    new TextEncoder().encode(signingInput)
  );

  const signatureB64 = webPush.urlBase64Encode(
    String.fromCharCode(...new Uint8Array(signature))
  );

  return `${signingInput}.${signatureB64}`;
}

/**
 * Convert base64 string to ArrayBuffer
 */
function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Encrypt push message using AES-GCM and ECDH
 */
async function encryptMessage(
  message: PushMessage,
  subscription: PushSubscription
): Promise<{ ciphertext: ArrayBuffer; salt: Uint8Array; serverPublicKey: CryptoKeyPair }> {
  // Generate salt
  const salt = crypto.getRandomValues(new Uint8Array(16));

  // Generate ephemeral key pair
  const serverKeys = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );

  // Import client public key
  const clientPublicKey = await crypto.subtle.importKey(
    'raw',
    base64ToArrayBuffer(subscription.p256dh.replace(/-/g, '+').replace(/_/g, '/')),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  // Derive shared secret
  const sharedSecret = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: clientPublicKey },
    serverKeys.privateKey,
    256
  );

  // Derive encryption key using HKDF-like derivation
  const authSecret = base64ToArrayBuffer(subscription.auth.replace(/-/g, '+').replace(/_/g, '/'));
  const prk = await crypto.subtle.importKey(
    'raw',
    new Uint8Array([...new Uint8Array(sharedSecret), ...new Uint8Array(authSecret)]),
    'HKDF',
    false,
    ['deriveBits']
  );

  const info = new TextEncoder().encode('Content-Encoding: aes128gcm\x00');
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt,
      info
    },
    prk,
    128
  );

  const contentEncryptionKey = await crypto.subtle.importKey(
    'raw',
    derivedBits,
    { name: 'AES-GCM' },
    false,
    ['encrypt']
  );

  // Prepare plaintext
  const plaintext = new TextEncoder().encode(JSON.stringify(message));
  const padding = new Uint8Array(1); // 0 padding length
  const record = new Uint8Array([...padding, ...plaintext]);

  // Generate nonce
  const nonceInfo = new TextEncoder().encode('Content-Encoding: nonce\x00');
  const nonceBits = await crypto.subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt,
      info: nonceInfo
    },
    prk,
    96
  );

  // Encrypt
  const ciphertext = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: new Uint8Array(nonceBits)
    },
    contentEncryptionKey,
    record
  );

  return { ciphertext, salt, serverPublicKey: serverKeys };
}

/**
 * Send push notification to a subscription
 */
async function sendPush(
  subscription: PushSubscription,
  message: PushMessage,
  vapidPublicKey: string,
  vapidPrivateKey: string,
  vapidSubject: string
): Promise<Response> {
  const endpoint = new URL(subscription.endpoint);
  const audience = `${endpoint.protocol}//${endpoint.host}`;

  // Generate VAPID token
  const vapidToken = await generateVapidToken(
    audience,
    vapidSubject,
    vapidPrivateKey,
    vapidPublicKey
  );

  // Encrypt message
  const { ciphertext, salt, serverPublicKey } = await encryptMessage(message, subscription);

  // Export server public key
  const serverPublicKeyRaw = await crypto.subtle.exportKey('raw', serverPublicKey.publicKey);
  const serverPublicKeyBase64 = webPush.urlBase64Encode(
    String.fromCharCode(...new Uint8Array(serverPublicKeyRaw))
  );

  // Build request body
  const body = new Uint8Array([
    ...salt,
    ...new Uint8Array([0]), // record size byte
    ...new Uint8Array(serverPublicKeyRaw),
    ...new Uint8Array(ciphertext)
  ]);

  // Send request
  return fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Encoding': 'aes128gcm',
      'Authorization': `vapid t=${vapidToken}, k=${vapidPublicKey}`,
      'TTL': '86400' // 24 hours
    },
    body
  });
}

import { getCorsHeaders } from '../_shared/cors.ts'

Deno.serve(async (req) => {
  // SECURITY: Dynamic CORS — restrict to allowed origins, never wildcard
  const corsHeaders = getCorsHeaders(req.headers.get('origin'));

  // Handle preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Get environment variables
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY');
    const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY');
    const vapidSubject = Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@zuxop.com';

    if (!supabaseUrl || !supabaseServiceKey) {
      return new Response(
        JSON.stringify({ error: 'Missing Supabase configuration' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!vapidPublicKey || !vapidPrivateKey) {
      return new Response(
        JSON.stringify({ error: 'Missing VAPID configuration' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse request body
    const { userId, notification, broadcast = false } = await req.json();

    if (!notification || (!userId && !broadcast)) {
      return new Response(
        JSON.stringify({ error: 'Missing userId or notification' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase client
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get subscriptions
    let subscriptions: PushSubscription[] = [];

    if (broadcast) {
      // Get all active subscriptions
      const { data, error } = await supabase
        .from('push_subscriptions')
        .select('endpoint, p256dh, auth');

      if (error) throw error;
      subscriptions = data || [];
    } else {
      // Get user's subscriptions
      const { data, error } = await supabase
        .from('push_subscriptions')
        .select('endpoint, p256dh, auth')
        .eq('user_id', userId);

      if (error) throw error;
      subscriptions = data || [];
    }

    if (subscriptions.length === 0) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          sent: 0, 
          message: 'No active subscriptions found' 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Build push message
    const pushMessage: PushMessage = {
      title: notification.title,
      body: notification.body,
      icon: notification.icon || '/icons/icon-192x192.png',
      badge: notification.badge || '/icons/icon-72x72.png',
      tag: notification.tag || 'zuxop-notification',
      url: notification.url || '/',
      type: notification.type || 'general',
      requireInteraction: notification.requireInteraction || false,
      actions: notification.actions || [],
      data: {
        ...notification.data,
        timestamp: Date.now()
      }
    };

    // Send to all subscriptions
    const results = await Promise.allSettled(
      subscriptions.map(async (sub) => {
        try {
          const response = await sendPush(
            sub,
            pushMessage,
            vapidPublicKey,
            vapidPrivateKey,
            vapidSubject
          );

          // If subscription is invalid/expired, remove it
          if (response.status === 410 || response.status === 404) {
            await supabase
              .from('push_subscriptions')
              .delete()
              .eq('endpoint', sub.endpoint);
            return { endpoint: sub.endpoint, status: 'removed', code: response.status };
          }

          if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Push failed: ${response.status} ${errorText}`);
          }

          return { endpoint: sub.endpoint, status: 'sent', code: response.status };
        } catch (error) {
          return { 
            endpoint: sub.endpoint, 
            status: 'error', 
            error: error instanceof Error ? error.message : 'Unknown error' 
          };
        }
      })
    );

    const sent = results.filter(r => r.status === 'fulfilled' && (r.value as any).status === 'sent').length;
    const failed = results.filter(r => r.status === 'rejected' || (r.status === 'fulfilled' && (r.value as any).status === 'error')).length;
    const removed = results.filter(r => r.status === 'fulfilled' && (r.value as any).status === 'removed').length;

    return new Response(
      JSON.stringify({
        success: true,
        sent,
        failed,
        removed,
        total: subscriptions.length,
        details: results.map(r => r.status === 'fulfilled' ? r.value : { status: 'rejected', reason: r.reason })
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[Push] Error:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
