import type { SentryMetric } from '@/entities/sentry/types'
import { clockText, dayText, formatNumber, formatValue } from '@/shared/ui/time-chart'
import type { MetricItem } from './catalog'

export type ValueRow = {
  id: string
  time: string
  value: string
  // What a running total added since the value before it; null: not known.
  change: string | null
  // Measurements in a histogram point.
  count: string | null
  attributes: { key: string; value: string }[]
  traceId: string
}

// Sentry sends an attribute as {type, value}, OpenTelemetry as it is.
const plain = (attribute: unknown): string => {
  const value =
    attribute !== null && typeof attribute === 'object' && 'value' in attribute
      ? (attribute as { value: unknown }).value
      : attribute
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

// Set by the SDK or the server, not by the application.
const isOwn = (key: string) => !/^(sentry|otel)\./.test(key)

const seriesKey = (m: SentryMetric) =>
  JSON.stringify(
    Object.entries(m.attributes ?? {})
      .filter(([key]) => isOwn(key) || key === 'otel.resource')
      .sort(([a], [b]) => (a < b ? -1 : 1))
  )

export const isRunningTotal = (item: MetricItem) =>
  item.type === 'counter' && item.temporality === 'cumulative'

const timeText = (iso: string, today: string) => {
  const t = Date.parse(iso) / 1000
  if (Number.isNaN(t)) return ''
  const day = dayText(t)
  return `${day === today ? '' : `${day}, `}${clockText(t, true)}`
}

// Newest first, as the server lists them.
export const toValueRows = (
  item: MetricItem,
  values: SentryMetric[],
  now = Date.now()
): ValueRow[] => {
  const today = dayText(now / 1000)
  // From the oldest up: each value meets the one before it in its series.
  const before = new Map<string, number>()
  const rows = [...values].reverse().map((m): ValueRow => {
    const key = seriesKey(m)
    const previous = before.get(key)
    before.set(key, m.value)
    const count = m.attributes?.['otel.count']
    // Lower than before: the app restarted and counts from zero again.
    const added = previous == null ? null : m.value < previous ? m.value : m.value - previous
    return {
      id: m.id,
      time: timeText(m.metric_ts, today),
      value: formatValue(m.value, m.unit),
      change: isRunningTotal(item) && added != null ? `+${formatValue(added, m.unit)}` : null,
      count: count == null ? null : formatNumber(Number(plain(count))),
      attributes: Object.entries(m.attributes ?? {})
        .filter(([k]) => isOwn(k))
        .map(([k, v]) => ({ key: k, value: plain(v) })),
      traceId: m.trace_id || m.exemplars?.[0]?.trace_id || ''
    }
  })
  return rows.reverse()
}
