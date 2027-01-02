import type { McpCall, McpCallState, McpClient, McpExplainKey, McpServer } from './types'

// What is wrong between agents and servers (contract on #15127). The server
// sends facts, the sentence is ours (`findingWords`). A text is null where the
// contents of a server are not kept.

type StartFacts = {
  exit_code: number | null
  signal: string | null
  error: string | null
  // The end of it.
  stderr: string | null
  // false: nobody saw how it ended, so it is a guess.
  end_seen: boolean
  lived_ms: number
  // Of those that are kept, and how many of them ended badly.
  starts: number
  failed_starts: number
}
type ReachFacts = { text: string | null; http_status: number | null }
type FailedFacts = ReachFacts & {
  state: McpCallState
  code: number | null
  explain: McpExplainKey | null
  source: McpCall['source']
  // The next good call of the same tool in the run.
  worked_call_id: string | null
}

export type McpFacts = {
  did_not_start: StartFacts
  broke_down: StartFacts
  no_answer: { running_ms: number; stderr: string | null }
  // The first lines of them.
  stray_output: { lines: string[] | null; line_count: number }
  unreachable: ReachFacts
  needs_key: ReachFacts
  failed: FailedFacts
  unknown_tool: FailedFacts
  version: FailedFacts
  big_answer: {
    // null: only the bytes are known.
    chars: number | null
    size: number
    largest_call_id: string
    limit_chars: number
    // Whose limit that is; of other agents none is known.
    limit_of: string
    client: McpClient['name'] | null
  }
  slow: { slowest_ms: number; slowest_call_id: string; median_ms: number; slow_ms: number; calls_total: number; progress: boolean }
  answered_twice: { calls_total: number; chars: number }
  cancelled: { calls_total: number; longest_ms: number }
  queue: { in_a_row: number; total_ms: number; longest_ms: number }
  wrong_argument: {
    argument: string
    sent: unknown
    worked: unknown
    sent_missing: boolean
    worked_missing: boolean
    schema: unknown
    runs: number
    worked_call_id: string
  }
  // destructive: null where the server does not say.
  same_again: { first_call_id: string; first_at: string; destructive: boolean | null }
  costly_unused: { tokens_about: number; size: number; server_tokens_about: number; calls_of_server: number; seen_at: string }
}
export type McpFindingKind = keyof McpFacts

type Finding<K extends McpFindingKind> = {
  // The same problem keeps it.
  key: string
  kind: K
  // false: a guess.
  sure: boolean
  level: 'err' | 'warn' | 'info'
  server: Pick<McpServer, 'id' | 'name' | 'project' | 'transport'>
  method: string | null
  // The address of a resource or the name of a prompt too.
  tool: string | null
  count: number
  first_at: string | null
  last_at: string | null
  // The proof: the call to open first, the newest of them, the start of a program.
  call_id: string | null
  calls: string[]
  start_id: string | null
  facts: McpFacts[K]
  // Hidden by a person, for everybody.
  muted: boolean
}
export type McpFinding = { [K in McpFindingKind]: Finding<K> }[McpFindingKind]

export type McpFindings = {
  data: McpFinding[]
  // calls: looked at. truncated: there are more. left_out: problems that are not in the list.
  meta: { calls: number; truncated: boolean; left_out: number }
}
