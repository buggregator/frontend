import Dagre from '@dagrejs/dagre'
import type { Edge, Node } from '@vue-flow/core'
import type { CallGraph, GraphNode } from '../call-graph'

export type CallGraphNode = Node<GraphNode>

export const NODE_WIDTH = 210
export const NODE_HEIGHT = 56

/** Edge type of a call back up the graph, to a caller of the caller in a cycle, drawn beside the nodes. */
export const BACK_EDGE = 'backEdge'

/** How far the curve of a call back up is pulled out of the right sides of its nodes. */
const BACK_PULL = 60

type Box = { x: number; y: number; width: number; height: number }

/**
 * A curve from the top of a node, off its middle where the calls down come in, up to the right side of a node above
 * it. Joining the bottom of the node to the top of the other, as the calls down do, it would run across both nodes
 * and over the call down between them; out of the side, across the nodes beside it.
 */
export function backEdgePath(from: Box, to: Box): string {
  const x = from.x + from.width * 0.8
  const right = to.x + to.width
  const middle = to.y + to.height / 2
  return `M ${x} ${from.y} C ${x} ${from.y - BACK_PULL}, ${right + BACK_PULL} ${middle}, ${right} ${middle}`
}

/** Where each function stands: calls go down. */
export function mapToVueFlow({ nodes, calls }: CallGraph): { nodes: CallGraphNode[]; edges: Edge[] } {
  const g = new Dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}))
  g.setGraph({ rankdir: 'TB', nodesep: 24, edgesep: 10, ranksep: 44 })
  for (const node of nodes) g.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT })
  for (const { source, target } of calls) g.setEdge(source, target)
  Dagre.layout(g)

  const top = (id: string) => g.node(id)?.y ?? 0
  return {
    nodes: nodes.map((node) => {
      const { x, y } = g.node(node.id)
      return {
        id: node.id,
        type: 'callGraphNode',
        position: { x: x - NODE_WIDTH / 2, y: y - NODE_HEIGHT / 2 },
        data: node
      }
    }),
    // A cycle has a call back up the graph: Dagre breaks it, and places its target above its source
    edges: calls.map(({ source, target }) => ({
      id: `e-${source}-${target}`,
      source,
      target,
      ...(top(target) < top(source) ? { type: BACK_EDGE } : {})
    }))
  }
}
