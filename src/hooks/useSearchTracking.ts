/**
 * useSearchTracking
 * Tracks search queries and results count for analytics.
 * Used by ProductsPage, GamesPage, and any search-enabled page.
 * Fire-and-forget — non-blocking, silently fails.
 */
import { useEffect, useRef } from 'react';
import { trackSearch } from '@/services/searchAnalytics.service';
import { useAuth } from '@/features/auth/auth.provider';

interface UseSearchTrackingOptions {
  query: string;
  resultsCount: number;
  page?: string;
  enabled?: boolean;
}

export function useSearchTracking({ query, resultsCount, page = 'products', enabled = true }: UseSearchTrackingOptions) {
  const { user } = useAuth();
  const lastTrackedRef = useRef<string>('');

  useEffect(() => {
    if (!enabled) return;
    if (!query || query.trim().length < 2) return;

    // Deduplicate — only track when query changes (not on every re-render)
    const trackKey = `${query.trim()}_${resultsCount}`;
    if (lastTrackedRef.current === trackKey) return;
    lastTrackedRef.current = trackKey;

    // Debounce — wait for results to settle before tracking
    const timer = setTimeout(() => {
      trackSearch({
        query: query.trim(),
        resultsCount,
        page,
        userId: user?.id,
      });
    }, 1500); // 1.5s delay — user probably done typing

    return () => clearTimeout(timer);
  }, [query, resultsCount, page, user?.id, enabled]);
}
