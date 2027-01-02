// The answers of /api/mcp (design #14759, section 2). Times are RFC 3339,
// durations milliseconds; a field that does not apply is null.

import type { McpCan } from './list-types'

export * from './finding-types'
export * from './list-types'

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
  // form, repeat: a person, from these pages. buggregator: service messages of ours.
  source: 'agent' | 'form' | 'repeat' | 'buggregator' | 'mock'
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
  // How its calls were found to belong together; `time` is a guess. person: calls made from these pages.
  by: 'model' | 'trace' | 'time' | 'person'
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

// Whether a person may make this call again, and with what.
export type McpRepeat = McpCan & {
  // As the server marks the tool now; null: it does not say.
  destructive: boolean | null
  // hidden: some values are ***. cut: too long to be kept whole. none: contents are not kept.
  arguments: 'whole' | 'hidden' | 'cut' | 'none'
}

export type McpCallDetail = {
  call: McpCall
  // Absent on a server that cannot call.
  repeat?: McpRepeat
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
  // Of agents. Beside them those of persons; absent on a server that cannot call.
  calls: number
  person_calls?: number
  servers: number
  // Messages that were passed on but not written down.
  dropped: number
  last_call_at: string | null
  slow_ms: number
  base_url: string
}

// What was last seen of a server, not a check of it.
export type McpServerState =
  | 'never_called'
  | 'answers'
  | 'unreachable'
  | 'needs_key'
  | 'running'
  | 'did_not_start'
  | 'ended'

export type McpServer = {
  id: string
  name: string
  project: string
  transport: 'http' | 'sse' | 'stdio'
  // config: the configuration file. api: added on the page. tap: a program behind mcp-tap.
  source: 'config' | 'api' | 'tap'
  // Its address or command, secrets as ***.
  target: string
  state: McpServerState
  last_seen: string | null
  info: { title: string | null; version: string | null }
  protocol: string | null
  // null: no agent asked for the list, or it came in pages.
  tools: number | null
  calls: number
  person_calls?: number
  // The agents seen, by the names they give.
  clients: string[]
  // Where agents reach it through Buggregator. null: a program, or no longer configured.
  address: string | null
  read_only: boolean
}

// One run of a server that is a program.
export type McpStart = {
  id: string
  state: 'running' | 'answers' | 'did_not_start' | 'ended'
  client: string | null
  command: string
  content: boolean
  started_at: string
  ended_at: string | null
  lived_ms: number | null
  first_answer_ms: number | null
  // What the agent sent last.
  last_method: string | null
  // null: still runs, ended by a signal, or nobody saw the end.
  exit_code: number | null
  signal: string | null
  // Why the program could not be started at all.
  error: string | null
  dropped: number
  // The last 64 KB of it.
  stderr: string | null
  stderr_size: number
  // The first 20 lines on stdout that are no messages of the protocol.
  stray: string[] | null
  stray_count: number
}

export type McpServerDetail = McpServer & {
  instructions: string | null
  capabilities: Record<string, unknown> | null
  counts: { resources: number | null; prompts: number | null }
  // The last 20, the newest first.
  starts: McpStart[]
}

// trace: exact. time: a guess, it happened at the same moment.
export type McpTie = 'trace' | 'time'

export type McpInsideItem = {
  // exception, transaction, span, log, dump… as in /api/related.
  kind: string
  // The type of an event of the feed; null: a row of the trace.
  type: string | null
  id: string
  title: string
  is_error: boolean
  // The HTTP status of the answer to a request.
  word: string | null
  // Since the start of the call.
  offset_ms: number
  duration_ms: number | null
  // 1: directly in the call.
  depth: number
  tie: McpTie
}

export type McpInside = {
  tie: McpTie | null
  trace_id: string | null
  items: McpInsideItem[]
  other_calls_at_once: number
  truncated: boolean
}

export type McpTimelineRow = {
  id: string
  // The row it hangs under.
  parent: string | null
  kind: 'model' | 'call' | 'inside' | 'error'
  title: string
  // The server of a call, whose model it is.
  sub: string | null
  start_ms: number
  // 0: a moment. null: a call that still runs.
  duration_ms: number | null
  is_error: boolean
  word: string | null
  tie: McpTie | null
  call_id: string | null
  event: { type: string; id: string } | null
  // Of a request to the model; none of them on a server before #15132.
  genai_call_id?: string | null
  model?: string | null
  // `cached` is a part of `in`.
  tokens?: { in: number | null; cached: number | null; out: number | null } | null
  // The answer of the model that asked for this call. id: exact.
  asked_by?: { row: string; tie: 'id' | 'guess' } | null
}

export type McpTimeline = {
  run: McpRunInfo
  total_ms: number
  // none: the requests to the model are not part of it. traces: only spans told of them.
  model: 'none' | 'proxy' | 'traces'
  // off: the module of LLM calls. no_id: the agent does not say what asked for a call.
  // not_seen: it does, but its requests did not pass Buggregator.
  model_why_not?: 'off' | 'no_id' | 'not_seen' | null
  rows: McpTimelineRow[]
  truncated: boolean
}
