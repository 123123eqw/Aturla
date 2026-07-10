// Enterprise-grade Core Web Vitals Monitoring
// Reports to Vercel Analytics + Custom Analytics endpoint

import { onCLS, onINP, onFCP, onLCP, onTTFB, type Metric } from 'web-vitals';

// Disable in development to avoid 405 errors
const isDev = import.meta.env.DEV;
const isLocalhost = typeof window !== 'undefined' && 
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

// Thresholds based on Google's Core Web Vitals standards
const VITALS_THRESHOLDS = {
  LCP: { good: 2500, poor: 4000 },
  FID: { good: 100, poor: 300 },
  CLS: { good: 0.1, poor: 0.25 },
  FCP: { good: 1800, poor: 3000 },
  TTFB: { good: 800, poor: 1800 },
  INP: { good: 200, poor: 500 },
};

type ThresholdKey = keyof typeof VITALS_THRESHOLDS;

type Rating = 'good' | 'needs-improvement' | 'poor';

function getRating(metricName: ThresholdKey, value: number): Rating {
  const threshold = VITALS_THRESHOLDS[metricName];
  if (!threshold) return 'needs-improvement';
  if (value <= threshold.good) return 'good';
  if (value <= threshold.poor) return 'needs-improvement';
  return 'poor';
}

// Standard attribution interfaces
interface LCPAttribution {
  largestShiftTarget?: string;
  largestShiftTime?: number;
  largestShiftValue?: number;
}

interface INPAttribution {
  eventTarget?: string;
  eventType?: string;
  loadState?: string;
  eventTime?: number;
  eventEntry?: PerformanceEntry;
}

interface Attribution {
  element?: string;
  eventTarget?: string;
  eventType?: string;
  loadState?: string;
  url?: string;
  lcpAttribution?: LCPAttribution;
  inpAttribution?: INPAttribution;
}

interface VitalsPayload {
  metric_name: string;
  metric_value: number;
  metric_rating: Rating;
  metric_delta: number;
  metric_id: string;
  navigation_type?: string;
  page_url: string;
  timestamp: number;
  user_agent: string;
  // Attribution data
  element_selector?: string;
  element_type?: string;
  resource_url?: string;
  // Navigation timing
  ttfb?: number;
  fcp?: number;
  lcp?: number;
  cls?: number;
  inp?: number;
}

class WebVitalsReporter {
  private static instance: WebVitalsReporter;
  private buffer: VitalsPayload[] = [];
  private flushInterval: number | null = null;
  private readonly BUFFER_SIZE = 10;
  private readonly FLUSH_INTERVAL = 30000; // 30 seconds
  private readonly ANALYTICS_ENDPOINT = '/api/analytics/web-vitals';
  private readonly isEnabled = false; // Disabled due to 405 errors - needs proper Vercel Edge config
  private sentMetrics = new Set<string>();

  private constructor() {
    if (typeof window !== 'undefined') {
      this.setupFlushInterval();
      this.setupVisibilityHandler();
    }
  }

  static getInstance(): WebVitalsReporter {
    if (!WebVitalsReporter.instance) {
      WebVitalsReporter.instance = new WebVitalsReporter();
    }
    return WebVitalsReporter.instance;
  }

  private setupFlushInterval(): void {
    this.flushInterval = window.setInterval(() => {
      if (this.buffer.length > 0) {
        this.flush();
      }
    }, this.FLUSH_INTERVAL);
  }

  private setupVisibilityHandler(): void {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && this.buffer.length > 0) {
        this.flush();
      }
    });

    // Flush before page unload
    window.addEventListener('pagehide', () => {
      if (this.buffer.length > 0) {
        this.flush(true);
      }
    });
  }

  private getAttribution(metric: Metric): Partial<VitalsPayload> {
     
    const m = metric as any;
    const attribution = m.attribution as Attribution | undefined;
    if (!attribution) return {};

    return {
      element_selector: attribution.element || attribution.eventTarget || undefined,
      element_type: attribution.eventType || undefined,
      resource_url: attribution.url || undefined,
    };
  }

  report(metric: Metric): void {
    // Skip if disabled
    if (!this.isEnabled) return;
    
    // Prevent duplicate reports for the same metric instance
    const metricKey = `${metric.name}-${metric.id}`;
    if (this.sentMetrics.has(metricKey)) return;
    this.sentMetrics.add(metricKey);

    const metricName = metric.name as ThresholdKey;
    const rating = getRating(metricName, metric.value);

    const payload: VitalsPayload = {
      metric_name: metric.name,
      metric_value: metric.value,
      metric_rating: rating,
      metric_delta: metric.delta,
      metric_id: metric.id,
      navigation_type: metric.navigationType,
      page_url: window.location.href,
      timestamp: Date.now(),
      user_agent: navigator.userAgent,
      ...this.getAttribution(metric),
    };

    // Log to console in development
    if (import.meta.env.DEV) {
      const color = rating === 'good' ? 'color: #10b981' : rating === 'poor' ? 'color: #ef4444' : 'color: #f59e0b';
       
      console.log(`%c[WebVitals] ${metric.name}: ${metric.value.toFixed(2)} (${rating})`, color, payload);
    }

    // Send to analytics
    this.buffer.push(payload);

    if (this.buffer.length >= this.BUFFER_SIZE) {
      this.flush();
    }
  }

  private flush(useBeacon = false): void {
    const batch = [...this.buffer];
    this.buffer = [];

    const body = JSON.stringify({ metrics: batch });

    try {
      if (useBeacon && navigator.sendBeacon) {
        navigator.sendBeacon(this.ANALYTICS_ENDPOINT, body);
      } else {
        fetch(this.ANALYTICS_ENDPOINT, {
          method: 'POST',
          body,
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
        }).catch(() => {
          // Silently fail - analytics should never block user experience
        });
      }
    } catch {
      // Fallback: store in sessionStorage for later retry
      const stored = sessionStorage.getItem('web-vitals-backup');
      const existing = stored ? JSON.parse(stored) : [];
      existing.push(...batch);
      sessionStorage.setItem('web-vitals-backup', JSON.stringify(existing.slice(-50)));
    }
  }

  cleanup(): void {
    if (this.flushInterval !== null) {
      clearInterval(this.flushInterval);
    }
    if (this.buffer.length > 0) {
      this.flush(true);
    }
  }
}

/**
 * Initialize Core Web Vitals monitoring
 * Call this once at app startup
 */
export function initWebVitals(): () => void {
  if (typeof window === 'undefined') return () => {};
  
  // Skip in development to avoid 405 errors from local API
  if (isDev || isLocalhost) {
    console.log('[WebVitals] Disabled in development mode');
    return () => {};
  }

  const reporter = WebVitalsReporter.getInstance();

  // Cumulative Layout Shift
  onCLS((metric) => reporter.report(metric), { reportAllChanges: false });

  // Interaction to Next Paint
  onINP((metric) => reporter.report(metric), { reportAllChanges: false });

  // First Contentful Paint
  onFCP((metric) => reporter.report(metric));

  // Largest Contentful Paint
  onLCP((metric) => reporter.report(metric), { reportAllChanges: false });

  // Time to First Byte
  onTTFB((metric) => reporter.report(metric));

  return () => reporter.cleanup();
}

/**
 * Get current Web Vitals score for display (e.g. in admin dashboard)
 */
export function getVitalsScore(value: number, metric: ThresholdKey): { score: number; rating: Rating } {
  const threshold = VITALS_THRESHOLDS[metric];
  if (!threshold) return { score: 0, rating: 'needs-improvement' };

  const rating = getRating(metric, value);
  let score: number;

  if (rating === 'good') {
    score = 90 + (10 * (1 - value / threshold.good));
  } else if (rating === 'needs-improvement') {
    score = 50 + (40 * (1 - (value - threshold.good) / (threshold.poor - threshold.good)));
  } else {
    score = Math.max(0, 50 * (1 - (value - threshold.poor) / threshold.poor));
  }

  return { score: Math.min(100, Math.round(score)), rating };
}

export { VITALS_THRESHOLDS };
export type { VitalsPayload, Rating };
