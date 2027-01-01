import { normalizeEvent } from '@/shared/lib/normalize-event'
import { EventTypes, RouteName, type EventSummary, type NormalizedEvent, type ServerEvent } from '@/shared/types'
import type { McpPayload } from '../types'

const STATES: Record<string, string> = {
  tool_error: 'tool error',
  protocol_error: 'protocol error',
  lost: 'connection lost',
  did_not_start: 'did not start'
}
const stateOf = ({ state }: McpPayload) => STATES[state] ?? state

const agentOf = ({ client }: McpPayload) =>
  (typeof client === 'string' ? client : client?.title || client?.name) ?? ''

const line = (payload: McpPayload) => {
  const agent = agentOf(payload)
  if (payload.kind === 'start') {
    const { exit_code: code, signal, starts, starts_failed: failed } = payload
    return [
      signal ? `ended by ${signal}` : code !== null && `exit code ${code}`,
      starts > 1 && `${failed} of ${starts} starts failed`,
      agent
    ]
  }
  return [
    agent ? `${agent} to ${payload.server}` : payload.server,
    payload.calls_total > 1 && `${payload.failed} of ${payload.calls_total} calls failed`
  ]
}

/** What the card, the row and the page of a failure say. */
export const mcpSummary = (payload: McpPayload): EventSummary => {
  const name = payload.kind === 'start' ? payload.server : payload.tool
  return {
    kind: 'MCP',
    title: payload.text ? `${name}: ${payload.text}` : `${name}: ${stateOf(payload)}`,
    line: line(payload).filter(Boolean).join(', '),
    state: stateOf(payload),
    tone: 'err'
  }
}

/** Where the whole of it is: the call, or the server that did not start. */
export const mcpEventLink = (payload: McpPayload) =>
  payload.kind === 'start'
    ? { name: RouteName.McpServers, query: { server: payload.server_id } }
    : { name: RouteName.McpCalls, query: { call: payload.call_id } }

export const normalizeMcpEvent = (event: ServerEvent<McpPayload>): NormalizedEvent<McpPayload> =>
  normalizeEvent(event, { type: EventTypes.Mcp, labels: [stateOf(event.payload)] })
