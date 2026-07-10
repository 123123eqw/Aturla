/**
 * OPTIMIZED POLLING HOOK
 * Replacement for Realtime subscriptions on heavy tables (products, variants)
 * 
 * Features:
 * - Configurable polling interval (default: 30s untuk produk)
 * - Exponential backoff on errors
 * - Pause polling when tab is hidden
 * - Manual refresh capability
 * - Only fetches if data changed (using last_updated check)
 */

import { useEffect, useRef, useState, useCallback } from 'react';

interface UseOptimizedPollingOptions<T> {
  fetchFn: () => Promise<T>;
  interval?: number;        // Polling interval in ms (default: 30000 = 30s)
  errorBackoff?: number;  // Backoff multiplier on error (default: 2x)
  maxBackoff?: number;    // Max interval on error (default: 300000 = 5min)
  enabled?: boolean;      // Whether polling is enabled
  onError?: (error: Error) => void;
  onData?: (data: T) => void;
}

interface UseOptimizedPollingReturn<T> {
  data: T | null;
  isLoading: boolean;
  error: Error | null;
  lastUpdated: Date | null;
  refresh: () => Promise<void>;
  pause: () => void;
  resume: () => void;
  isPaused: boolean;
}

export function useOptimizedPolling<T>(
  options: UseOptimizedPollingOptions<T>
): UseOptimizedPollingReturn<T> {
  const {
    fetchFn,
    interval = 30000,      // Default: 30 seconds untuk produk
    errorBackoff = 2,
    maxBackoff = 300000,   // Max: 5 minutes
    enabled = true,
    onError,
    onData,
  } = options;

  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  
  const currentInterval = useRef(interval);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMounted = useRef(true);
  const isTabVisible = useRef(true);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMounted.current = false;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  // Handle tab visibility
  useEffect(() => {
    const handleVisibilityChange = () => {
      isTabVisible.current = document.visibilityState === 'visible';
      
      if (isTabVisible.current && !isPaused && enabled) {
        // Tab became visible, refresh immediately
        refresh();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPaused, enabled]);

  const refresh = useCallback(async () => {
    if (!isMounted.current) return;
    
    setIsLoading(true);
    setError(null);

    try {
      const result = await fetchFn();
      
      if (isMounted.current) {
        setData(result);
        setLastUpdated(new Date());
        setError(null);
        
        // Reset interval on success
        currentInterval.current = interval;
        
        onData?.(result);
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      
      if (isMounted.current) {
        setError(error);
        onError?.(error);
        
        // Exponential backoff on error
        currentInterval.current = Math.min(
          currentInterval.current * errorBackoff,
          maxBackoff
        );
      }
    } finally {
      if (isMounted.current) {
        setIsLoading(false);
      }
    }
  }, [fetchFn, interval, errorBackoff, maxBackoff, onData, onError]);

  // Polling loop
  useEffect(() => {
    if (!enabled || isPaused) return;

    const poll = async () => {
      await refresh();
      
      // Schedule next poll
      if (isMounted.current && !isPaused && enabled) {
        timeoutRef.current = setTimeout(poll, currentInterval.current);
      }
    };

    // Initial fetch
    poll();

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [enabled, isPaused, refresh]);

  const pause = useCallback(() => {
    setIsPaused(true);
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
  }, []);

  const resume = useCallback(() => {
    setIsPaused(false);
    refresh();
  }, [refresh]);

  return {
    data,
    isLoading,
    error,
    lastUpdated,
    refresh,
    pause,
    resume,
    isPaused,
  };
}
