// src/lib/performance.ts
// Monitor Core Web Vitals dan kirim ke analytics

import { onCLS, onINP, onLCP, onFCP, onTTFB } from 'web-vitals'

type MetricName = 'CLS' | 'INP' | 'LCP' | 'FCP' | 'TTFB'

interface VitalMetric {
  name: MetricName
  value: number
  rating: 'good' | 'needs-improvement' | 'poor'
  delta: number
  id: string
}

const THRESHOLDS: Record<MetricName, [number, number]> = {
  LCP:  [2500, 4000],
  INP:  [200,  500],
  CLS:  [0.1,  0.25],
  FCP:  [1800, 3000],
  TTFB: [800,  1800],
}

function getRating(name: MetricName, value: number): VitalMetric['rating'] {
  const [good, poor] = THRESHOLDS[name]
  if (value <= good) return 'good'
  if (value <= poor) return 'needs-improvement'
  return 'poor'
}

function sendToAnalytics(metric: VitalMetric) {
  if (typeof window !== 'undefined' && (window as any).va) {
    (window as any).va('event', {
      name: `web_vital_${metric.name.toLowerCase()}`,
      value: Math.round(metric.name === 'CLS' ? metric.value * 1000 : metric.value),
      rating: metric.rating,
    })
  }

  if (import.meta.env.DEV) {
    const icon = metric.rating === 'good' ? '✅' : metric.rating === 'needs-improvement' ? '⚠️' : '❌'
    console.log(
      `%c${icon} ${metric.name}: ${metric.value.toFixed(2)} (${metric.rating})`,
      `color: ${metric.rating === 'good' ? 'green' : metric.rating === 'needs-improvement' ? 'orange' : 'red'}`
    )
  }
}

export function initWebVitals() {
  onLCP((m)  => sendToAnalytics({ name: 'LCP',  value: m.value, rating: getRating('LCP', m.value),  delta: m.delta, id: m.id }))
  onINP((m)  => sendToAnalytics({ name: 'INP',  value: m.value, rating: getRating('INP', m.value),  delta: m.delta, id: m.id }))
  onCLS((m)  => sendToAnalytics({ name: 'CLS',  value: m.value, rating: getRating('CLS', m.value),  delta: m.delta, id: m.id }))
  onFCP((m)  => sendToAnalytics({ name: 'FCP',  value: m.value, rating: getRating('FCP', m.value),  delta: m.delta, id: m.id }))
  onTTFB((m) => sendToAnalytics({ name: 'TTFB', value: m.value, rating: getRating('TTFB', m.value), delta: m.delta, id: m.id }))
}
