import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { I18nextProvider } from 'react-i18next';
import i18n from "./i18n";
import App from "./App.tsx";
import "./index.css";
import { LocaleProvider } from "./context/LocaleContext";
import { CurrencyProvider } from "./context/CurrencyContext";
import { initWebVitals } from "./utils/webVitals";
import { assertEnvOrLog } from "./lib/env";
import { seedQueryCacheFromStorage } from './lib/bootCache';
// [AUDIT-S6] F2 — runtime env validation. Soft-warn in dev, error-log in prod.
assertEnvOrLog();

declare global {
  interface Window {
    __zuxopBootShow?: (msg: string, isError: boolean) => void;
  }
}

// Re-attach late error handlers (the inline boot loader in index.html
// already registered its own; this is a safety net for any runtime error
// that happens after React takes over). The boot loader's recovery panel
// stays visible in this case so the user can read the error and refresh.
if (typeof window !== 'undefined') {
  window.addEventListener('error', (e) => {
    const fn = window.__zuxopBootShow;
    if (!fn) return;
    const m = (e?.message || 'Unknown error') +
      (e?.filename ? ' (' + e.filename + ':' + e.lineno + ')' : '');
    fn(m, true);
  });
  window.addEventListener('unhandledrejection', (e) => {
    const fn = window.__zuxopBootShow;
    if (!fn) return;
    const r: any = e?.reason;
    const m = r?.message ? r.message : (typeof r === 'string' ? r : JSON.stringify(r));
    fn('Promise rejected: ' + m, true);
  });
}

// Defer ALL non-critical initialization to after first paint.
// This keeps the critical rendering path minimal for fast FCP/LCP.

// PostHog initialization deferred (non-blocking for first paint)
if (typeof window !== 'undefined') {
  const deferredInit = () => {
    import("./lib/posthog").then(({ initPostHog }) => initPostHog());
  };
  if ('requestIdleCallback' in window) {
    requestIdleCallback(deferredInit);
  } else {
    setTimeout(deferredInit, 2000);
  }
}

// Sentry error tracking lazily (non-blocking)
if (import.meta.env.PROD && import.meta.env.VITE_SENTRY_DSN) {
  const initSentryLazy = () => {
    import("./lib/sentry").then(({ initSentry }) => initSentry());
  };
  if ('requestIdleCallback' in window) {
    requestIdleCallback(initSentryLazy);
  } else {
    setTimeout(initSentryLazy, 2000);
  }
}

// Core Web Vitals monitoring in production
if (import.meta.env.PROD) {
  if ('requestIdleCallback' in window) {
    requestIdleCallback(() => initWebVitals());
  } else {
    setTimeout(() => initWebVitals(), 3000);
  }
}

// Service worker registration with relaxed update checking (every 30 min)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
      .then((registration) => {
        // Check for updates every 30 minutes (was 5 min — too aggressive)
        setInterval(() => {
          registration.update().catch(() => { });
        }, 30 * 60 * 1000);

        // Check on visibility change (user returns to tab/app)
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            registration.update().catch(() => { });
          }
        }, { once: false });
      })
      .catch(() => { });

    // Listen for SW upgrade notifications. When the new SW activates and
    // sends SW_UPDATED, the old cached assets may be stale. We surface this
    // to the user via the boot loader (status text + recovery button) so they
    // can choose to refresh — we do NOT auto-reload, which previously caused
    // reload loops and the very blank page we're trying to avoid.
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data?.type === 'SW_UPDATED') {
        if (window.__zuxopBootShow) {
          window.__zuxopBootShow('Versi baru tersedia. Klik "Refresh Halaman" untuk memuat versi terbaru.', false);
        }
      }
      // Reply to version pings (boot loader asks the active SW for its version)
      if (event.data?.type === 'PING_VERSION' && event.ports?.[0]) {
        try {
          event.ports[0].postMessage({ type: 'VERSION', version: 'v11' });
        } catch (_) { /* ignore */ }
      }
    });
  });
}

const rootEl = document.getElementById("root")!;

// Seed React Query cache dari localStorage sebelum React render.
// ProductGridOptimized langsung punya data → tidak ada skeleton flicker
// pada kunjungan berulang (data fresh < 5 menit langsung ditampilkan).
seedQueryCacheFromStorage();

createRoot(rootEl).render(
  <HelmetProvider>
    <I18nextProvider i18n={i18n}>
      <LocaleProvider>
        <CurrencyProvider>
          <App />
        </CurrencyProvider>
      </LocaleProvider>
    </I18nextProvider>
  </HelmetProvider>
);

