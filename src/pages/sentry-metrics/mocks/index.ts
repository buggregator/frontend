import type { SentryMetricChart, SentryMetricName } from '@/entities/sentry/types'
import type { MetricItem } from '../lib'

export const metricName = (patch: Partial<SentryMetricName> = {}): SentryMetricName => ({
  name: 'checkout.requests',
  type: 'counter',
  unit: '{request}',
  source: 'otel',
  services: ['checkout'],
  points: 10,
  series: 1,
  last_value: 5,
  last_ts: '2026-12-23T12:00:00Z',
  temporality: '',
  has_buckets: false,
  has_traces: false,
  attributes: {},
  ...patch
})

export const metricItem = (patch: Partial<MetricItem> = {}): MetricItem => {
  const name = metricName(patch)
  const service = patch.service ?? name.services[0]
  return { ...name, service, id: `${service}/${name.name}`, ...patch }
}

// Five steps of a minute from a round time.
export const metricChart = (patch: Partial<SentryMetricChart> = {}): SentryMetricChart => ({
  name: 'checkout.requests',
  type: 'counter',
  unit: '{request}',
  source: 'otel',
  from: 1_800_000_000,
  step: 60,
  steps: 5,
  partial: false,
  by: '',
  series_total: 1,
  series: [{ label: '', other: false, increase: [1, 2, 3, 4, 5] }],
  resets: [],
  exemplars: [],
  ...patch
})
