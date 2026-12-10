import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import { LOG_LEVELS, LOG_SOURCES, toLogLevel, type LogLevel, type LogSource } from './log-line'

// What the Logs page shows: its URL query, so a view can be shared.
//   ?q=order failed&source=sentry&level=error&level=warn&channel=payments&window=3h&trace=…
// An empty list means «all»; the window is the last hour unless the URL says.
// Old links keep working: Monolog's level names map to the shared ones
// (warning → warn, notice → info, critical/alert/emergency → fatal).
export type LogsFilters = {
  q: string
  sources: LogSource[]
  levels: LogLevel[]
  // One channel (Monolog) or one service (Sentry, OTel): the server takes one each.
  channel: string
  service: string
  window: string
  trace: string
}

export const DEFAULT_WINDOW = '1h'

const list = (value: LocationQuery[string] | undefined): string[] => {
  const values = Array.isArray(value) ? value : value == null ? [] : [value]
  return [...new Set(values.filter((v): v is string => typeof v === 'string' && v !== ''))]
}
const one = (value: LocationQuery[string] | undefined): string => list(value)[0] ?? ''

// The known values in the vocabulary's order; all of them is no pick.
const picked = <T extends string>(all: readonly T[], values: (T | null)[]): T[] => {
  const on = all.filter((v) => values.includes(v))
  return on.length === all.length ? [] : on
}

export const parseLogsQuery = (query: LocationQuery): LogsFilters => ({
  q: one(query.q).trim(),
  sources: picked(
    LOG_SOURCES,
    list(query.source).map((s) => s.toLowerCase() as LogSource)
  ),
  levels: picked(LOG_LEVELS, list(query.level).map(toLogLevel)),
  channel: one(query.channel),
  service: one(query.service),
  window: one(query.window) || DEFAULT_WINDOW,
  trace: one(query.trace)
})

// The query for these filters: what is at its default stays out of the URL.
export const toLogsQuery = (f: LogsFilters): LocationQueryRaw => ({
  q: f.q || undefined,
  source: f.sources.length ? f.sources : undefined,
  level: f.levels.length ? f.levels : undefined,
  channel: f.channel || undefined,
  service: f.service || undefined,
  window: f.window && f.window !== DEFAULT_WINDOW ? f.window : undefined,
  trace: f.trace || undefined
})

// The URL keys these filters own.
export const LOGS_QUERY_KEYS = ['q', 'source', 'level', 'channel', 'service', 'window', 'trace']

export const sameFilters = (a: LogsFilters, b: LogsFilters) =>
  JSON.stringify(toLogsQuery(a)) === JSON.stringify(toLogsQuery(b))

// A level chip: on when nothing is picked (all) or it is picked. Turning one
// off from «all» keeps the rest; picking every level is «all» again.
export const isLevelOn = (levels: string[], level: string) =>
  !levels.length || levels.includes(level)

export const toggleLevel = <T extends string>(levels: T[], level: T, all: readonly T[]): T[] => {
  const on = levels.length ? levels : all
  const next = on.includes(level) ? on.filter((l) => l !== level) : [...on, level]
  return all.every((l) => next.includes(l)) ? [] : all.filter((l) => next.includes(l))
}

// The words of a search, for marking them and for live lines.
export const searchWords = (q: string): string[] => [
  ...new Set(q.toLowerCase().split(/\s+/).filter(Boolean))
]

const UNIT: Record<string, number> = { m: 60, h: 3600, d: 86400 }

// The window in seconds; null for «all time» or a value it cannot read.
export const windowSeconds = (window: string): number | null => {
  const m = /^(\d+)([mhd])$/.exec(window)
  return m ? Number(m[1]) * UNIT[m[2]] : null
}

export const hasNarrowing = (f: LogsFilters) =>
  !!(f.q || f.sources.length || f.levels.length || f.channel || f.service)
