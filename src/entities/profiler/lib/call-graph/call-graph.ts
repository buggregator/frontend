import type { ProfilerCallGraph } from '../../types'

// The call graph as the server sends it, read for drawing.

export type GraphNode = {
  id: string
  // As it was called: «App\Money::create».
  name: string
  // Without its namespace, for a node of the graph.
  shortName: string
  cost: Record<string, number>
  // Of the whole profile, in the metric asked for.
  percents: number
  // Calls it made to itself, on a graph that collapses recursion.
  recursive: number
}

export type GraphCall = { source: string; target: string }

export type CallGraph = { nodes: GraphNode[]; calls: GraphCall[] }

// The server writes the count into the name: «fib (120x, 80 recursive)».
const COUNT = / \(\d+x(?:, (\d+) recursive)?\)$/

export const readCallGraph = (data: Pick<ProfilerCallGraph, 'nodes' | 'edges'>): CallGraph => {
  const calls = (data.edges ?? []).map(({ data: d }) => ({ source: String(d.source), target: String(d.target) }))
  const loops = new Set(calls.filter((c) => c.source === c.target).map((c) => c.source))

  const nodes = (data.nodes ?? []).map(({ data: d }) => {
    const id = String(d.id)
    const cost = (d.cost ?? {}) as Record<string, number>
    const full = String(d.name ?? '')
    const name = full.replace(COUNT, '')
    return {
      id,
      name,
      shortName: name.slice(name.lastIndexOf('\\') + 1) || name,
      cost,
      percents: (d.metrics as { percents?: number } | undefined)?.percents ?? 0,
      recursive: Number(COUNT.exec(full)?.[1] ?? 0) || (loops.has(id) ? cost.ct || 1 : 0)
    }
  })
  return { nodes, calls: calls.filter((c) => c.source !== c.target) }
}

/** From the start of the profile always into the call that costs most: ids, the first one is the start. */
export const longestPath = ({ nodes, calls }: CallGraph): string[] => {
  const called = new Set(calls.map((c) => c.target))
  const percents = new Map(nodes.map((n) => [n.id, n.percents]))
  const dearest = (ids: string[]) =>
    ids.reduce<string | undefined>((best, id) => (best === undefined || percents.get(id)! > percents.get(best)! ? id : best), undefined)

  const roots = nodes.filter((n) => !called.has(n.id)).map((n) => n.id)
  const path: string[] = []
  let current: string | undefined = dearest(roots) ?? nodes[0]?.id
  while (current !== undefined) {
    path.push(current)
    const from = current
    current = dearest(calls.filter((c) => c.source === from && !path.includes(c.target)).map((c) => c.target))
  }
  return path
}

export const callersOf = ({ nodes, calls }: CallGraph, id: string): GraphNode[] => {
  const ids = new Set(calls.filter((c) => c.target === id).map((c) => c.source))
  return nodes.filter((n) => ids.has(n.id))
}
