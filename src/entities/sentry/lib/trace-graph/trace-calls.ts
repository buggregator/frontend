import type { SentryServiceMap, SentryServiceMapEdge, SentryServiceMapNode, SentrySpan } from '../../types'
import { buildServiceMap, type MapEdge, type MapNode } from '../service-map/service-map-model'
import { longestSpanId, serviceOf } from './trace-graph'

// One trace as services and the calls between them (design #12459): a box per
// service, a dashed one for a host that sends nothing itself, known only from
// the call to it. The boxes and lines are laid out as on the service map.

export type CallNode = MapNode & {
  // The first span of the service here, the call itself for a host.
  spanId: string
  // How long it was at work: its entry spans together.
  ms: number
  calls: number
  queries: number
  failed: boolean
  // It worked the longest itself.
  longest: boolean
}
export type CallEdge = MapEdge & { ms: number }
export type TraceCalls = { nodes: CallNode[]; edges: CallEdge[]; width: number; height: number }

type Box = Pick<CallNode, 'spanId' | 'ms' | 'calls' | 'queries' | 'failed'> & { external: boolean }

const hostOf = (address: string): string => {
  try {
    return new URL(address.includes('://') ? address : `http://${address}`).host || address
  } catch {
    return address
  }
}
const isHttpCall = (s: SentrySpan) => s.peer_type === 'http' || s.op.startsWith('http.client')
// The caller's own span of the call; without one, the callee's says how it went.
const isCall = (s: SentrySpan) => isHttpCall(s) || !!s.peer_address || /client|publish|producer/.test(s.op)
const isQuery = (s: SentrySpan) => s.peer_type === 'db' || s.op.startsWith('db')

export const buildTraceCalls = (spans: SentrySpan[]): TraceCalls => {
  const byId = new Map(spans.map((s) => [s.span_id, s]))
  const callers = new Set(spans.map((s) => s.parent_span_id))
  const boxes = new Map<string, Box>()
  const lines = new Map<string, SentryServiceMapEdge & { ms: number }>()
  const hosts = new Map<string, string>()

  const boxOf = (id: string, span: SentrySpan, external = false) => {
    const box = boxes.get(id) ?? { spanId: span.span_id, ms: 0, calls: 0, queries: 0, failed: false, external }
    boxes.set(id, box)
    return box
  }
  const call = (source: string, target: string, failed: boolean, ms: number) => {
    const key = `${source}\u0000${target}`
    const line = lines.get(key) ?? {
      source,
      target,
      op_type: '',
      request_count: 0,
      error_count: 0,
      avg_duration_ms: null,
      ms: 0
    }
    lines.set(key, line)
    line.request_count++
    line.error_count += failed ? 1 : 0
    line.ms += ms
  }

  for (const s of [...spans].sort((a, b) => a.start_offset_ms - b.start_offset_ms)) {
    const service = serviceOf(s)
    const box = boxOf(service, s)
    box.failed ||= s.is_error
    box.queries += isQuery(s) ? 1 : 0

    const parent = s.parent_span_id ? byId.get(s.parent_span_id) : undefined
    const caller = parent && parent !== s ? serviceOf(parent) : null
    // A span that comes from outside the service is an entry into it.
    if (caller !== service) {
      box.calls++
      box.ms += s.duration_ms
      const line = parent && isCall(parent) ? parent : s
      if (caller !== null) call(caller, service, line.is_error, line.duration_ms)
    }

    if (s.peer_address && isHttpCall(s) && !callers.has(s.span_id)) {
      const host = `host:${hostOf(s.peer_address)}`
      const out = boxOf(host, s, true)
      out.calls++
      out.ms += s.duration_ms
      out.failed ||= s.is_error
      hosts.set(s.span_id, host)
      call(service, host, s.is_error, s.duration_ms)
    }
  }

  const map: SentryServiceMap = {
    window_minutes: 1,
    nodes: [...boxes].map(
      ([id, box]): SentryServiceMapNode => ({
        id,
        label: box.external ? id.slice('host:'.length) : id,
        kind: box.external ? 'external' : 'service',
        // Nobody outside the trace is drawn as its caller.
        request_count: 0,
        error_count: 0,
        avg_duration_ms: null
      })
    ),
    edges: [...lines.values()]
  }
  const model = buildServiceMap(map)
  const longest = longestSpanId(spans)
  const longestBox = longest && (hosts.get(longest) ?? serviceOf(byId.get(longest)!))
  return {
    width: model.width,
    height: model.height,
    nodes: model.nodes.map((n) => ({ ...n, ...boxes.get(n.id)!, longest: n.id === longestBox })),
    edges: model.edges.map((e) => ({ ...e, ms: lines.get(`${e.source}\u0000${e.target}`)?.ms ?? 0 }))
  }
}
