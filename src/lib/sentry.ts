/**
 * Sentry Error Tracking Configuration
 * Initialize Sentry for production error monitoring
 */

import * as Sentry from '@sentry/react';

const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN;
const isDev = import.meta.env.DEV;

export function initSentry() {
  // Only initialize in production with valid DSN
  if (isDev || !SENTRY_DSN) {
    console.log('[Sentry] Skipped - DEV mode or no DSN configured');
    return;
  }

  Sentry.init({
    dsn: SENTRY_DSN,
    integrations: [Sentry.browserTracingIntegration()],
    
    // Performance Monitoring
    tracesSampleRate: 0.1, // 10% of transactions for performance monitoring
    
    // Error Tracking
    sampleRate: 1.0, // 100% of errors
    
    // Environment
    environment: import.meta.env.MODE || 'production',
    
    // Release tracking (requires VITE_APP_VERSION env var)
    release: import.meta.env.VITE_APP_VERSION || '1.0.0',
    
    // Before sending, filter out known harmless errors
    beforeSend(event) {
      // Filter out chunk load errors (handled by ErrorBoundary)
      const errorMessage = event.exception?.values?.[0]?.value || '';
      if (
        errorMessage.includes('Loading chunk') ||
        errorMessage.includes('ChunkLoadError') ||
        errorMessage.includes('Failed to fetch dynamically imported module')
      ) {
        return null;
      }
      return event;
    },
    
    // Ignore certain errors entirely
    ignoreErrors: [
      'ResizeObserver loop limit exceeded',
      'Network Error',
      'Failed to fetch',
      'AbortError',
      'Lock "lock:sb-',
      'was released because another request stole it',
    ],
  });

  console.log('[Sentry] Initialized successfully');
}

export function captureException(error: Error, context?: Record<string, any>) {
  if (isDev || !SENTRY_DSN) {
    console.error('[Sentry DEV] Error captured:', error, context);
    return;
  }
  
  Sentry.captureException(error, {
    extra: context,
  });
}

export function captureMessage(message: string, level: 'info' | 'warning' | 'error' = 'info') {
  if (isDev || !SENTRY_DSN) {
    console.log(`[Sentry DEV] ${level}:`, message);
    return;
  }
  
  Sentry.captureMessage(message, level);
}

export function setUserContext(user: { id: string; email?: string; username?: string } | null) {
  if (isDev || !SENTRY_DSN) return;
  
  if (user) {
    Sentry.setUser({
      id: user.id,
      email: user.email,
      username: user.username,
    });
  } else {
    Sentry.setUser(null);
  }
}

export { Sentry };
