import type { FlameChartNode } from 'flame-chart-js'
import type { SentrySpan } from '../../types'

// One trace as graphs (#6533 view A): the span tree, where the time went,
// flame-chart nodes and the «kept working after its caller gave up» insight.

export type SpanTreeNode = { span: SentrySpan; children: SpanTreeNode[] }

export type TimeRow = { name: string; ms: number; percent: number }
export type OperationRow = TimeRow & { spanId: string; service: string }

export type TraceInsight = {
  service: string
  caller: string
  overrunMs: number
  callerWaitedMs: number
  callerFailed: boolean
  calleeMs: number
  spanId: string
  callerSpanId: string
}

export const UNKNOWN_SERVICE = 'unknown'

export const serviceOf = (s: SentrySpan): string => s.service_name || UNKNOWN_SERVICE
export const endOf = (s: SentrySpan): number => s.start_offset_ms + s.duration_ms
const round = (n: number): number => Math.round(n * 10) / 10

const byStart = (a: SpanTreeNode, b: SpanTreeNode) => a.span.start_offset_ms - b.span.start_offset_ms

export const buildSpanTree = (spans: SentrySpan[]): SpanTreeNode[] => {
  const nodes = new Map(spans.map((s) => [s.span_id, { span: s, children: [] } as SpanTreeNode]))
  const roots: SpanTreeNode[] = []
  for (const node of nodes.values()) {
    const parent = node.span.parent_span_id ? nodes.get(node.span.parent_span_id) : undefined
    if (parent && parent !== node) parent.children.push(node)
    else roots.push(node)
  }
  for (const node of nodes.values()) node.children.sort(byStart)
  return roots.sort(byStart)
}

const parentMap = (spans: SentrySpan[]): Map<string, SentrySpan> => {
  const byId = new Map(spans.map((s) => [s.span_id, s]))
  const parents = new Map<string, SentrySpan>()
  for (const s of spans) {
    const p = s.parent_span_id ? byId.get(s.parent_span_id) : undefined
    if (p && p !== s) parents.set(s.span_id, p)
  }
  return parents
}

// How long at least one of the intervals [from, to] runs: what overlaps counts once.
export const coveredMs = (intervals: number[][]): number => {
  let covered = 0
  let end = -Infinity
  for (const [a, b] of [...intervals].sort((x, y) => x[0] - y[0])) {
    if (b <= end) continue
    covered += b - Math.max(a, end)
    end = b
  }
  return covered
}

// Span duration minus the union of its children's intervals clipped to the span.
export const selfTimes = (spans: SentrySpan[]): Map<string, number> => {
  const result = new Map<string, number>()
  const walk = (node: SpanTreeNode) => {
    const from = node.span.start_offset_ms
    const to = endOf(node.span)
    const intervals = node.children
      .map((c) => [Math.max(from, c.span.start_offset_ms), Math.min(to, endOf(c.span))])
      .filter(([a, b]) => b > a)
    result.set(node.span.span_id, round(Math.max(0, node.span.duration_ms - coveredMs(intervals))))
    node.children.forEach(walk)
  }
  buildSpanTree(spans).forEach(walk)
  return result
}

// The span to look at: it worked the longest itself, without the calls inside.
// A failed one is marked as failed already, one span alone needs no mark.
export const longestSpanId = (spans: SentrySpan[]): string | null => {
  if (spans.length < 2) return null
  const self = selfTimes(spans)
  const [longest] = [...spans].sort((a, b) => (self.get(b.span_id) ?? 0) - (self.get(a.span_id) ?? 0))
  return longest.is_error || !self.get(longest.span_id) ? null : longest.span_id
}

const withPercents = <T extends { ms: number }>(rows: T[]): (T & { percent: number })[] => {
  const total = rows.reduce((a, r) => a + r.ms, 0)
  return rows.map((r) => ({ ...r, percent: total > 0 ? round((r.ms / total) * 100) : 0 }))
}

export const timeByService = (spans: SentrySpan[]): TimeRow[] => {
  const self = selfTimes(spans)
  const sums = new Map<string, number>()
  for (const s of spans) sums.set(serviceOf(s), (sums.get(serviceOf(s)) ?? 0) + (self.get(s.span_id) ?? 0))
  const rows = [...sums.entries()].map(([name, ms]) => ({ name, ms: round(ms) }))
  return withPercents(rows).sort((a, b) => b.ms - a.ms)
}

export const timeByOperation = (spans: SentrySpan[], limit = 8): OperationRow[] => {
  const self = selfTimes(spans)
  const rows = spans.map((s) => ({
    name: s.description || s.op,
    ms: self.get(s.span_id) ?? 0,
    spanId: s.span_id,
    service: serviceOf(s)
  }))
  return withPercents(rows)
    .sort((a, b) => b.ms - a.ms)
    .slice(0, limit)
}

// What a bar says by its colour, as in the waterfall.
export type SpanState = 'worked' | 'failed' | 'longest'

// `type` keeps the span id: the chart hands it back on select.
export const toFlameNodes = (
  spans: SentrySpan[],
  colors: Record<SpanState, string>,
  label: (span: SentrySpan) => string
): FlameChartNode[] => {
  const longest = longestSpanId(spans)
  const stateOf = (s: SentrySpan): SpanState => {
    if (s.is_error) return 'failed'
    return s.span_id === longest ? 'longest' : 'worked'
  }
  const toNode = (n: SpanTreeNode): FlameChartNode => ({
    name: label(n.span),
    start: n.span.start_offset_ms,
    duration: n.span.duration_ms,
    type: n.span.span_id,
    color: colors[stateOf(n.span)],
    ...(n.children.length ? { children: n.children.map(toNode) } : {})
  })
  return buildSpanTree(spans).map(toNode)
}

// An overrun worth a line: a few ms past the caller is normal (PHP ends its
// transaction after the response is sent), so at least 50 ms and 10 % of the wait.
export const isNotableOverrun = (overrunMs: number, callerWaitedMs: number) =>
  overrunMs >= Math.max(50, callerWaitedMs * 0.1)

// «gave up» only when the caller failed; otherwise it simply stopped waiting.
export const overrunText = (service: string, caller: string, overrun: string, callerFailed: boolean) =>
  `${service} kept working ${overrun} after ${caller} ${callerFailed ? 'gave up' : 'stopped waiting'}`

// The largest overrun of a span past the end of its caller in another service:
// the callee kept working after the caller stopped waiting.
export const traceInsight = (spans: SentrySpan[]): TraceInsight | null => {
  const parents = parentMap(spans)
  let best: TraceInsight | null = null
  for (const s of spans) {
    const caller = parents.get(s.span_id)
    if (!caller || serviceOf(caller) === serviceOf(s)) continue
    const overrun = round(endOf(s) - endOf(caller))
    if (!isNotableOverrun(overrun, caller.duration_ms) || (best && overrun <= best.overrunMs)) continue
    best = {
      service: serviceOf(s),
      caller: serviceOf(caller),
      overrunMs: overrun,
      callerWaitedMs: caller.duration_ms,
      callerFailed: caller.is_error,
      calleeMs: s.duration_ms,
      spanId: s.span_id,
      callerSpanId: caller.span_id
    }
  }
  return best
}
