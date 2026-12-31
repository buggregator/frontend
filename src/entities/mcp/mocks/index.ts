import type { McpCall, McpCallDetail, McpClient, McpRun, McpStatus } from '../types'

// Answers of the contract (design #14759), filled with the talk recorded in the
// trial of 30 December 2026: Claude Code and a small shop.
export const claude: McpClient = { name: 'claude-code', title: 'Claude Code', version: '2.1.358' }
export const script: McpClient = { name: 'check-script', title: null, version: '1.0.0' }

const DAY = '2026-12-30T'
let n = 0
export const mcpCall = (over: Partial<McpCall> = {}): McpCall => {
  n += 1
  return {
    id: `call-${n}`,
    run_id: 'run-orders',
    project: 'default',
    server: { id: 'srv-shop', name: 'shop', transport: 'http' },
    method: 'tools/call',
    name: 'find_orders',
    source: 'agent',
    service: false,
    state: 'ok',
    error: null,
    http_status: 200,
    started_at: `${DAY}18:23:55.767Z`,
    duration_ms: 5,
    bytes_in: 564,
    bytes_out: 781,
    rounds: 1,
    progress: null,
    args_start: '{"status":"PAID","limit":2}',
    answer_start: '[{"id":1000,"customer":"Anna Petrova"',
    changed: null,
    content: true,
    ...over
  }
}
const pay = { id: 'srv-pay', name: 'pay', transport: 'http' } as const

export const mcpRun = (over: Partial<McpRun> = {}): McpRun => {
  const calls = over.calls ?? [mcpCall()]
  return {
    id: 'run-orders',
    title: 'find_orders, sales_report, export_orders',
    by: 'time',
    client: claude,
    project: 'default',
    started_at: calls.at(-1)?.started_at ?? `${DAY}18:23:55.767Z`,
    duration_ms: 36042,
    calls_total: calls.length,
    failed: calls.filter(({ state }) => state.endsWith('_error') || state === 'lost').length,
    servers: [...new Set(calls.map(({ server }) => server.name))],
    trace_id: null,
    chat_id: null,
    calls_more: 0,
    ...over,
    calls
  }
}

export const failedCall = mcpCall({
  id: 'call-paid',
  state: 'tool_error',
  error: { code: null, text: 'Invalid input' },
  started_at: `${DAY}18:23:55.767Z`,
  duration_ms: 3,
  bytes_out: 208,
  args_start: '{"status":"paid","limit":2}',
  answer_start: 'Invalid input'
})
export const goodCall = mcpCall({ id: 'call-PAID', started_at: `${DAY}18:24:20.116Z` })
export const longCall = mcpCall({
  id: 'call-export',
  name: 'export_orders',
  started_at: `${DAY}18:24:24.761Z`,
  duration_ms: 6,
  bytes_in: 541,
  bytes_out: 230654,
  args_start: '{}'
})
export const runningCall = mcpCall({
  id: 'call-running',
  run_id: 'run-now',
  name: 'sales_report',
  state: 'running',
  started_at: `${DAY}18:30:02.000Z`,
  duration_ms: null,
  bytes_in: 557,
  bytes_out: null,
  progress: { done: 3, total: 6, message: 'week 3' },
  args_start: '{"month":"2026-03"}',
  answer_start: null
})
export const askedCall = mcpCall({
  id: 'call-refund',
  run_id: 'run-script',
  name: 'refund_order',
  started_at: `${DAY}18:26:01.847Z`,
  duration_ms: 12,
  bytes_in: 333,
  bytes_out: 416,
  rounds: 2,
  args_start: '{"id":1004}',
  answer_start: 'Refunded order 1004'
})
export const unknownToolCall = mcpCall({
  id: 'call-nope',
  run_id: 'run-script',
  name: 'nope',
  state: 'protocol_error',
  error: { code: -32602, text: 'Tool nope not found' },
  started_at: `${DAY}18:26:01.838Z`,
  bytes_in: 315,
  bytes_out: 80,
  args_start: '{}',
  answer_start: null
})
export const cancelledCall = mcpCall({
  id: 'call-cancelled',
  run_id: 'run-script',
  name: 'sales_report',
  state: 'cancelled',
  started_at: `${DAY}18:26:03.100Z`,
  duration_ms: 1240,
  bytes_out: null,
  args_start: '{"month":"2026-02"}',
  answer_start: null
})
export const payCall = mcpCall({
  id: 'call-pay',
  run_id: 'run-pay',
  server: pay,
  name: 'pay_order',
  state: 'tool_error',
  error: { code: null, text: 'Payment failed' },
  started_at: `${DAY}18:27:10.975Z`,
  duration_ms: 16,
  args_start: '{"id":77}',
  answer_start: 'Payment failed'
})
const reports = Array.from({ length: 12 }, (_, i) =>
  mcpCall({
    id: `call-report-${i}`,
    name: 'sales_report',
    started_at: new Date(Date.parse(`${DAY}18:24:15.000Z`) - i * 1000).toISOString(),
    duration_ms: 9007,
    bytes_in: 557,
    bytes_out: 231,
    args_start: `{"month":"2026-${String(12 - i).padStart(2, '0')}"}`
  })
)

export const mcpRunsMock: McpRun[] = [
  mcpRun({
    id: 'run-now', title: 'sales_report', by: 'time', calls: [runningCall], duration_ms: 4000
  }),
  mcpRun({ id: 'run-pay', title: 'pay_order', by: 'trace', calls: [payCall], duration_ms: 16 }),
  mcpRun({
    id: 'run-script',
    title: 'sales_report, refund_order, nope',
    client: script,
    calls: [cancelledCall, askedCall, unknownToolCall],
    duration_ms: 2500
  }),
  mcpRun({ calls: [longCall, goodCall, ...reports, failedCall] })
]

export const mcpServiceMock: McpCall[] = [
  mcpCall({
    id: 'svc-listen', service: true, method: 'subscriptions/listen', name: '', state: 'listening',
    duration_ms: null, bytes_out: null, args_start: null, answer_start: null
  }),
  mcpCall({ id: 'svc-tools', service: true, method: 'tools/list', name: '', args_start: null }),
  mcpCall({ id: 'svc-discover', service: true, method: 'server/discover', name: '', args_start: null })
]

export const mcpStatusMock: McpStatus = {
  enabled: true,
  content: 'keep',
  calls: 41,
  servers: 5,
  dropped: 0,
  last_call_at: '2026-12-30T18:30:02.000Z',
  slow_ms: 5000,
  base_url: 'http://127.0.0.1:8000/mcp/'
}

export const mcpDetail = (call: McpCall, over: Partial<McpCallDetail> = {}): McpCallDetail => {
  const text = call.answer_start ?? ''
  return {
    call,
    request: {
      arguments: call.args_start ? JSON.parse(call.args_start) : null,
      size: call.bytes_in,
      truncated: false,
      hidden: ['headers.Authorization']
    },
    answer: call.bytes_out === null ? null : {
      text, structured: null, blocks: [{ type: 'text', size: text.length }], size: text.length,
      chars: text.length, tokens_about: Math.ceil(text.length / 4), truncated: false, twice: false
    },
    questions: [],
    progress: [],
    log: [],
    headers: { Authorization: '***', 'Mcp-Name': call.name },
    client: claude,
    protocol: '2026-07-28',
    trace: { id: null, by: null },
    tool_use_id: 'toolu_01P4kP5AwizPJUhEKfhPXjjw',
    explain: null,
    next_ok: null,
    ...over
  }
}

const order = (id: number) => ({
  id, customer: 'Anna Petrova', total: 20 + id, currency: 'EUR', status: 'PAID', created: '2026-01-01',
  note: 'Leave the parcel at the reception desk, call before delivery.'
})
const orders = JSON.stringify([order(1000), order(1004)])
const longText = JSON.stringify(Array.from({ length: 900 }, (_, i) => order(1000 + i)), null, 2)

/** GET /api/mcp/calls/{id} for every call of the list. */
export const mcpDetailMock = (id: string): McpCallDetail | null => {
  const call = [...mcpRunsMock.flatMap(({ calls }) => calls), ...mcpServiceMock].find((c) => c.id === id)
  if (!call) return null
  const base = mcpDetail(call)
  const answer = base.answer
  const textAnswer = (text: string) => answer && {
    ...answer, text, size: text.length, chars: text.length, tokens_about: Math.ceil(text.length / 4)
  }
  if (call === failedCall) return { ...base, next_ok: { id: goodCall.id, arguments: { status: 'PAID', limit: 2 } } }
  if (call === goodCall) return { ...base, answer: textAnswer(orders) }
  if (call === longCall) return { ...base, answer: { ...textAnswer(longText)!, text: longText.slice(0, 65536) } }
  if (call === unknownToolCall) {
    return { ...base, client: script, tool_use_id: null, explain: { code: -32602, key: 'unknown_tool' } }
  }
  if (call === cancelledCall) return { ...base, client: script, tool_use_id: null }
  if (call === runningCall) {
    return {
      ...base,
      log: [{ at_ms: 12, level: 'info', logger: 'reports', text: 'Reading orders of 2026-03' }],
      progress: [1, 2, 3].map((done) => ({ at_ms: done * 1501, done, total: 6, message: `week ${done}` }))
    }
  }
  if (call === askedCall) {
    return {
      ...base,
      client: script,
      tool_use_id: null,
      questions: [{
        key: 'confirm', text: 'Refund order 1004?', schema: {}, asked_after_ms: 8, action: 'accept', reply: { sure: true }
      }]
    }
  }
  if (call.name === 'sales_report') {
    return { ...base, answer: { ...textAnswer('{"month":"2026-03","orders":75,"total":19470}')!, twice: true } }
  }
  return base
}
