import { spanLane, spansWithRoot } from '@/entities/sentry'
import type { SentrySpan, SentryTraceDetail } from '@/entities/sentry/types'
import { PAGES_SETTINGS } from '@/shared/constants'
import type { RelatedItem } from '@/shared/lib/request-context'
import { EventTypes } from '@/shared/types'

/** A section of an opened request: everything of one kind that it did. */
export type DeskSection = {
  id: string
  label: string
  count?: number | string
  // Something in it went wrong.
  failed?: boolean
  // The events of the feed in it, by time: the address names one of them. None:
  // it is made of spans or log lines and stands in `?section=`.
  events: RelatedItem[]
}

// Which section holds an event, by its type.
const SECTION_OF: Partial<Record<string, string>> = {
  [EventTypes.Sentry]: 'error',
  [EventTypes.Monolog]: 'logs',
  [EventTypes.Smtp]: 'mail',
  [EventTypes.Sms]: 'sms',
  [EventTypes.HttpDump]: 'http',
  [EventTypes.VarDump]: 'dumps',
  [EventTypes.RayDump]: 'dumps',
  [EventTypes.Html]: 'dumps',
  [EventTypes.Plugin]: 'dumps',
  [EventTypes.Profiler]: 'profile',
  [EventTypes.XdebugTrace]: 'functions',
  [EventTypes.Inspector]: 'inspector'
}

// In the order they stand.
const LABELS: [string, string][] = [
  ['overview', 'Overview'],
  ['error', 'Error'],
  ['trace', 'Trace'],
  ['logs', 'Logs'],
  ['queries', 'Queries'],
  ['calls', 'Calls'],
  ['jobs', 'Jobs'],
  ['http', 'HTTP'],
  ['mail', 'Mail'],
  ['sms', 'SMS'],
  ['dumps', 'Dumps'],
  ['profile', 'Profile'],
  ['inspector', 'Inspector'],
  ['functions', 'Functions']
]

// A link to a view of the page a trace has in the other looks.
const SECTION_OF_VIEW: Partial<Record<string, string>> = {
  request: 'overview', waterfall: 'trace', flame: 'trace', graph: 'trace', sequence: 'trace', errors: 'error', logs: 'logs'
}
export const sectionOfView = (view: unknown) => SECTION_OF_VIEW[String(view)]

export const sectionOfType = (type: string) => SECTION_OF[type] ?? type

/** The spans a section is made of. A job is a run of it, not the moment it was sent. */
export const spansOf = (detail: SentryTraceDetail) => {
  const spans = spansWithRoot(detail)
  const inLane = (lane: string) => spans.filter((span) => spanLane(span) === lane)
  const runs = spans.filter((s) => s.is_transaction && /^(queue|messaging)/.test(s.op) && !/(publish|send)$/.test(s.op))
  return {
    queries: inLane('db'),
    calls: inLane('http'),
    // Nobody has run it yet, or its worker sends no traces: that it was sent.
    jobs: runs.length ? runs : inLane('jobs')
  } satisfies Record<string, SentrySpan[]>
}
export type SpanSectionId = keyof ReturnType<typeof spansOf>

type Known = {
  // What an id ties, the opened event among them.
  items: RelatedItem[]
  // Items by kind, those the server left out too.
  counts?: Record<string, number>
  truncated?: boolean
  detail?: SentryTraceDetail | null
}

// The server reads no more of a kind.
const READ_AT_MOST = 200

/** The sections that have something in them. */
export const requestSections = ({ items, counts = {}, truncated, detail }: Known): DeskSection[] => {
  const byId = new Map<string, DeskSection>()
  const put = (id: string, more: Partial<DeskSection> = {}) => {
    const label = LABELS.find(([name]) => name === id)?.[1] ?? PAGES_SETTINGS[id as keyof typeof PAGES_SETTINGS]?.title ?? id
    byId.set(id, { id, label, events: [], ...more })
  }
  put('overview')

  const groups = new Map<string, RelatedItem[]>()
  for (const item of items) {
    const id = item.type ? sectionOfType(item.type) : item.kind === 'log' ? 'logs' : ''
    if (id) groups.set(id, [...(groups.get(id) ?? []), item])
  }
  for (const [id, own] of groups) {
    const kinds = new Set(own.map(({ kind }) => kind))
    const all = Math.max(own.length, [...kinds].reduce((sum, kind) => sum + (counts[kind] ?? 0), 0))
    put(id, {
      count: truncated && all >= READ_AT_MOST ? `${all}+` : all,
      failed: own.some((item) => item.is_error),
      events: own.filter(({ type }) => type)
    })
  }

  if (detail) {
    const spans = spansWithRoot(detail)
    put('trace', { count: spans.length, failed: spans.some((s) => s.is_error) })
    for (const [id, own] of Object.entries(spansOf(detail))) {
      if (own.length) put(id, { count: own.length, failed: own.some((s) => s.is_error) })
    }
  }

  const known = LABELS.map(([id]) => id)
  const place = (id: string) => (known.includes(id) ? known.indexOf(id) : known.length)
  return [...byId.values()].sort((a, b) => place(a.id) - place(b.id))
}
