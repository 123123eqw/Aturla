/**
 * usePageVisibility
 *
 * Returns `true` when the browser tab is visible, `false` when hidden.
 * Uses the Page Visibility API (document.visibilityState).
 *
 * Usage:
 *   const isVisible = usePageVisibility();
 *   // use in setInterval / polling guard:
 *   if (!isVisible) return;
 *
 * Why this matters for Supabase IO:
 *   Without visibility checks, polling continues while the tab is in the
 *   background — wasting Supabase read quota and CPU on data nobody sees.
 *   This hook is the single source of truth for visibility state across
 *   all manual polling (setInterval-based).
 *
 *   Note: TanStack Query's `refetchIntervalInBackground: false` already
 *   handles this for queries. This hook is for manual setInterval polling
 *   (e.g., useWallet, TopUpInvoice).
 */
import { useState, useEffect } from 'react';

export function usePageVisibility(): boolean {
  const [isVisible, setIsVisible] = useState<boolean>(
    typeof document !== 'undefined'
      ? document.visibilityState === 'visible'
      : true
  );

  useEffect(() => {
    const handler = () => setIsVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }, []);

  return isVisible;
}
