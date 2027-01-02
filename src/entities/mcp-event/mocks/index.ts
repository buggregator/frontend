import { EventTypes, type ServerEvent } from '@/shared/types'
import type { McpPayload } from '../types'

const event = (uuid: string, payload: McpPayload): ServerEvent<McpPayload> => ({
  uuid, type: EventTypes.Mcp, payload, project: 'default', timestamp: 1798655230.975
})

export const mcpRunEventMock = event('0193d1f0-7a01-7000-8000-000000000001', {
  kind: 'run', run_id: 'run-pay', call_id: 'call-pay', server: 'pay', tool: 'pay_order', state: 'tool_error', code: null,
  text: 'Payment failed', client: { name: 'claude-code', title: 'Claude Code', version: '2.1.358' }, failed: 2, calls_total: 6
})
export const mcpStartEventMock = event('0193d1f0-7a01-7000-8000-000000000002', {
  kind: 'start', server_id: 'srv-stock', server: 'stock', state: 'did_not_start', client: 'claude-code', exit_code: 1, signal: null,
  text: 'Error: connect ECONNREFUSED 127.0.0.1:5432', starts: 2, starts_failed: 2
})
