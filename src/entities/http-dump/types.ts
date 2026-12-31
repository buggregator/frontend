import type {Attachment, Uuid} from "@/shared/types";

// The answer broke off on its way through the proxy (server #11973).
export interface HttpDumpAnswerCut {
  // The real API broke off, or the app left.
  by: 'server' | 'client',
  error: string,
}

export interface HttpDumpResponse {
  status_code: number,
  headers: Record<string, string[] | string>,
  body: string,
  // Only from the mock server: it keeps the first 64 KB of what it sent.
  body_truncated?: boolean,
  body_size?: number,
  // The body is the part that had arrived. Absent: the answer is whole.
  cut?: HttpDumpAnswerCut,
}

// What a proxy rule did to the request (server #11558).
export interface HttpDumpProxyRule {
  rule_id: string,
  rule_name: string,
  action: ProxyRuleAction,
  // The wait before the action, jitter included.
  delay_ms: number,
  // The rule's template failed: the app got a 500.
  template_error?: string,
}

export interface HttpDumpServer {
  received_at: string,
  host: string,
  proxy?: boolean,
  // Proxied requests only (server #4524): "http" or "https".
  scheme?: string,
  // The full URL with the query: proxied and replayed requests.
  url?: string,
  proxy_rule?: HttpDumpProxyRule,
  // The dump this one repeats (a replay goes straight from the server).
  replayed_from?: Uuid,
  // Answered by the mock server: what it sent, and the rule (null: none fit).
  mock?: {
    matched?: boolean,
    rule_id?: string | null,
    rule_name?: string | null,
    status?: number,
    headers?: Record<string, string>,
    body?: string,
    // The body here is only its start, body_size is the whole of it in bytes.
    body_truncated?: boolean,
    body_size?: number,
    delay_ms?: number,
    // The rule's template failed: the app got a 500.
    template_error?: string,
    // Passed on to a real API; `error`: it did not answer, or was not asked.
    forwarded?: { url?: string, error?: string }
  },
  duration_ms?: number,
  error?: string,
  // A Lua plugin was to make a card of the request and failed.
  plugin_error?: { plugin: string, message: string },
  response?: HttpDumpResponse,
  request: {
    method: string,
    uri: string,
    headers: Record<string, string[]>,
    body: string,
    // Trap cut a long request (frontend#422, trap#418): the body is only its
    // start, body_size is the whole body in bytes.
    body_truncated?: boolean,
    body_size?: number,
    post_truncated?: boolean,
    files_truncated?: boolean,
    query: Record<string, unknown>,
    post: Record<string, unknown>,
    cookies: {
      [key: string]: string
    },
    files?: {
      mime: string
      name: string
      size: number
      uuid: Uuid
      uri?: string
    }[]
  }
}

export interface HttpDump extends HttpDumpServer {
  request: Omit<HttpDumpServer['request'], 'files'> & {
    files?: Attachment[]
  }
}

// ---- HTTP proxy rules (/api/proxy/rules) ----------------------------------

export type ProxyRuleAction = 'respond' | 'pass' | 'reset' | 'timeout'

export type ProxyRuleMethod = 'ANY' | 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS'

// The same conditions as an HTTP mock's: a header, a JSON body field or a form field.
export interface ProxyRuleCondition {
  in: 'header' | 'body' | 'form'
  name: string
  op: 'equals' | 'not_equals' | 'exists' | 'not_exists'
  value?: string
}

export interface ProxyRuleInput {
  name: string
  // «*» is any text; empty = every host.
  host: string
  method: ProxyRuleMethod
  path: string
  conditions: ProxyRuleCondition[]
  action: ProxyRuleAction
  // The answer, only for «respond».
  status: number
  headers: Record<string, string>
  body: string
  template: boolean
  seed: number
  delay_ms: number
  jitter_ms: number
  // % of the matching requests.
  probability: number
  enabled: boolean
}

export interface ProxyRule extends ProxyRuleInput {
  id: string
  position: number
  source: 'config' | 'api' | 'mcp'
  read_only: boolean
  created_at?: string
  updated_at?: string
}

// ---- Replay (POST /api/http-dump/{uuid}/replay) ---------------------------

// What to change in the captured request; a field left out keeps it.
export interface HttpReplayInput {
  url?: string
  method?: string
  // null removes the header
  headers?: Record<string, string | null>
  body?: string
}

export interface HttpReplayResult {
  // The new dump; empty when it could not be stored.
  uuid: string
  // 0 with `error`: no answer.
  status_code: number
  headers: Record<string, string[]>
  body: string
  duration_ms: number
  error?: string
}
