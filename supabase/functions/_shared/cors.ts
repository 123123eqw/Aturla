// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

// CORS headers for all Edge Functions
// Supabase Edge Functions are called via supabase.functions.invoke() which proxies
// through the Supabase URL. We need to allow the production domain AND the Supabase domain.
// Also allow any localhost port for local development.
const ALLOWED_ORIGINS = [
  'https://zuxop.com',
  'https://www.zuxop.com',
];

export function getCorsOrigin(requestOrigin: string | null): string {
  if (!requestOrigin) return ALLOWED_ORIGINS[0]; // Default to production domain for server-to-server
  if (ALLOWED_ORIGINS.includes(requestOrigin)) return requestOrigin;
  // Allow any localhost origin for local development (any port)
  if (
    requestOrigin.startsWith('http://localhost:') ||
    requestOrigin.startsWith('http://127.0.0.1:') ||
    requestOrigin.startsWith('http://192.168.')
  ) {
    return requestOrigin;
  }
  // Allow Supabase project URL as origin (for functions.invoke proxy)
  if (requestOrigin.includes('.supabase.co')) return requestOrigin;
  // Allow Vercel preview deployments
  if (requestOrigin.includes('.vercel.app')) return requestOrigin;
  return ALLOWED_ORIGINS[0];
}

// Dynamic CORS headers — always compute from the request origin.
// Each edge function should call this per-request for OPTIONS and final responses.
export function getCorsHeaders(requestOrigin?: string | null) {
  const origin = getCorsOrigin(requestOrigin || null);
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Max-Age': '86400',
  };
}

// Legacy static export — uses production domain (for backwards compat with functions that don't pass origin)
export const corsHeaders = getCorsHeaders();

// Helper untuk response dengan CORS (dynamic origin)
export function corsResponse(body: unknown, status = 200, requestOrigin?: string | null) {
  const headers = getCorsHeaders(requestOrigin);
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
  });
}

// Helper untuk error response dengan CORS
export function corsError(message: string, status = 400, requestOrigin?: string | null) {
  return corsResponse({ error: message }, status, requestOrigin);
}
