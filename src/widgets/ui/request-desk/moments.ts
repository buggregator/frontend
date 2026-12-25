import { buildRequestTimeline, type TimelineLane, type TimelineMarker } from '@/entities/sentry'
import type { SentryTraceDetail } from '@/entities/sentry/types'
import { eventKind } from '@/shared/constants'
import { eventLink } from '@/shared/lib/event-link'
import type { RelatedItem } from '@/shared/lib/request-context'
import { EventTypes } from '@/shared/types'

/** One thing a request did, as a line: when, what, how long. */
export type Moment = {
  id: string
  // Milliseconds from its start.
  at: number
  // Which tile stands before it.
  type: string
  title: string
  took?: number
  failed?: boolean
  // The event it is; none: a span or a log line, which stands in a section.
  event?: { type: string; id: string }
  section: string
}

const LANES: Partial<Record<TimelineLane, [type: string, section: string]>> = {
  db: ['queries', 'queries'],
  http: [EventTypes.HttpDump, 'calls'],
  jobs: ['jobs', 'jobs'],
  logs: [EventTypes.Monolog, 'logs']
}

const eventOf = (marker: TimelineMarker) => {
  const params = (marker.to as { params?: { type?: string; id?: string } } | undefined)?.params
  return params?.id ? { type: params.type ?? EventTypes.Sentry, id: params.id } : undefined
}

const fromTrace = (detail: SentryTraceDetail, markers: TimelineMarker[]): Moment[] =>
  buildRequestTimeline(detail, markers).list.map((item) => {
    const event = item.kind === 'marker' ? eventOf(item.marker) : undefined
    const [type, section] = LANES[item.lane] ?? [EventTypes.SentryTrace, 'trace']
    return {
      id: event?.id ?? item.id,
      at: item.startMs,
      type: event?.type ?? type,
      title: item.kind === 'group' ? `${item.count} × ${item.label}` : item.label,
      took: item.durationMs || undefined,
      failed: item.isError,
      event,
      section
    }
  })

const fromItems = (items: RelatedItem[]): Moment[] => {
  const first = Math.min(...items.map((item) => item.offset_ms))
  return items.map(({ id, type, kind, title, offset_ms: at, duration_ms: took, is_error: failed }) => ({
    id,
    at: at - first,
    type: type ?? (kind === 'log' ? EventTypes.Monolog : EventTypes.SentryTrace),
    title: title?.trim() || kind,
    took,
    failed,
    event: type ? { type, id } : undefined,
    section: kind === 'log' ? 'logs' : 'trace'
  }))
}

/** All of a request by time: from its trace, without one from what an id ties. */
export const momentsOf = (
  items: RelatedItem[],
  detail: SentryTraceDetail | null,
  markers: TimelineMarker[]
): Moment[] => (detail ? fromTrace(detail, markers) : fromItems(items))

/** Nothing happened for so long that it is said. */
export const SILENCE_MS = 1000

/** What stands around one of them: the nearest before it and after it. */
export const around = (moments: Moment[], id: string, most = { before: 10, after: 6 }) => {
  const at = moments.findIndex((moment) => moment.id === id)
  if (at < 0) return { before: [], now: undefined, after: [], earlier: 0, later: 0 }
  const before = moments.slice(Math.max(0, at - most.before), at)
  const after = moments.slice(at + 1, at + 1 + most.after)
  return { before, now: moments[at], after, earlier: at - before.length, later: moments.length - at - 1 - after.length }
}

const LANE_OF: Partial<Record<string, TimelineLane>> = {
  [EventTypes.Sentry]: 'events',
  [EventTypes.Monolog]: 'logs',
  [EventTypes.Smtp]: 'mail'
}

/** The events and log lines of a request on the time scale of its trace. */
export const markersOf = (items: RelatedItem[], detail: SentryTraceDetail): TimelineMarker[] => {
  const start = Date.parse(detail.transaction.start_ts)
  return items
    .filter(({ kind }) => kind !== 'transaction' && kind !== 'span')
    .map(({ id, type, kind, title, time, level, is_error: failed, service }) => ({
      id,
      lane: (type && LANE_OF[type]) || (kind === 'log' ? 'logs' : 'dumps'),
      atMs: (Date.parse(time) || start) - start,
      label: title?.trim() || kind,
      tone: failed ? 'error' : level?.startsWith('warn') ? 'warning' : undefined,
      to: type ? eventLink({ type, uuid: id } as never) : undefined,
      details: [[type ? eventKind(type) : 'Log', service].filter(Boolean).join(', ')]
    }))
}
