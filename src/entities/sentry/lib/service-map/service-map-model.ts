import Dagre from '@dagrejs/dagre'
import type { SentryServiceMap, SentryServiceMapEdge, SentryServiceMapTrace } from '../../types'

// Service map over a period (#6533 B, V1 from #6540): geometry and numbers.
// Pure: the component draws what this returns.

export type Pt = { x: number; y: number }

export const NODE_W = 168
export const NODE_H = 58
// Who calls the services nobody on the map calls: browsers, apps, workers.
export const CLIENTS = '\u0000clients'
const LABEL_W = 64
const LABEL_H = 20
const PAD = 16
// A line with this error share turns red (V1 rule, #6531).
export const ERROR_LINE = 0.05
// «most errors» needs this many calls: 1 failure of 2 is no hot spot.
export const HOT_MIN_CALLS = 20

export type MapNode = {
  id: string
  label: string
  external: boolean
  // External hosts: what they are, from the calls into them.
  kind: 'service' | 'database' | 'external'
  x: number
  y: number
  w: number
  h: number
  inCount: number
  outCount: number
  rpm: number
  errorCount: number
  errorRate: number
  p95: number | null
  hot: boolean
}

export type MapEdge = {
  id: string
  source: string
  target: string
  opType: string
  // The kind of the calls, when several lines go the same way: «http», «queue».
  kind: string
  count: number
  errors: number
  errorRate: number
  p95: number | null
  // Share of the caller's outgoing calls.
  share: number
  isErr: boolean
  // How wide the line is drawn: more calls, more weight.
  weight: number
  d: string
  label: Pt
  traceCount: number
  traces: SentryServiceMapTrace[]
}

// The line from the clients into a service.
export type MapEntry = {
  id: string
  nodeId: string
  count: number
  weight: number
  d: string
}

export type HotSpotKind = 'busiest' | 'errors' | 'slowest'
export type HotSpot = { kind: HotSpotKind; edgeId: string }

export type ServiceMapModel = {
  width: number
  height: number
  periodSeconds: number
  nodes: MapNode[]
  edges: MapEdge[]
  entries: MapEntry[]
  // The box of the clients, when somebody outside calls.
  clients: { x: number; y: number } | null
  hotSpots: HotSpot[]
}

export const edgeId = (e: Pick<SentryServiceMapEdge, 'source' | 'target' | 'op_type'>) =>
  // eslint-disable-next-line buggregator/no-text-icons -- a key of the map's lines, never shown
  `${e.source}→${e.target}${e.op_type ? `:${e.op_type}` : ''}`

const rate = (errors: number, count: number) => (count > 0 ? errors / count : 0)

// Seconds the data covers: the server's from/to, else its window.
export const periodSeconds = (data: SentryServiceMap): number => {
  const from = data.from ? Date.parse(data.from) : NaN
  const to = data.to ? Date.parse(data.to) : NaN
  if (Number.isFinite(from) && Number.isFinite(to) && to > from) return (to - from) / 1000
  return Math.max(60, (data.window_minutes || 60) * 60)
}

export const lineWeight = (count: number, max: number) =>
  1.5 + 4 * Math.sqrt(max > 0 ? Math.min(1, count / max) : 0)

// Leaves and enters level, an S between two points.
const toD = (pts: Pt[]) =>
  pts
    .map((p, i) => {
      const to = `${p.x.toFixed(1)} ${p.y.toFixed(1)}`
      if (!i) return `M${to}`
      const mid = ((pts[i - 1].x + p.x) / 2).toFixed(1)
      return `C${mid} ${pts[i - 1].y.toFixed(1)} ${mid} ${p.y.toFixed(1)} ${to}`
    })
    .join('')

export const buildServiceMap = (data: SentryServiceMap): ServiceMapModel => {
  const seconds = periodSeconds(data)
  const g = new Dagre.graphlib.Graph({ multigraph: true })
  g.setDefaultEdgeLabel(() => ({}))
  g.setGraph({ rankdir: 'LR', nodesep: 28, ranksep: 90, marginx: 0, marginy: 0 })

  const known = new Set(data.nodes.map((n) => n.id))
  // An edge may name a node the server did not list: draw it as external.
  const nodesIn = [...data.nodes]
  for (const e of data.edges) {
    for (const id of [e.source, e.target]) {
      if (!known.has(id)) {
        known.add(id)
        nodesIn.push({ id, label: id, kind: 'external', request_count: 0, error_count: 0, avg_duration_ms: null })
      }
    }
  }
  for (const n of nodesIn) g.setNode(n.id, { width: NODE_W, height: NODE_H })
  const edgesIn = data.edges.filter((e) => e.source !== e.target)
  for (const e of edgesIn) g.setEdge(e.source, e.target, { width: LABEL_W, height: LABEL_H, labelpos: 'c' }, edgeId(e))
  const outCount = new Map<string, number>()
  const inFromEdges = new Map<string, number>()
  const firstOp = new Map<string, string>()
  for (const e of edgesIn) {
    outCount.set(e.source, (outCount.get(e.source) ?? 0) + e.request_count)
    inFromEdges.set(e.target, (inFromEdges.get(e.target) ?? 0) + e.request_count)
    if (!firstOp.has(e.target)) firstOp.set(e.target, e.op_type)
  }

  // Entry services: they served requests nobody on the map sent them.
  const isEntry = (n: (typeof nodesIn)[number]) =>
    n.kind !== 'external' && n.request_count > 0 && !inFromEdges.has(n.id)
  const entryIds = nodesIn.filter(isEntry).map((n) => n.id)
  if (entryIds.length) {
    g.setNode(CLIENTS, { width: NODE_W, height: NODE_H })
    for (const id of entryIds) g.setEdge(CLIENTS, id, {}, id)
  }
  Dagre.layout(g)
  const at = (p: Pt): Pt => ({ x: p.x + PAD, y: p.y + PAD })

  const inOf = (n: (typeof nodesIn)[number]) => Math.max(n.request_count, inFromEdges.get(n.id) ?? 0)

  const nodes: MapNode[] = nodesIn.map((n) => {
    const p = g.node(n.id)
    const external = n.kind === 'external'
    const count = inOf(n)
    const errorRate = n.error_rate ?? rate(n.error_count, n.request_count)
    return {
      id: n.id,
      label: n.label || n.id,
      external,
      kind: external ? (firstOp.get(n.id) === 'db' ? 'database' : 'external') : 'service',
      x: p.x - NODE_W / 2 + PAD,
      y: p.y - NODE_H / 2 + PAD,
      w: NODE_W,
      h: NODE_H,
      inCount: count,
      outCount: outCount.get(n.id) ?? 0,
      // Same count as «in N» beside it (#6549): the server's rpm counts transactions only.
      rpm: count / (seconds / 60),
      errorCount: n.error_count,
      errorRate,
      p95: n.p95_duration_ms ?? null,
      hot: errorRate >= ERROR_LINE
    }
  })
  const byId = new Map(nodes.map((n) => [n.id, n]))

  const maxEdge = Math.max(
    1,
    ...edgesIn.map((e) => e.request_count),
    ...entryIds.map((id) => byId.get(id)!.inCount)
  )
  // Between the sides of the boxes that face each other. A longer way goes
  // through the points of the layout, around the boxes between them; so does
  // one of several lines of a pair, or they would lie on top of each other.
  const lineOf = (s: Pt, t: Pt, points: Pt[] = [], isOneOfMany = false) => {
    const isBack = t.x < s.x
    const start = { x: isBack ? s.x : s.x + NODE_W, y: s.y + NODE_H / 2 }
    const end = { x: isBack ? t.x + NODE_W + 3 : t.x - 3, y: t.y + NODE_H / 2 }
    const inner = points.slice(1, -1).map(at)
    return [start, ...(inner.length > 1 || isOneOfMany ? inner : []), end]
  }
  const linesFrom = (source: string, target: string) =>
    edgesIn.filter((e) => e.source === source && e.target === target).length

  const edges: MapEdge[] = edgesIn.map((e) => {
    const id = edgeId(e)
    const s = byId.get(e.source)!
    const t = byId.get(e.target)!
    const de = g.edge({ v: e.source, w: e.target, name: id }) as { points?: Pt[]; x?: number; y?: number }
    const sameWay = linesFrom(e.source, e.target)
    const line = lineOf(s, t, de.points, sameWay + linesFrom(e.target, e.source) > 1)
    const errorRate = e.error_rate ?? rate(e.error_count, e.request_count)
    const label =
      line.length > 2 && de.x !== undefined && de.y !== undefined
        ? at({ x: de.x, y: de.y })
        : { x: (line[0].x + line[1].x) / 2, y: (line[0].y + line[1].y) / 2 }
    return {
      id,
      source: e.source,
      target: e.target,
      opType: e.op_type,
      kind: sameWay > 1 ? e.op_type : '',
      count: e.request_count,
      errors: e.error_count,
      errorRate,
      p95: e.p95_duration_ms ?? null,
      share: rate(e.request_count, s.outCount),
      isErr: errorRate >= ERROR_LINE,
      weight: lineWeight(e.request_count, maxEdge),
      d: toD(line),
      label,
      traceCount: e.trace_count ?? e.traces?.length ?? 0,
      traces: e.traces ?? []
    }
  })

  const outside = entryIds.length ? g.node(CLIENTS) : null
  const clients = outside
    ? { x: outside.x - NODE_W / 2 + PAD, y: outside.y - NODE_H / 2 + PAD }
    : null
  const entries: MapEntry[] = clients
    ? entryIds.map((id) => {
        const n = byId.get(id)!
        const { points } = g.edge({ v: CLIENTS, w: id, name: id }) as { points?: Pt[] }
        return {
          // eslint-disable-next-line buggregator/no-text-icons -- a key, never shown
          id: `entry→${id}`,
          nodeId: id,
          count: n.inCount,
          weight: lineWeight(n.inCount, maxEdge),
          d: toD(lineOf(clients, n, points))
        }
      })
    : []

  const gr = g.graph() as { width?: number; height?: number }
  return {
    width: Math.ceil((gr.width ?? 0) + PAD * 2),
    height: Math.ceil((gr.height ?? 0) + PAD * 2),
    periodSeconds: seconds,
    nodes,
    edges,
    entries,
    clients,
    hotSpots: hotSpots(edges, entries)
  }
}

const top = <T>(list: T[], score: (x: T) => number): T | undefined =>
  list.reduce<T | undefined>((best, x) => (best === undefined || score(x) > score(best) ? x : best), undefined)

// #6540: busiest = the entry service's biggest outgoing line; most errors =
// the highest error share over at least 20 calls; slowest = the highest p95.
export const hotSpots = (edges: MapEdge[], entries: MapEntry[] = []): HotSpot[] => {
  const out: HotSpot[] = []
  const entryIds = new Set(entries.map((e) => e.nodeId))
  const fromEntry = edges.filter((e) => entryIds.has(e.source))
  const busiest = top(fromEntry.length ? fromEntry : edges, (e) => e.count)
  if (busiest && busiest.count > 0) out.push({ kind: 'busiest', edgeId: busiest.id })
  const errors = top(edges.filter((e) => e.count >= HOT_MIN_CALLS && e.errors > 0), (e) => e.errorRate)
  if (errors) out.push({ kind: 'errors', edgeId: errors.id })
  const slowest = top(edges.filter((e) => (e.p95 ?? 0) > 0), (e) => e.p95 ?? 0)
  if (slowest) out.push({ kind: 'slowest', edgeId: slowest.id })
  return out
}

// The list «Look here first»: failures, then the slow, then the busy; a line
// that is two of them is said once.
const HOT_ORDER: HotSpotKind[] = ['errors', 'slowest', 'busiest']
export const hotList = (model: ServiceMapModel): { edge: MapEdge; kinds: HotSpotKind[] }[] => {
  const spots = HOT_ORDER.flatMap((kind) => model.hotSpots.filter((h) => h.kind === kind))
  return [...new Set(spots.map((h) => h.edgeId))].map((id) => ({
    edge: model.edges.find((e) => e.id === id)!,
    kinds: spots.filter((h) => h.edgeId === id).map((h) => h.kind)
  }))
}

export type MapSelection = { kind: 'node' | 'edge'; id: string } | null

// What stays lit for a selection: a service with its callers, callees and
// their lines; a line with its two ends.
export const litPart = (model: ServiceMapModel, sel: MapSelection): { nodes: Set<string>; edges: Set<string> } | null => {
  if (!sel) return null
  const nodes = new Set<string>()
  const edges = new Set<string>()
  if (sel.kind === 'edge') {
    const e = model.edges.find((x) => x.id === sel.id)
    if (!e) return null
    edges.add(e.id)
    nodes.add(e.source).add(e.target)
    return { nodes, edges }
  }
  if (!model.nodes.some((n) => n.id === sel.id)) return null
  nodes.add(sel.id)
  for (const e of model.edges) {
    if (e.source === sel.id || e.target === sel.id) {
      edges.add(e.id)
      nodes.add(e.source).add(e.target)
    }
  }
  for (const en of model.entries) if (en.nodeId === sel.id) edges.add(en.id)
  return { nodes, edges }
}

export type CallRow = { edgeId: string; service: string; kind: string; count: number; errors: number; errorRate: number; p95: number | null }

// The drawer's «Uses» (calls it makes) and «Used» (who calls it), as Zipkin.
export const serviceCalls = (model: ServiceMapModel, id: string) => {
  const row = (e: MapEdge, other: string): CallRow => ({
    edgeId: e.id,
    service: other,
    kind: e.kind,
    count: e.count,
    errors: e.errors,
    errorRate: e.errorRate,
    p95: e.p95
  })
  const byCount = (a: CallRow, b: CallRow) => b.count - a.count || a.service.localeCompare(b.service)
  const uses = model.edges.filter((e) => e.source === id).map((e) => row(e, e.target)).sort(byCount)
  const used = model.edges.filter((e) => e.target === id).map((e) => row(e, e.source)).sort(byCount)
  const entry = model.entries.find((e) => e.nodeId === id)
  return { uses, used, entryCount: entry?.count ?? 0 }
}

// The box around a part of the map, for panning it into view.
export const boundsOf = (model: ServiceMapModel, ids: Iterable<string>) => {
  const list = [...ids].map((id) => model.nodes.find((n) => n.id === id)).filter((n): n is MapNode => !!n)
  if (!list.length) return null
  const x = Math.min(...list.map((n) => n.x))
  const y = Math.min(...list.map((n) => n.y))
  return {
    x,
    y,
    w: Math.max(...list.map((n) => n.x + n.w)) - x,
    h: Math.max(...list.map((n) => n.y + n.h)) - y
  }
}

export const callsText = (n: number) => `${n.toLocaleString('en')} ${n === 1 ? 'call' : 'calls'}`

// «1.9 s», «380 ms».
export const formatMs = (ms: number | null | undefined) =>
  ms == null ? '—' : ms >= 1000 ? `${(ms / 1000).toFixed(ms >= 10000 ? 0 : 1)} s` : `${Math.round(ms)} ms`

export const formatPercent = (share: number) => {
  const p = share * 100
  if (p > 0 && p < 1) return `${p.toFixed(1)}%`
  return `${Math.round(p)}%`
}

export const formatRpm = (rpm: number) => (rpm >= 10 || rpm === 0 ? String(Math.round(rpm)) : rpm.toFixed(1))
