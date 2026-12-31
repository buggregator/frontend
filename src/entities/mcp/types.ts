// The answers of /api/mcp (design #14759, section 2). Times are RFC 3339,
// durations milliseconds; a field that does not apply is null.

export type McpCallState =
  | 'running'
  | 'waiting'
  | 'listening'
  | 'ok'
  | 'tool_error'
  | 'protocol_error'
  | 'cancelled'
  | 'lost'

export type McpClient = { name: string; title: string | null; version: string | null }
export type McpProgress = { done: number; total: number | null; message: string | null }

export type McpCall = {
  id: string
  run_id: string
  project: string
  server: { id: string; name: string; transport: 'http' | 'sse' | 'stdio' }
  method: string
  // A tool, the address of a resource, or a prompt.
  name: string
  source: 'agent' | 'repeat' | 'mock'
  // Greetings, lists, subscriptions: no work of the agent.
  service: boolean
  state: McpCallState
  error: { code: number | null; text: string | null } | null
  http_status: number | null
  started_at: string
  // Without the time a person was asked.
  duration_ms: number | null
  bytes_in: number
  bytes_out: number | null
  // Requests of the protocol behind this one call.
  rounds: number
  progress: McpProgress | null
  // At most 500 characters of each; null when contents are not kept.
  args_start: string | null
  answer_start: string | null
  changed: { rule_id: string; name: string; what: string; text: string } | null
  content: boolean
}

export type McpRunInfo = {
  id: string
  title: string
  // How its calls were found to belong together; `time` is a guess.
  by: 'model' | 'trace' | 'time'
  client: McpClient | null
  project: string
  started_at: string
  duration_ms: number
  calls_total: number
  failed: number
  servers: string[]
  trace_id: string | null
  chat_id: string | null
}
// Newest first; `calls_more` are not here.
export type McpRun = McpRunInfo & { calls: McpCall[]; calls_more: number }

export type McpQuestion = {
  key: string
  text: string
  schema: unknown
  asked_after_ms: number | null
  // accept, decline, cancel; null while the person thinks.
  action: string | null
  reply: unknown
}

export type McpExplainKey =
  | 'unknown_tool'
  | 'invalid_params'
  | 'header_mismatch'
  | 'missing_capability'
  | 'unsupported_version'
  | 'method_not_found'
  | 'other'

export type McpAnswer = {
  // Cut at 64 KB; the rest comes with GET …/answer.
  text: string | null
  structured: unknown
  blocks: { type: string; size: number }[]
  size: number
  chars: number
  tokens_about: number
  // Longer than what is stored.
  truncated: boolean
  // The same as text and as a structure.
  twice: boolean
}

export type McpLogLine = { at_ms: number; level: string; logger: string | null; text: string }

export type McpCallDetail = {
  call: McpCall
  request: { arguments: unknown; size: number; truncated: boolean; hidden: string[] }
  answer: McpAnswer | null
  questions: McpQuestion[]
  progress: ({ at_ms: number } & McpProgress)[]
  log: McpLogLine[]
  headers: Record<string, string> | null
  client: McpClient | null
  protocol: string | null
  trace: { id: string | null; by: 'agent' | 'buggregator' | null }
  tool_use_id: string | null
  explain: { code: number; key: McpExplainKey } | null
  // The next good call of the same tool in the run.
  next_ok: { id: string; arguments: unknown } | null
}

export type McpStatus = {
  enabled: boolean
  content: 'keep' | 'names'
  calls: number
  servers: number
  // Messages that were passed on but not written down.
  dropped: number
  last_call_at: string | null
  slow_ms: number
  base_url: string
}
