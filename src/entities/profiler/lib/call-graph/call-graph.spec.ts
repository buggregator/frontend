import { describe, expect, it } from 'vitest'
import { callersOf, longestPath, readCallGraph } from './call-graph'

const node = (id: string, percents: number, name = id, ct = 1) => ({ data: { id, name, cost: { ct }, metrics: { cost: 0, percents } } })
const edge = (source: string, target: string) => ({ data: { source, target, label: '', color: '' } })

describe('readCallGraph', () => {
  it('takes the count out of the name, and the namespace out of the short one', () => {
    const { nodes } = readCallGraph({ nodes: [node('a', 50, 'App\\Money::create (4015x)', 4015)], edges: [] })
    expect(nodes[0]).toMatchObject({ name: 'App\\Money::create', shortName: 'Money::create', recursive: 0 })
  })

  it('knows a function that calls itself; the call is no line of the graph', () => {
    const graph = readCallGraph({
      nodes: [node('fib', 90, 'fib (120x, 80 recursive)', 120), node('old', 5, 'old (7x)', 7)],
      edges: [edge('fib', 'fib'), edge('fib', 'old'), edge('old', 'old')]
    })
    expect(graph.nodes.map((n) => n.recursive)).toEqual([80, 7])
    expect(graph.calls).toEqual([{ source: 'fib', target: 'old' }])
  })
})

describe('longestPath', () => {
  it('goes into the dearest call each time and stops in a cycle', () => {
    const graph = readCallGraph({
      nodes: [node('main', 100), node('row', 99), node('log', 3), node('format', 80), node('lines', 10)],
      edges: [edge('main', 'log'), edge('main', 'row'), edge('row', 'lines'), edge('row', 'format'), edge('format', 'row')]
    })
    expect(longestPath(graph)).toEqual(['main', 'row', 'format'])
    expect(callersOf(graph, 'row').map((n) => n.id)).toEqual(['main', 'format'])
  })

  // A function whose caller is under the limit is drawn without a caller.
  it('starts from the dearest of the functions without a caller, wherever it stands', () => {
    const graph = readCallGraph({
      nodes: [node('pass', 0.5), node('check', 0.4), node('main', 100), node('render', 90), node('resolve', 0.2)],
      edges: [edge('pass', 'check'), edge('main', 'render')]
    })
    expect(longestPath(graph)).toEqual(['main', 'render'])
  })

  it('has nothing to say about an empty graph', () => {
    expect(longestPath({ nodes: [], calls: [] })).toEqual([])
  })
})
