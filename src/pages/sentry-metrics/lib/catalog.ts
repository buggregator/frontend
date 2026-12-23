import type { SentryMetricName } from '@/entities/sentry/types'

// A metric of one service: one chart of the wall. A name two services send
// is two of them.
export type MetricItem = SentryMetricName & { id: string; service: string }

export type MetricFilters = { q: string; type: string; source: string; service: string }

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

// The id is readable in the URL: «checkout/checkout.duration»; type, unit and
// source follow only when the service sends the name as several metrics.
export const toItems = (names: SentryMetricName[]): MetricItem[] => {
  const items = names.flatMap((metric) =>
    (metric.services.length ? metric.services : ['']).map((service) => ({
      ...metric,
      service,
      id: `${service}/${metric.name}`
    }))
  )
  const uses = new Map<string, number>()
  for (const { id } of items) uses.set(id, (uses.get(id) ?? 0) + 1)
  return items
    .map((item) =>
      uses.get(item.id) === 1
        ? item
        : { ...item, id: `${item.id}~${item.type}~${item.unit}~${item.source}` }
    )
    .sort((a, b) => compare(a.service, b.service) || compare(a.id, b.id))
}

type FilterKey = keyof MetricFilters

const fits = (item: MetricItem, f: MetricFilters, skip?: FilterKey) =>
  (skip === 'q' || !f.q || item.name.toLowerCase().includes(f.q.toLowerCase())) &&
  (skip === 'type' || !f.type || item.type === f.type) &&
  (skip === 'source' || !f.source || item.source === f.source) &&
  (skip === 'service' || !f.service || item.service === f.service)

export const filterItems = (items: MetricItem[], f: MetricFilters) =>
  items.filter((item) => fits(item, f))

export const hasNarrowing = (f: MetricFilters) => !!(f.q || f.type || f.source || f.service)

// How many metrics each value of a filter would show with the other filters on.
export const countBy = (
  items: MetricItem[],
  f: MetricFilters,
  key: 'type' | 'source' | 'service'
) => {
  const counts: Record<string, number> = {}
  for (const item of items) {
    if (fits(item, f, key)) counts[item[key]] = (counts[item[key]] ?? 0) + 1
  }
  return counts
}

export type MetricGroup = { service: string; items: MetricItem[] }

export const groupByService = (items: MetricItem[]): MetricGroup[] => {
  const groups = new Map<string, MetricItem[]>()
  for (const item of items) {
    const group = groups.get(item.service)
    if (group) group.push(item)
    else groups.set(item.service, [item])
  }
  return [...groups].map(([service, list]) => ({ service, items: list }))
}

// A long wall opens with its first services only.
const LONG_WALL = 24
const OPEN_GROUPS = 3

export const isOpenAtFirst = (groups: MetricGroup[], index: number, narrowed: boolean) =>
  narrowed ||
  index < OPEN_GROUPS ||
  groups.reduce((n, g) => n + g.items.length, 0) <= LONG_WALL
