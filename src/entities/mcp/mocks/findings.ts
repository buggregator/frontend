import type { McpFacts, McpFinding, McpFindingKind, McpFindings } from '../types'

// Every kind of problem, by the contract on #15127.
const AT = '2026-12-30T18:27:10.975Z'
const server = (name: string, transport: 'http' | 'stdio' = 'http') => ({ id: `srv-${name}`, name, project: 'default', transport })

const START: McpFacts['did_not_start'] = {
  exit_code: 1, signal: null, error: null, stderr: 'Error: connect ECONNREFUSED 127.0.0.1:5432\n    at x\n\nNode.js v22.11.0\n',
  end_seen: true, lived_ms: 325, starts: 2, failed_starts: 2
}
const FAILED: McpFacts['failed'] = {
  state: 'tool_error', code: null, explain: null, text: 'Payment failed', http_status: 200, source: 'agent', worked_call_id: null
}
const FACTS: McpFacts = {
  did_not_start: START,
  broke_down: { ...START, exit_code: null, signal: 'SIGSEGV', stderr: null, lived_ms: 126_000, starts: 5, failed_starts: 1 },
  no_answer: { running_ms: 12_000, stderr: 'waiting for the database' },
  stray_output: { lines: ['Connecting to database…'], line_count: 1 },
  unreachable: { text: 'dial tcp 127.0.0.1:18702: connect: connection refused', http_status: null },
  needs_key: { text: null, http_status: 401 },
  failed: FAILED,
  unknown_tool: { ...FAILED, state: 'protocol_error', code: -32602, explain: 'unknown_tool', text: 'Tool nope not found' },
  version: { ...FAILED, state: 'protocol_error', code: -32022, explain: 'unsupported_version', text: null },
  big_answer: { chars: 200_775, size: 230_654, largest_call_id: 'call-export', limit_chars: 50_000, limit_of: 'claude-code', client: 'claude-code' },
  slow: { slowest_ms: 9010, slowest_call_id: 'call-report-3', median_ms: 9007, slow_ms: 5000, calls_total: 12, progress: true },
  answered_twice: { calls_total: 12, chars: 45 },
  cancelled: { calls_total: 13, longest_ms: 1240 },
  queue: { in_a_row: 12, total_ms: 110_000, longest_ms: 9010 },
  wrong_argument: {
    argument: 'status', sent: 'paid', worked: 'PAID', sent_missing: false, worked_missing: false,
    schema: { type: 'string', description: 'Order status' }, runs: 4, worked_call_id: 'call-PAID'
  },
  same_again: { first_call_id: 'call-refund', first_at: '2026-12-30T18:26:01.847Z', destructive: true },
  costly_unused: { tokens_about: 656, size: 2624, server_tokens_about: 870, calls_of_server: 27, seen_at: AT }
}

/** One problem of a kind; `facts` go over those of the kind. */
export const mcpFinding = <K extends McpFindingKind>(
  kind: K, over: Partial<Omit<McpFinding, 'kind' | 'facts'>> = {}, facts: Partial<McpFacts[K]> = {}
) => ({
  key: `${kind}:srv`, kind, sure: true, level: 'err', server: server('shop'), method: 'tools/call', tool: 'sales_report', count: 1,
  first_at: AT, last_at: AT, call_id: null, calls: [], start_id: null, muted: false, ...over, facts: { ...FACTS[kind], ...facts }
}) as unknown as Extract<McpFinding, { kind: K }>

const ofCall = (id: string, tool: string, count = 1) => ({ call_id: id, calls: [id], tool, count })
const ofServer = (name: string) => ({ server: server(name, 'stdio'), method: null, tool: null, start_id: 'start-2' })

export const mcpFindingsMock: McpFindings = {
  data: [
    mcpFinding('did_not_start', { ...ofServer('stock'), count: 2 }),
    mcpFinding('stray_output', ofServer('stock')),
    mcpFinding('failed', { ...ofCall('call-pay', 'pay_order'), server: server('pay') }),
    mcpFinding('big_answer', { ...ofCall('call-export', 'export_orders'), level: 'warn' }),
    mcpFinding('slow', { ...ofCall('call-report-0', 'sales_report', 12), level: 'warn' }),
    mcpFinding('answered_twice', { ...ofCall('call-report-0', 'sales_report', 12), level: 'info' }),
    mcpFinding('cancelled', { ...ofCall('call-cancelled', 'sales_report'), level: 'info', muted: true }),
    mcpFinding('wrong_argument', { ...ofCall('call-paid', 'find_orders', 4), sure: false, level: 'warn' }),
    mcpFinding('queue', { ...ofCall('call-report-0', 'sales_report', 12), sure: false, level: 'warn' }),
    mcpFinding('costly_unused', { tool: 'refund_order', sure: false, level: 'info' })
  ],
  meta: { calls: 41, truncated: false, left_out: 0 }
}
