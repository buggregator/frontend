import { spansWithRoot, traceMs } from '@/entities/sentry'
import type { SentryTrace, SentryTraceDetail } from '@/entities/sentry/types'
import type { RelatedItem } from '@/shared/lib/request-context'
import type { ServerEvent } from '@/shared/types'
import { groupHead } from '../event-stream/group-head'

const secondsOf = (time: string) => Date.parse(time) / 1000

type Known = { items: RelatedItem[]; detail: SentryTraceDetail | null; events: ServerEvent<unknown>[] }

/**
 * When its last event came, in seconds. Only those the feed has, or the head
 * and the list would call the request over at different times.
 */
export const lastAtOf = (items: RelatedItem[]) =>
  Math.max(0, ...items.map((item) => (item.type && secondsOf(item.time)) || 0))

/** The head of a request, in the words of its group in the stream. */
export const deskTitleOf = ({ items, detail, events }: Known, now: number) => {
  const startedAt = Math.min(
    ...items.map((item) => secondsOf(item.time) || Infinity),
    // Of a trace whose events are not read yet, or are gone.
    ...(detail && !items.length ? [secondsOf(detail.transaction.start_ts) || Infinity] : [])
  )
  const spans = detail ? spansWithRoot(detail) : []
  const trace = detail && {
    trace_id: detail.trace_id,
    has_root: detail.has_root,
    transaction_name: detail.transaction.transaction_name,
    op: detail.transaction.op,
    status: detail.transaction.status,
    root_status: detail.transaction.status,
    // Work that outlasts the request is a part of it, as in the list.
    duration_ms: traceMs(spans, detail.transaction.duration_ms)
  }
  const group = {
    key: '',
    project: null,
    lines: [],
    events,
    // As the list counts: from its first event in the feed, not from a stored part.
    startedAt: Math.min(...items.map((item) => (item.type && secondsOf(item.time)) || Infinity)),
    lastAt: lastAtOf(items)
  }
  return {
    ...groupHead(group, (trace as SentryTrace | null) ?? undefined, now),
    startedAt: Number.isFinite(startedAt) ? startedAt : 0,
    services: [...new Set(spans.map((s) => s.service_name).filter(Boolean))].join(', ')
  }
}
