import type { McpCall, McpRun, McpRunInfo } from '../types'

const lastAt = (run: McpRunInfo) => Date.parse(run.started_at) + run.duration_ms
const byStart = (a: McpCall, b: McpCall) => Date.parse(b.started_at) - Date.parse(a.started_at)

/** The list with a call that came live: put into its run or replaced there, the last active run first. */
export const putCall = (runs: McpRun[], call: McpCall, run: McpRunInfo): McpRun[] => {
  if (call.service) return runs
  const known = runs.find(({ id }) => id === run.id)
  const held = known?.calls ?? []
  const rest = held.filter(({ id }) => id !== call.id)
  const oldest = held.at(-1)
  // It belongs to the part of the run that is not loaded.
  const isBeyond =
    rest.length === held.length && !!known?.calls_more && !!oldest && byStart(oldest, call) < 0
  const calls = isBeyond ? held : [call, ...rest].sort(byStart)
  const next = { ...run, calls, calls_more: Math.max(0, run.calls_total - calls.length) }
  return [next, ...runs.filter(({ id }) => id !== run.id)].sort((a, b) => lastAt(b) - lastAt(a))
}
