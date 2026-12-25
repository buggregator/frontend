import type { SentryServiceMap, SentryServiceMapEdge, SentryServiceMapNode, SentrySpan } from '../../types'
import { buildServiceMap, type MapEdge, type MapNode } from '../service-map/service-map-model'
import { coveredMs, endOf, selfTimes, serviceOf, timeByService } from './trace-graph'

// One trace as services and the calls between them (design #12459): a box per
// service, a dashed one for a host that sends nothing itself, known only from
// the call to it. The boxes and lines are laid out as on the service map.

export type CallNode = MapNode & {
  // The first span of the service here, the call itself for a host.
  spanId: string
  // How long it was at work: from its entry spans, what overlaps counts once.
  ms: number
  calls: number
  queries: number
  failed: boolean
  // It took the most time itself, as in «Where the time went».
  longest: boolean
}
export type CallEdge = MapEdge & { ms: number }
export type TraceCalls = { nodes: CallNode[]; edges: CallEdge[]; width: number; height: number }

type Work = { work: number[][] }
type Box = Pick<CallNode, 'spanId' | 'calls' | 'queries' | 'failed'> & Work & { external: boolean }
type Line = SentryServiceMapEdge & Work
const workOf = (s: SentrySpan) => [s.start_offset_ms, endOf(s)]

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

const outsideHostOf = (s: SentrySpan) => (s.peer_address && isHttpCall(s) ? hostOf(s.peer_address) : undefined)

// A span under the call tells of it better: the service that answered, or the
// same call told once more by another library.
const isToldBelow = (call: SentrySpan, children: Map<string, SentrySpan[]>): boolean => {
  const host = outsideHostOf(call)
  const seen = new Set([call.span_id])
  const look = (id: string): boolean =>
    (children.get(id) ?? []).some((s) => {
      if (seen.has(s.span_id)) return false
      seen.add(s.span_id)
      if (serviceOf(s) !== serviceOf(call)) return true
      const other = outsideHostOf(s)
      return other ? other === host : look(s.span_id)
    })
  return look(call.span_id)
}

const factsOf = ({ work, ...box }: Box) => ({ ...box, ms: coveredMs(work) })

export const buildTraceCalls = (spans: SentrySpan[]): TraceCalls => {
  const byId = new Map(spans.map((s) => [s.span_id, s]))
  const children = new Map<string, SentrySpan[]>()
  for (const s of spans) {
    if (!s.parent_span_id) continue
    const own = children.get(s.parent_span_id)
    if (own) own.push(s)
    else children.set(s.parent_span_id, [s])
  }
  const boxes = new Map<string, Box>()
  const lines = new Map<string, Line>()
  // By host: who called it, and how long those calls took themselves.
  const hosts = new Map<string, { caller: string; ms: number }>()
  const self = selfTimes(spans)

  const boxOf = (id: string, span: SentrySpan, external = false) => {
    const box = boxes.get(id) ?? { spanId: span.span_id, work: [], calls: 0, queries: 0, failed: false, external }
    boxes.set(id, box)
    return box
  }
  const call = (source: string, target: string, by: SentrySpan) => {
    const key = `${source}\u0000${target}`
    const line = lines.get(key) ?? {
      source,
      target,
      op_type: '',
      request_count: 0,
      error_count: 0,
      avg_duration_ms: null,
      work: []
    }
    lines.set(key, line)
    line.request_count++
    line.error_count += by.is_error ? 1 : 0
    line.work.push(workOf(by))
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
      box.work.push(workOf(s))
      if (caller !== null) call(caller, service, parent && isCall(parent) ? parent : s)
    }

    const outside = outsideHostOf(s)
    if (outside && !isToldBelow(s, children)) {
      const host = `host:${outside}`
      const out = boxOf(host, s, true)
      out.calls++
      out.work.push(workOf(s))
      out.failed ||= s.is_error
      hosts.set(host, { caller: service, ms: (hosts.get(host)?.ms ?? 0) + (self.get(s.span_id) ?? 0) })
      call(service, host, s)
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
  // The first of «By service»; most of its time may have gone to a host it called.
  const [top] = timeByService(spans)
  const topHost = [...hosts].filter(([, h]) => h.caller === top?.name).sort((a, b) => b[1].ms - a[1].ms)[0]
  const longest = topHost && topHost[1].ms > top.ms / 2 ? topHost[0] : top?.name
  return {
    width: model.width,
    height: model.height,
    nodes: model.nodes.map((n) => ({ ...n, ...factsOf(boxes.get(n.id)!), longest: boxes.size > 1 && n.id === longest })),
    // One failure of many is red here: this is one trace, not a period.
    edges: model.edges.map((e) => ({
      ...e,
      isErr: e.errors > 0,
      ms: coveredMs(lines.get(`${e.source}\u0000${e.target}`)?.work ?? [])
    }))
  }
}
