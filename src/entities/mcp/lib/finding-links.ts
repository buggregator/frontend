import type { RouteLocationRaw } from 'vue-router'
import { RouteName } from '@/shared/types'
import type { McpFinding } from '../finding-types'

type Link = { label: string; to: RouteLocationRaw }

const callTo = (call: string) => ({ name: RouteName.McpCalls, query: { call } })

// Which of its calls says most.
const shownCall = (finding: McpFinding) => {
  if (finding.kind === 'slow') return finding.facts.slowest_call_id
  if (finding.kind === 'big_answer') return finding.facts.largest_call_id
  return finding.call_id
}
const STATES: Partial<Record<McpFinding['kind'], 'failed' | 'slow'>> = {
  failed: 'failed', unknown_tool: 'failed', version: 'failed', wrong_argument: 'failed', slow: 'slow'
}

// The call, beside the others of its tool when there are several.
const callsTo = (finding: McpFinding, call: string): Link => {
  const { count, tool, server, kind } = finding
  if (count < 2 || !tool) return { label: 'Open the call', to: callTo(call) }
  const state = STATES[kind]
  return {
    label: 'Open the calls',
    to: { name: RouteName.McpCalls, query: { call, server: server.name, q: tool, ...(state && { state }) } }
  }
}

/** Where the proof of a problem is: the calls, the start of a program, the tool. */
export const findingProof = (finding: McpFinding): Link => {
  const { server, start_id: start, tool } = finding
  const call = shownCall(finding)
  if (call) return callsTo(finding, call)
  if (finding.kind === 'costly_unused' && tool) {
    return { label: 'Open the tool', to: { name: RouteName.McpTools, query: { server: server.id, name: tool } } }
  }
  return {
    label: start ? 'Open the start' : 'Open the server',
    to: { name: RouteName.McpServers, query: { server: server.id, ...(start && { start }) } }
  }
}

/** The call to hold beside it: the one that went well. */
export const findingOther = ({ kind, facts }: McpFinding): Link | null => {
  if (kind === 'same_again') return { label: 'Open the first one', to: callTo(facts.first_call_id) }
  const worked = 'worked_call_id' in facts && facts.worked_call_id
  return worked ? { label: 'Open the one that worked', to: callTo(worked) } : null
}
