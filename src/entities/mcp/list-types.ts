import type { McpCall, McpServer } from './types'

// The lists of a server and the calls a person makes (contracts on #15059 and
// #15060). They read what is stored; only a refresh and a call ask the server.

// Why Buggregator does not do it itself.
export type McpWhyNot = 'program' | 'old_sse' | 'not_connected' | 'forward_off' | 'repeat_off' | 'service'
export type McpCan = { can: boolean; why_not: McpWhyNot | null; key: 'in_memory' | 'none' }

// Every entry. Of a list kept by names only there is the name, the size and the use.
type Entry = {
  title: string | null
  description: string | null
  size: number
  tokens_about: number
  // Of agents alone.
  calls: number
  failed: number
  median_ms: number | null
}
export type McpTool = Entry & {
  name: string
  input_schema: unknown
  output_schema: unknown
  // What the server sent; null: an unmarked tool is not a safe one.
  annotations: Record<string, unknown> | null
  // Ask the person first. Absent on a server that cannot call.
  confirm?: boolean
}
export type McpResource = Entry & { uri: string; name: string | null; mime_type: string | null }
export type McpPrompt = Entry & {
  name: string
  arguments: { name: string; description?: string | null; required?: boolean }[] | null
}

export type McpList<T> = {
  // null: nobody ever asked for it.
  hash: string | null
  seen_at: string | null
  first_seen_at: string | null
  by: 'agent' | 'buggregator' | null
  client: string | null
  count: number | null
  size: number | null
  tokens_about: number | null
  versions: number
  content: boolean
  // Longer than what is kept: the last entries have no contents, or are only counted.
  truncated: boolean
  refresh: McpCan
  // Of the tools. Absent on a server that cannot call.
  call?: McpCan
  data: T[]
}
export type McpLists = { tools: McpList<McpTool>; resources: McpList<McpResource>; prompts: McpList<McpPrompt> }
export type McpListKind = keyof McpLists

export type McpRefreshed = {
  server: McpServer
  lists: Record<McpListKind, {
    count: number | null
    hash: string | null
    changed: boolean | null
    error: { code: number | null; text: string | null } | null
  }>
}

// For one request only: nobody keeps them.
export type McpHeaders = Record<string, string>
export type McpToolCall = { server: string; tool: string; arguments: Record<string, unknown>; confirm?: true; headers?: McpHeaders }
// Without arguments: those of the kept call, to the letter.
export type McpRepeatCall = { call_id: string; arguments?: Record<string, unknown>; confirm?: true; headers?: McpHeaders }
export type McpReply = { action: 'accept' | 'decline' | 'cancel'; content?: Record<string, unknown> }
export type McpSent = { call: McpCall }
