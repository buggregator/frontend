import { plainCountOf } from '@/shared/lib/formats/count-text'
import type { SentryTraceDetail } from '../types'

// How many spans a trace has, on every page the same: the server's count, the
// root included (#12172: the page of an error said one less). An older server
// sends no summary: the spans it listed.
export const traceSpanCount = ({ summary, spans }: Pick<SentryTraceDetail, 'summary' | 'spans'>): number =>
  summary?.span_count ?? spans.length

// «1 span», «4 spans» (#9237: the list said «1 spans»).
export const spansLabel = (n: number) => plainCountOf(n, 'span')

// The link in the head of the card «Trace»: the card has named it already.
export const traceLinkLabel = (spanCount: number) =>
  spanCount > 0 ? `Open, ${spansLabel(spanCount)}` : 'Open'

// How a trace status reads (#9237): ok green, a failure red (any status but
// ok/unset, the rule of a failed span in otel.ts), unset or none neutral.
export type TraceStatusTone = 'ok' | 'error' | 'neutral'
export const traceStatusTone = (status: string | null | undefined): TraceStatusTone => {
  if (status === 'ok') return 'ok'
  if (!status || status === 'unset') return 'neutral'
  return 'error'
}

// «POST /checkout» → method and route, so the route can be set apart; a name
// without a method (a job, an RPC) is all route.
export const splitRequest = (name: string): { method: string; route: string } => {
  const m = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(.+)$/.exec(name.trim())
  return m ? { method: m[1], route: m[2] } : { method: '', route: name }
}
