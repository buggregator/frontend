import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import { setDuration } from '@/shared/lib/formats/duration-kinds'

// What the Traces page shows, kept in its URL so a view can be shared (#9245):
//   ?source=otel&q=/orders&slower=500&service=mailer&errors=1&sort=duration
// The period is the header's, as on every other list.
export type TracesSource = '' | 'sentry' | 'otel'
// recent: newest first (the default); duration: longest first (#9237).
export type TracesSort = 'recent' | 'duration'
export type TracesFilters = {
  source: TracesSource
  q: string
  // ms; 0 = any duration
  slower: number
  service: string
  // Only traces with a failed span, an exception or an error log.
  errors: boolean
  sort: TracesSort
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
  service: one(query.service),
  errors: one(query.errors) === '1',
  sort: one(query.sort) === 'duration' ? 'duration' : 'recent'
})

// The query for these filters: what is at its default stays out of the URL.
export const toTracesQuery = (f: TracesFilters): LocationQueryRaw => {
  const query: LocationQueryRaw = {}
  if (f.source) query.source = f.source
  if (f.q) query.q = f.q
  if (f.slower) query.slower = String(f.slower)
  if (f.service) query.service = f.service
  if (f.errors) query.errors = '1'
  if (f.sort === 'duration') query.sort = 'duration'
  return query
}

export const sameTracesFilters = (a: TracesFilters, b: TracesFilters) =>
  JSON.stringify(toTracesQuery(a)) === JSON.stringify(toTracesQuery(b))

// «500 ms», «1 s», «2 s»: menu values, round on purpose.
export const slowerLabel = setDuration
