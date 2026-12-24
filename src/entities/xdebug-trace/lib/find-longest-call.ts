import type { XdebugTraceNode, XdebugTraceSummary } from '../types'
import type { SearchTrace } from './use-trace-search'

type Timed = Pick<XdebugTraceNode, 'func' | 'incl'>

// The server scans the whole trace for each page.
export const MAX_PAGES = 20

const longest = <T extends Timed>(calls: T[], func: string) =>
  calls.filter((call) => call.func === func).reduce<T | null>((a, b) => (a && a.incl >= b.incl ? a : b), null)

/** The longest call of a function, with the way to it. Null: the trace has none. */
export const findLongestCall = async (func: string, summary: XdebugTraceSummary | null, find: SearchTrace) => {
  // The slowest calls are of the whole trace: the first of this function is
  // its longest. A search from its offset gives that call first.
  const known = longest(summary?.slowest ?? [], func)
  if (known) {
    const hit = (await find(func, known.offset)).nodes.find((node) => node.offset === known.offset)
    if (hit) return hit
  }

  let best: XdebugTraceNode | null = null
  let from: number | undefined
  for (let i = 0; i < MAX_PAGES; i++) {
    const { nodes, next } = await find(func, from)
    best = longest(best ? [best, ...nodes] : nodes, func)
    if (next === null) break
    from = next
  }
  return best
}
