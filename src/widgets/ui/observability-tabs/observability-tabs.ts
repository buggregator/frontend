import type { LocationQuery, LocationQueryRaw, RouteLocationRaw } from 'vue-router'
import { RouteName } from '@/shared/types'

// Menu variant C (#9246, design #9236 C): one «Observability» screen — the
// Errors, Traces and Logs pages under one header with tabs. The filters the
// three share (search, service, source) go along when the tab changes; the
// period is the header's on every page already.
export type ObservabilityTabId = 'errors' | 'traces' | 'logs'

export type ObservabilityTab = {
  id: ObservabilityTabId
  label: string
  to: RouteLocationRaw
  count: number | null
}

type Counts = { errors: number; traces: number; logs: number }

// The Errors tab is the Sentry exceptions list: this mark tells it is opened
// as a tab of the screen, not from the Sentry menu entry.
export const OBSERVABILITY_MARK = 'obs'

const one = (value: LocationQuery[string] | undefined): string => {
  const v = Array.isArray(value) ? value[0] : value
  return typeof v === 'string' ? v : ''
}
const all = (value: LocationQuery[string] | undefined): string[] =>
  (Array.isArray(value) ? value : value == null ? [] : [value]).filter(
    (v): v is string => typeof v === 'string' && v !== ''
  )

// Sources each list knows. Logs take several, Traces one.
const TRACE_SOURCES = ['sentry', 'otel']
const LOG_SOURCES = ['monolog', 'sentry', 'otel']

// The shared filters of the page shown, as the target tab reads them. A source
// the target does not have is dropped (Monolog has no traces), as are several
// sources on the way to Traces.
export const sharedQuery = (query: LocationQuery, target: ObservabilityTabId): LocationQueryRaw => {
  if (target === 'errors') return { [OBSERVABILITY_MARK]: '1' }
  const out: LocationQueryRaw = {}
  const q = one(query.q)
  const service = one(query.service)
  if (q) out.q = q
  if (service) out.service = service
  const sources = all(query.source).map((s) => s.toLowerCase())
  if (target === 'traces') {
    const known = sources.filter((s) => TRACE_SOURCES.includes(s))
    if (known.length === 1 && sources.length === 1) out.source = known[0]
  } else {
    const known = sources.filter((s) => LOG_SOURCES.includes(s))
    if (known.length) out.source = known
  }
  return out
}

const shown = (n: number | undefined) => (n && n > 0 ? n : null)

export const observabilityTabs = (counts: Counts | null, query: LocationQuery): ObservabilityTab[] => [
  {
    id: 'errors',
    label: 'Errors',
    to: { name: RouteName.SentryExceptions, query: sharedQuery(query, 'errors') },
    count: shown(counts?.errors)
  },
  {
    id: 'traces',
    label: 'Traces',
    to: { name: RouteName.Traces, query: sharedQuery(query, 'traces') },
    count: shown(counts?.traces)
  },
  {
    id: 'logs',
    label: 'Logs',
    to: { name: RouteName.Logs, query: sharedQuery(query, 'logs') },
    count: shown(counts?.logs)
  }
]

// The tab of a page, or null when the page is not part of the screen. The
// exceptions list belongs to it only when opened as its tab.
export const observabilityTabOf = (
  name: unknown,
  query: LocationQuery
): ObservabilityTabId | null => {
  if (name === RouteName.Traces || name === RouteName.SentryTraceDetail) return 'traces'
  if (name === RouteName.Logs) return 'logs'
  if (name === RouteName.SentryExceptions && one(query[OBSERVABILITY_MARK]) === '1') return 'errors'
  return null
}

// The menu entry's number: everything the screen lists.
export const observabilityTotal = (counts: Counts | null): number | null =>
  counts ? counts.errors + counts.traces + counts.logs : null

// Below 640 px the tabs leave the header for a full-width track on the page.
export const OBSERVABILITY_PHONE_QUERY = '(max-width: 639px)'
