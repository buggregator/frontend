import { formatDuration } from '@/shared/lib/formats/format-duration'

// «1 span», «4 spans» (#9237: the list said «1 spans»).
export const spansLabel = (n: number) => `${n} ${n === 1 ? 'span' : 'spans'}`

// The trace link in an exception header (#9237): «Trace · 4 spans · 2.4 s».
// Parts the server did not send are left out.
export const traceLinkLabel = (spanCount: number, durationMs: number) =>
  [
    'Trace',
    spanCount > 0 ? spansLabel(spanCount) : '',
    durationMs > 0 ? formatDuration(durationMs, { unit: 'ms', style: 'compact' }) : ''
  ]
    .filter(Boolean)
    .join(' · ')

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
