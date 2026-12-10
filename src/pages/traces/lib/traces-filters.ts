import type { LocationQuery, LocationQueryRaw } from 'vue-router'

// What the Traces page shows, kept in its URL so a view can be shared (#9245):
//   ?source=otel&q=/orders&slower=500&service=mailer
// The period is the header's, as on every other list.
export type TracesSource = '' | 'sentry' | 'otel'
export type TracesFilters = {
  source: TracesSource
  q: string
  // ms; 0 = any duration
  slower: number
  service: string
}

// The «Slower than» menu.
export const SLOWER_OPTIONS = [100, 500, 1000, 2000] as const

const one = (value: LocationQuery[string] | undefined): string => {
  const v = Array.isArray(value) ? value[0] : value
  return typeof v === 'string' ? v : ''
}

const asSource = (v: string): TracesSource => (v === 'sentry' || v === 'otel' ? v : '')
const asMs = (v: string): number => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0
}

export const parseTracesQuery = (query: LocationQuery): TracesFilters => ({
  source: asSource(one(query.source)),
  q: one(query.q).trim(),
  slower: asMs(one(query.slower)),
  service: one(query.service)
})

// The query for these filters: what is at its default stays out of the URL.
export const toTracesQuery = (f: TracesFilters): LocationQueryRaw => {
  const query: LocationQueryRaw = {}
  if (f.source) query.source = f.source
  if (f.q) query.q = f.q
  if (f.slower) query.slower = String(f.slower)
  if (f.service) query.service = f.service
  return query
}

export const sameTracesFilters = (a: TracesFilters, b: TracesFilters) =>
  JSON.stringify(toTracesQuery(a)) === JSON.stringify(toTracesQuery(b))

// «500 ms», «1 s», «2 s»: menu values, round on purpose.
export const slowerLabel = (ms: number) => (ms < 1000 ? `${ms} ms` : `${ms / 1000} s`)
