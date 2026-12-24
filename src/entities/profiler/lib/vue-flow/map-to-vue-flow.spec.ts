import { describe, expect, it } from 'vitest'
import { BACK_EDGE, backEdgePath, mapToVueFlow } from './map-to-vue-flow'

const node = (id: string) => ({ id, name: id, shortName: id, cost: {}, percents: 100, recursive: 0 })
const call = (source: string, target: string) => ({ source, target })

describe('mapToVueFlow', () => {
  it('draws the call back up a cycle beside the nodes, the calls down between them', () => {
    // main calls fib, fib calls log, and log calls fib again
    const { nodes, edges } = mapToVueFlow({
      nodes: ['main', 'fib', 'log'].map(node),
      calls: [call('main', 'fib'), call('fib', 'log'), call('log', 'fib')]
    })
    const y = (id: string) => nodes.find((n) => n.id === id)!.position.y

    expect(y('main')).toBeLessThan(y('fib'))
    expect(y('fib')).toBeLessThan(y('log'))
    expect(edges.map((e) => [e.id, e.type])).toEqual([
      ['e-main-fib', undefined],
      ['e-fib-log', undefined],
      ['e-log-fib', BACK_EDGE]
    ])
  })
})

describe('backEdgePath', () => {
  it('leaves the top of the lower node off its middle and comes into the right side of the upper one', () => {
    const lower = { x: 0, y: 200, width: 100, height: 40 }
    const upper = { x: 50, y: 0, width: 200, height: 60 }
    expect(backEdgePath(lower, upper)).toBe('M 80 200 C 80 140, 310 30, 250 30')
  })
})
