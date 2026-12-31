import type { McpCall } from '../types'
import { isFailed, isOpen } from './call-words'

export type CallLine =
  | { key: string; call: McpCall; fold?: undefined }
  | { key: string; fold: { name: string; calls: McpCall[]; duration: number }; call?: undefined }

const FOLD_FROM = 4

const isQuiet = (call: McpCall) => !isFailed(call) && !isOpen(call)
const isSame = (a: McpCall, b: McpCall) => a.name === b.name && a.method === b.method && a.server.id === b.server.id

/** Equal calls one after another are one row; a failed one always stands alone. */
export const foldCalls = (calls: McpCall[]): CallLine[] => {
  const groups: McpCall[][] = []
  for (const call of calls) {
    const last = groups.at(-1)
    if (last && isQuiet(call) && isQuiet(last[0]) && isSame(call, last[0])) last.push(call)
    else groups.push([call])
  }
  return groups.flatMap((group): CallLine[] => {
    if (group.length < FOLD_FROM) return group.map((call) => ({ key: call.id, call }))
    const duration = group.reduce((sum, { duration_ms: ms }) => sum + (ms ?? 0), 0)
    // By its oldest call: new ones come on top, and an open fold stays open.
    return [{ key: `fold:${group.at(-1)!.id}`, fold: { name: group[0].name, calls: group, duration } }]
  })
}
