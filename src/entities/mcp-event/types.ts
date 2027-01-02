// The agent, as in a run of `entities/mcp`.
type Client = { name: string; title: string | null; version: string | null }

// The event `mcp` of the feed: only failures, updated in place (#15076).
type Failure = {
  server: string
  state: string
  // At most 500 characters; null when contents are not kept.
  text: string | null
}
// A run of the agent with a failed call: the last one.
export type McpRunPayload = Failure & {
  kind: 'run'
  run_id: string
  call_id: string
  tool: string
  code: number | null
  client: Client | null
  failed: number
  calls_total: number
}
// A program that ended before its first answer.
export type McpStartPayload = Failure & {
  kind: 'start'
  server_id: string
  client: string | null
  exit_code: number | null
  signal: string | null
  starts: number
  starts_failed: number
}
export type McpPayload = McpRunPayload | McpStartPayload
