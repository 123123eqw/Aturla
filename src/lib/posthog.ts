import posthog from 'posthog-js';

const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN;
const POSTHOG_HOST = import.meta.env.VITE_POSTHOG_HOST;
const isDev = import.meta.env.DEV;

export function initPostHog() {
  if (!POSTHOG_KEY || !POSTHOG_HOST) {
    if (isDev) console.log('[PostHog] Skipped - no token configured');
    return;
  }

  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_HOST,
    person_profiles: 'identified_only',
    capture_pageview: false, // manual pageview capture via router
    capture_pageleave: true,
    loaded: (ph) => {
      if (isDev) ph.debug();
    },
  });
}

export { posthog };
