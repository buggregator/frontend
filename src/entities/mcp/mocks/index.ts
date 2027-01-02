import type {
  McpCall, McpCallDetail, McpClient, McpInside, McpInsideItem, McpRepeat, McpRun, McpServer, McpServerDetail, McpStart, McpStatus, McpTimeline,
  McpTimelineRow
} from '../types'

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

/** Whether the page may offer a call once more. */
export const mcpRepeat = ({ service, server }: McpCall, over: Partial<McpRepeat> = {}): McpRepeat => {
  const no = service ? 'service' : server.transport === 'stdio' ? 'program' : null
  return { can: !no, why_not: no, key: no ? 'none' : 'in_memory', destructive: null, arguments: 'whole', ...over }
}

export const mcpDetail = (call: McpCall, over: Partial<McpCallDetail> = {}): McpCallDetail => {
  const text = call.answer_start ?? ''
  return {
    call,
    repeat: mcpRepeat(call),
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

export const mcpServer = (over: Partial<McpServer> = {}): McpServer => ({
  id: 'srv-shop', name: 'shop', project: 'default', transport: 'http', source: 'api', target: 'http://127.0.0.1:18700/mcp',
  state: 'answers', last_seen: '2026-12-30T18:30:02.000Z', info: { title: 'shop', version: '0.3.0' }, protocol: '2026-07-28',
  tools: 4, calls: 27, clients: ['claude-code'], address: 'http://127.0.0.1:8000/mcp/shop', read_only: false, ...over
})
export const mcpStart = (over: Partial<McpStart> = {}): McpStart => ({
  id: 'start-2', state: 'did_not_start', client: 'claude-code', command: 'node broken.mjs', content: true,
  started_at: '2026-12-30T18:21:11.009Z', ended_at: '2026-12-30T18:21:11.334Z', lived_ms: 325, first_answer_ms: null,
  last_method: 'initialize', exit_code: 1, signal: null, error: null, dropped: 0,
  stderr: 'Error: connect ECONNREFUSED 127.0.0.1:5432\n    at TCPConnectWrap.afterConnect\n\nNode.js v22.11.0\n', stderr_size: 97,
  stray: ['Connecting to database…'], stray_count: 1, ...over
})
const stock = mcpServer({
  id: 'srv-stock', name: 'stock', transport: 'stdio', source: 'tap', target: 'node broken.mjs', state: 'did_not_start',
  info: { title: null, version: null }, protocol: null, tools: null, calls: 0, address: null
})
const files = mcpServer({
  id: 'srv-files', name: 'files', transport: 'stdio', source: 'tap', target: 'npx -y @modelcontextprotocol/server-filesystem /home/dev/shop/files',
  state: 'ended', info: { title: 'secure-filesystem-server', version: '2.6.0' }, tools: 18, calls: 9, address: null
})
const payServer = mcpServer({
  id: 'srv-pay', name: 'pay', source: 'config', target: 'http://127.0.0.1:18701/mcp?key=***', info: { title: 'pay', version: '1.0.0' },
  tools: 1, calls: 1, address: 'http://127.0.0.1:8000/mcp/pay', read_only: true
})
const fresh = mcpServer({
  id: 'srv-crm', name: 'crm', target: 'http://127.0.0.1:18702/mcp', state: 'never_called', last_seen: null,
  info: { title: null, version: null }, protocol: null, tools: null, calls: 0, clients: [], address: 'http://127.0.0.1:8000/mcp/crm'
})
export const mcpServersMock: McpServer[] = [fresh, files, payServer, mcpServer(), stock]

/** GET /api/mcp/servers/{id} for every server of the list. */
export const mcpServerMock = (id: string): McpServerDetail | null => {
  const server = mcpServersMock.find((s) => s.id === id)
  if (!server) return null
  const base: McpServerDetail = { ...server, instructions: null, capabilities: null, counts: { resources: null, prompts: null }, starts: [] }
  if (server === stock) {
    return {
      ...base,
      starts: [
        mcpStart(),
        mcpStart({ id: 'start-1', started_at: '2026-12-30T18:21:10.300Z', lived_ms: 330, last_method: 'server/discover', stray: [], stray_count: 0 })
      ]
    }
  }
  if (server === files) {
    return {
      ...base,
      starts: [mcpStart({
        id: 'start-files', state: 'ended', command: server.target, lived_ms: 126_000, first_answer_ms: 410, last_method: 'tools/call',
        exit_code: 0, stderr: 'Secure MCP Filesystem Server running on stdio\n', stderr_size: 46, stray: [], stray_count: 0
      })]
    }
  }
  return server.name === 'shop'
    ? { ...base, instructions: 'Orders of a small shop. Dates and money are in EUR and UTC.', counts: { resources: 1, prompts: 1 } }
    : base
}

const bank: McpInsideItem = {
  kind: 'http', type: 'http-dump', id: 'ev-bank', title: 'POST /mock/bank/charge', is_error: true, word: '404',
  offset_ms: 6, duration_ms: 2, depth: 1, tie: 'trace'
}
const thrown: McpInsideItem = {
  kind: 'exception', type: 'sentry', id: 'ev-error', title: 'Error: Bank answered 404 for order 77', is_error: true, word: null,
  offset_ms: 8, duration_ms: null, depth: 2, tie: 'trace'
}
export const mcpInsideMock: McpInside = {
  tie: 'trace', trace_id: 'bde0f722508cb15a5e919a9f1c1bbdca', items: [bank, thrown], other_calls_at_once: 0, truncated: false
}
export const mcpGuessMock: McpInside = {
  ...mcpInsideMock, tie: 'time', other_calls_at_once: 1,
  items: mcpInsideMock.items.map((item) => ({ ...item, tie: 'time', depth: 1 }))
}
export const mcpNothingInside: McpInside = { tie: null, trace_id: null, items: [], other_calls_at_once: 0, truncated: false }

const timelineRow = (over: Partial<McpTimelineRow>): McpTimelineRow => ({
  id: '', parent: null, kind: 'call', title: '', sub: null, start_ms: 0, duration_ms: 5, is_error: false, word: null, tie: null,
  call_id: null, event: null, ...over
})
const payRows = (tie: 'trace' | 'time'): McpTimelineRow[] => [
  timelineRow({ id: 'call:call-PAID', title: 'find_orders', sub: 'shop', start_ms: 0, duration_ms: 5, call_id: 'call-PAID' }),
  timelineRow({ id: 'call:call-pay', title: 'pay_order', sub: 'pay', start_ms: 2950, duration_ms: 16, is_error: true, word: 'failed', call_id: 'call-pay' }),
  timelineRow({
    id: 'in:ev-bank', parent: 'call:call-pay', kind: 'inside', title: bank.title, start_ms: 2956, duration_ms: 2, is_error: true,
    word: '404', tie, event: { type: 'http-dump', id: 'ev-bank' }
  }),
  timelineRow({
    id: 'in:ev-error', parent: tie === 'trace' ? 'in:ev-bank' : 'call:call-pay', kind: 'error', title: thrown.title, start_ms: 2958,
    duration_ms: 0, is_error: true, tie, event: { type: 'sentry', id: 'ev-error' }
  })
]
const modelRow = (id: string, over: Partial<McpTimelineRow>): McpTimelineRow => timelineRow({
  id: `model:${id}`, kind: 'model', title: 'claude-opus-5-6', sub: 'anthropic', model: 'claude-opus-5-6', genai_call_id: id,
  tokens: { in: 21400, cached: 21000, out: 120 }, ...over
})
/** The same run when the model was seen: by = 'guess' for a model that only counts its calls. */
export const mcpModelTimelineMock = (by: 'id' | 'guess' = 'id'): McpTimeline => {
  const asked: Record<string, string> = { 'call:call-PAID': 'model:m1', 'call:call-pay': 'model:m2' }
  const calls = payRows('trace').map((row) => ({
    ...row, start_ms: row.start_ms + 2000, asked_by: asked[row.id] ? { row: asked[row.id], tie: by } : null
  }))
  const rows = [
    modelRow('m1', { start_ms: 0, duration_ms: 1900 }),
    calls[0],
    modelRow('m2', { start_ms: 2100, duration_ms: 2700, tokens: { in: 21900, cached: null, out: 96 } }),
    ...calls.slice(1),
    modelRow('m3', { start_ms: 5000, duration_ms: 400, is_error: true, word: '529', tokens: null }),
    modelRow('m4', { start_ms: 5500, duration_ms: 2100 })
  ]
  const run = { ...mcpRunsMock[1], by: 'model', title: 'Pay order 77 and tell me how it went', chat_id: 'm1', duration_ms: 7600 } as const
  return { run, total_ms: 7600, model: 'proxy', model_why_not: null, rows, truncated: false }
}
/** GET /api/mcp/runs/{id}/timeline: the run of the payment with what was inside, the others with their calls alone. */
export const mcpTimelineMock = (id: string, tie: 'trace' | 'time' = 'trace'): McpTimeline | null => {
  const run = mcpRunsMock.find((r) => r.id === id)
  if (!run) return null
  const start = Date.parse(run.started_at)
  const rows = id === 'run-pay'
    ? payRows(tie)
    : [...run.calls].reverse().map((call) => timelineRow({
        id: `call:${call.id}`, title: call.name, sub: call.server.name, start_ms: Date.parse(call.started_at) - start, duration_ms: call.duration_ms,
        is_error: /error|lost/.test(call.state), word: /error|lost/.test(call.state) ? 'failed' : call.state === 'ok' ? null : call.state, call_id: call.id
      }))
  const total = Math.max(run.duration_ms, ...rows.map((row) => row.start_ms + (row.duration_ms ?? 0)))
  return { run, total_ms: id === 'run-pay' ? 5100 : total, model: 'none', rows, truncated: false }
}
export * from './findings'
export * from './lists'
