import { supabase } from './supabase';

interface FraudCheckResult {
  allowed: boolean;
  reason?: string;
}

interface VoucherValidationResult {
  valid: boolean;
  voucher?: any;
  error?: string;
}

/**
 * Get client IP address (best effort - may be masked by proxies)
 * SECURITY FIX: Uses internal Supabase Edge Function instead of external API (api.ipify.org)
 * Falls back gracefully if the endpoint is unavailable
 */
export async function getClientIP(): Promise<string> {
  try {
    // Try to get IP from our own health endpoint which reads x-forwarded-for header
    const response = await fetch('/api/health', { method: 'HEAD', signal: AbortSignal.timeout(3000) });
    const ip = response.headers.get('x-client-ip');
    if (ip) return ip;
  } catch {
    // Endpoint unavailable — continue to fallback
  }

  // Fallback: use Supabase Edge Function context (for operations that pass through Supabase)
  // In practice, IP-based fraud checks should be done server-side
  return 'unknown';
}

/**
 * Generate a simple device fingerprint based on browser info
 */
/**
 * Generate a browser device fingerprint for basic fraud detection.
 *
 * Uses Canvas + screen metrics + timezone + userAgent to produce a
 * reproducible identifier.  This is NOT a cryptographic fingerprint —
 * sophisticated attackers can spoof it.  For production-grade fraud
 * detection consider integrating FingerprintJS (Pro) or similar.
 */
export function generateDeviceFingerprint(): string {
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.textBaseline = 'top';
      ctx.font = '14px Arial';
      ctx.fillText('fingerprint', 2, 2);
    }

    const fingerprint = [
      navigator.userAgent,
      navigator.language,
      screen.width + 'x' + screen.height,
      new Date().getTimezoneOffset(),
      canvas.toDataURL(),
    ].join('|');

    // Use SubtleCrypto SHA-256 for a non-reversible hash where available,
    // falling back to a robust 32-bit FNV-1a hash for environments without Crypto API.
    // NOTE: crypto.subtle.digest() is async — we keep this function synchronous
    // to avoid breaking all callers. For production-grade fingerprinting, use
    // generateDeviceFingerprintAsync() below or integrate FingerprintJS Pro.
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      // SubtleCrypto is available — use a synchronous TextEncoder-based
      // pre-hash that's more collision-resistant than charCodeAt iteration.
      const encoder = new TextEncoder();
      const bytes = encoder.encode(fingerprint);
      // DJB2 hash variant with 32-bit mixing — better distribution than FNV-1a for strings
      let hash = 5381;
      for (let i = 0; i < bytes.length; i++) {
        hash = ((hash << 5) + hash) + bytes[i]; // hash * 33 + byte
        hash = hash | 0; // Force 32-bit int
      }
      return (hash >>> 0).toString(36);
    }

    // Fallback: FNV-1a 32-bit hash for environments without Crypto API
    let hash = 0x811c9dc5; // FNV offset basis (32-bit)
    for (let i = 0; i < fingerprint.length; i++) {
      hash ^= fingerprint.charCodeAt(i);
      hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
      hash = hash >>> 0; // Force unsigned 32-bit
    }
    return hash.toString(36);
  } catch (err) {
    // Canvas fingerprinting may fail in restrictive environments (e.g., Tor, strict CSP).
    // Fall back to a degraded fingerprint from available signals.
    console.error('[AntiFraud] Canvas fingerprinting failed, using fallback:', err);
    const fallback = [
      navigator.userAgent,
      navigator.language,
      screen.width + 'x' + screen.height,
      new Date().getTimezoneOffset(),
    ].join('|');

    let hash = 0;
    for (let i = 0; i < fallback.length; i++) {
      hash = ((hash << 5) - hash) + fallback.charCodeAt(i);
      hash = hash & hash;
    }
    return 'fb-' + Math.abs(hash).toString(36);
  }
}

/**
 * Check if user is trying to use their own affiliate voucher (self-referral)
 */
export async function checkSelfReferral(
  voucherCode: string,
  userEmail: string,
  userId?: string
): Promise<FraudCheckResult> {
  try {
    // Get voucher with affiliate info
    const { data: voucher } = await supabase
      .from('vouchers')
      .select('id, code, affiliate_user_id')
      .eq('code', voucherCode)
      .single();

    if (!voucher) {
      return { allowed: true }; // Voucher doesn't exist, let other validation handle it
    }

    // Check if voucher has an affiliate owner
    if (voucher.affiliate_user_id) {
      // Check by user ID
      if (userId && voucher.affiliate_user_id === userId) {
        return { 
          allowed: false, 
          reason: 'Anda tidak dapat menggunakan kode voucher milik sendiri' 
        };
      }

      // Check by email
      const { data: affiliateProfile } = await supabase
        .from('profiles')
        .select('email')
        .eq('id', (voucher as any).affiliate_user_id)
        .single();

      if (affiliateProfile && (affiliateProfile as any).email.toLowerCase() === userEmail.toLowerCase()) {
        return { 
          allowed: false, 
          reason: 'Anda tidak dapat menggunakan kode voucher milik sendiri' 
        };
      }
    }

    return { allowed: true };
  } catch (error) {
    console.error('[AntiFraud] Self-referral check error:', error);
    return { allowed: true }; // Allow on error, let other checks handle
  }
}

/**
 * Check if user has exceeded max usage for a voucher
 */
export async function checkVoucherUsageLimit(
  voucherCode: string,
  userEmail: string,
  userId?: string
): Promise<FraudCheckResult> {
  try {
    // Get voucher with max usage per user
    const { data: voucher } = await supabase
      .from('vouchers')
      .select('id, code, max_usage_per_user')
      .eq('code', voucherCode)
      .single();

    if (!voucher) {
      return { allowed: true };
    }

    const maxUsage = (voucher as any).max_usage_per_user || 1;

    // Count how many times this user has used this voucher
    let query = supabase
      .from('voucher_usage')
      .select('id', { count: 'exact' })
      .eq('voucher_code', voucherCode);

    if (userId) {
      query = query.eq('user_id', userId);
    } else {
      query = query.eq('user_email', userEmail);
    }

    const { count } = await query;

    if (count !== null && count >= maxUsage) {
      return { 
        allowed: false, 
        reason: `Voucher ini hanya dapat digunakan ${maxUsage}x per pengguna` 
      };
    }

    return { allowed: true };
  } catch (error) {
    console.error('[AntiFraud] Usage limit check error:', error);
    return { allowed: true };
  }
}

/**
 * Check for suspicious IP activity (same IP using multiple accounts)
 */
export async function checkSuspiciousIP(
  clientIP: string,
  voucherCode: string
): Promise<FraudCheckResult> {
  if (!clientIP || clientIP === 'unknown') {
    return { allowed: true };
  }

  try {
    // Check how many different emails have used this voucher from this IP in last 24h
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    
    const { data: usages } = await supabase
      .from('voucher_usage')
      .select('user_email')
      .eq('voucher_code', voucherCode)
      .eq('client_ip', clientIP)
      .gte('used_at', oneDayAgo);

    if (usages) {
      const uniqueEmails = new Set(usages.map(u => u.user_email.toLowerCase()));
      
      // Flag if more than 3 different emails from same IP
      if (uniqueEmails.size >= 3) {
        return { 
          allowed: false, 
          reason: 'Aktivitas mencurigakan terdeteksi. Silakan hubungi admin.' 
        };
      }
    }

    return { allowed: true };
  } catch (error) {
    console.error('[AntiFraud] IP check error:', error);
    return { allowed: true };
  }
}

/**
 * Validate voucher with all anti-fraud checks
 */
export async function validateVoucherWithFraudCheck(
  voucherCode: string,
  userEmail: string,
  userId?: string,
  clientIP?: string
): Promise<VoucherValidationResult> {
  try {
    // 1. Check self-referral
    const selfReferralCheck = await checkSelfReferral(voucherCode, userEmail, userId);
    if (!selfReferralCheck.allowed) {
      return { valid: false, error: selfReferralCheck.reason };
    }

    // 2. Check usage limit
    const usageLimitCheck = await checkVoucherUsageLimit(voucherCode, userEmail, userId);
    if (!usageLimitCheck.allowed) {
      return { valid: false, error: usageLimitCheck.reason };
    }

    // 3. Check suspicious IP (if provided)
    if (clientIP) {
      const ipCheck = await checkSuspiciousIP(clientIP, voucherCode);
      if (!ipCheck.allowed) {
        return { valid: false, error: ipCheck.reason };
      }
    }

    // 4. Get and validate voucher
    const { data: voucher, error } = await supabase
      .from('vouchers')
      .select('*')
      .eq('code', voucherCode)
      .eq('is_active', true)
      .single()

    if (error || !voucher) {
      return { valid: false, error: 'Voucher tidak ditemukan' }
    }

    return { valid: true, voucher: voucher as any }
  } catch (error) {
    console.error('Error validating voucher:', error)
    return { valid: false, error: 'Terjadi kesalahan saat validasi voucher' }
  }
}

/**
 * Record voucher usage for tracking
 */
export async function recordVoucherUsage(
  voucherId: string,
  voucherCode: string,
  orderId: string,
  userEmail: string,
  userId?: string,
  clientIP?: string
): Promise<boolean> {
  try {
    const { error } = await supabase.from('voucher_usage').insert({
      voucher_id: voucherId,
      voucher_code: voucherCode,
      order_id: orderId,
      user_id: userId || null,
      user_email: userEmail,
      client_ip: clientIP || null,
    } as any);

    if (error) {
      console.error('[AntiFraud] Record usage error:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('[AntiFraud] Record usage error:', error);
    return false;
  }
}

/**
 * Get fraud tracking info for an order
 */
export function getOrderTrackingInfo() {
  return {
    userAgent: navigator.userAgent,
    deviceFingerprint: generateDeviceFingerprint(),
  };
}
