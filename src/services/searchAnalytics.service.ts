/**
 * Search Analytics Service
 * Tracks search queries and funnel events for CRO optimization.
 * All tracking is fire-and-forget (non-blocking).
 */

import { supabase } from '@/lib/supabase';

// Generate a stable session ID (persists for the browser session)
function getSessionId(): string {
  let sessionId = sessionStorage.getItem('zuxop_session_id');
  if (!sessionId) {
    sessionId = 'sess_' + Math.random().toString(36).slice(2) + '_' + Date.now();
    sessionStorage.setItem('zuxop_session_id', sessionId);
  }
  return sessionId;
}

// Get locale from i18n
function getLocale(): string {
  try {
    return localStorage.getItem('i18nextLng') || 'id';
  } catch {
    return 'id';
  }
}

// ── Search Tracking ──────────────────────────────────────────────────────────

/**
 * Track a search query with its result count.
 * Called after search results are returned.
 */
export async function trackSearch(opts: {
  query: string;
  resultsCount: number;
  page?: string;
  userId?: string;
}): Promise<void> {
  const { query, resultsCount, page = 'products', userId } = opts;
  
  // Don't track very short queries (< 2 chars)
  if (!query || query.trim().length < 2) return;

  // Fire and forget — don't await
  supabase
    .from('search_analytics')
    .insert({
      query: query.trim().toLowerCase().slice(0, 100),
      results_count: resultsCount,
      user_id: userId || null,
      session_id: getSessionId(),
      page,
      locale: getLocale(),
    })
    .then() // intentionally non-blocking
    .catch(() => {}); // silently ignore errors
}

/**
 * Update search record when user clicks a result.
 */
export async function trackSearchClick(query: string, clickedSlug: string): Promise<void> {
  if (!query || !clickedSlug) return;
  
  const sessionId = getSessionId();
  
  // Find the most recent search with this query in this session and mark it
  supabase
    .from('search_analytics')
    .update({ clicked_slug: clickedSlug })
    .eq('session_id', sessionId)
    .eq('query', query.trim().toLowerCase())
    .order('created_at', { ascending: false })
    .limit(1)
    .then()
    .catch(() => {});
}

// ── Funnel Event Tracking ────────────────────────────────────────────────────

type FunnelEvent =
  | 'product_view'
  | 'variant_select'
  | 'add_to_cart'
  | 'checkout_start'
  | 'payment_select'
  | 'payment_submit'
  | 'order_created'
  | 'order_paid';

/**
 * Track a funnel event for conversion analysis.
 * Fire-and-forget, does not block UI.
 */
export function trackFunnelEvent(opts: {
  event: FunnelEvent;
  productSlug?: string;
  variantId?: string;
  orderId?: string;
  amount?: number;
  userId?: string;
  metadata?: Record<string, unknown>;
}): void {
  const { event, productSlug, variantId, orderId, amount, userId, metadata } = opts;

  supabase
    .from('funnel_events')
    .insert({
      event_name: event,
      user_id: userId || null,
      session_id: getSessionId(),
      product_slug: productSlug || null,
      variant_id: variantId || null,
      order_id: orderId || null,
      amount: amount || null,
      locale: getLocale(),
      metadata: metadata || {},
    })
    .then()
    .catch(() => {});
}

// ── Admin Analytics Queries ──────────────────────────────────────────────────

export interface ZeroResultSearch {
  query: string;
  search_count: number;
  last_searched: string;
}

export interface PopularSearch {
  query: string;
  search_count: number;
  avg_results: number;
  last_searched: string;
}

export interface FunnelRate {
  event_name: string;
  total_count: number;
  unique_sessions: number;
  conversion_from_view: number;
}

/**
 * Get zero-result searches for admin dashboard.
 * These are product opportunities!
 */
export async function getZeroResultSearches(days = 7, limit = 20): Promise<ZeroResultSearch[]> {
  try {
    const { data, error } = await supabase.rpc('get_zero_result_searches', {
      p_days: days,
      p_limit: limit,
    });
    if (error) throw error;
    return (data || []) as ZeroResultSearch[];
  } catch {
    return [];
  }
}

/**
 * Get popular searches for admin dashboard.
 */
export async function getPopularSearches(days = 7, limit = 20): Promise<PopularSearch[]> {
  try {
    const { data, error } = await supabase.rpc('get_popular_searches', {
      p_days: days,
      p_limit: limit,
    });
    if (error) throw error;
    return (data || []) as PopularSearch[];
  } catch {
    return [];
  }
}

/**
 * Get conversion funnel rates for admin analytics.
 */
export async function getFunnelRates(days = 7): Promise<FunnelRate[]> {
  try {
    const { data, error } = await supabase.rpc('get_funnel_conversion_rates', {
      p_days: days,
    });
    if (error) throw error;
    return (data || []) as FunnelRate[];
  } catch {
    return [];
  }
}
