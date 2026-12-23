// Calls to language models (server module genai, GET /api/genai/*).
// null cost or tokens: not known. Never shown as 0.
export type GenAICall = {
  id: string
  source: 'proxy' | 'span'
  // The HTTP dump of a proxied call, else empty.
  event_uuid: string
  trace_id: string
  span_id: string
  conversation_id: string
  response_id: string
  project: string
  service: string
  provider: string
  api: string
  host: string
  // The model that answered, else the requested one.
  model: string
  request_model: string
  stream: boolean
  // 0: no answer, or not known (a span).
  status_code: number
  error: string
  finish_reason: string
  // Cached and cache write tokens included.
  input_tokens: number | null
  // Reasoning tokens included.
  output_tokens: number | null
  cached_tokens: number | null
  cache_write_tokens: number | null
  reasoning_tokens: number | null
  cost_usd: number | null
  started_at: string
  duration_ms: number
  ttft_ms: number | null
  tool_calls: number
  // The last user text; empty when there is none.
  prompt: string
  answer: string
  // The chat it belongs to and the call it continues ('': not known).
  chat_id: string
  parent_id: string
}

export type GenAIPart = {
  // text, reasoning, tool_call, tool_call_response, blob, uri, file, or the provider's own.
  type: string
  content?: string
  id?: string
  name?: string
  arguments?: unknown
  response?: unknown
  modality?: string
  mime_type?: string
  uri?: string
  file_id?: string
  size?: number
  truncated?: boolean
}

export type GenAIMessage = { role: string; finish_reason?: string; parts: GenAIPart[] }

export type GenAITool = { type?: string; name: string; description?: string; parameters?: unknown }

export type GenAICallDetail = GenAICall & {
  messages: GenAIMessage[]
  output: GenAIMessage[]
  tools: GenAITool[]
  params: Record<string, unknown>
  omitted_messages: number
  truncated: boolean
}

export type GenAIPercentiles = { p50: number | null; p95: number | null }

export type GenAISums = {
  calls: number
  errors: number
  tool_calls: number
  input_tokens: number
  output_tokens: number
  cached_tokens: number
  cache_write_tokens: number
  reasoning_tokens: number
  // Not in the token sums: they report no tokens.
  untokened_calls: number
  cost_usd: number | null
  // Not in cost_usd: their price is not known.
  unpriced_calls: number
}

export type GenAITotals = GenAISums & {
  chats: number
  ttft_ms: GenAIPercentiles
  duration_ms: GenAIPercentiles
}

export type GenAIModelTotals = GenAITotals & { provider: string; model: string }

export type GenAIStats = { total: GenAITotals; models: GenAIModelTotals[] }

// Calls of one conversation. Its numbers cover all of them.
export type GenAIChat = GenAISums & {
  // The id of one of its calls. A late call may change it; old ids still answer.
  id: string
  project: string
  conversation_id: string
  services: string[]
  // In the order of their first call.
  models: { provider: string; model: string; calls: number }[]
  // How it began, and the last answer with a text.
  prompt: string
  answer: string
  // Empty when the last call did not fail.
  last_error: string
  started_at: string
  // The end of the last call.
  last_at: string
  // From started_at to last_at; model_ms: the calls alone.
  duration_ms: number
  model_ms: number
  last_call: GenAICall
}

// How a call follows the others: `retry` the same request again, `fork`
// another continuation of a call that has one.
export type GenAITurn = GenAICall & { link: 'first' | 'next' | 'retry' | 'fork' }

// All calls, oldest first, without their messages.
export type GenAIChatDetail = GenAIChat & { turns: GenAITurn[] }

// What one call adds to the conversation.
export type GenAITurnMessages = {
  call_id: string
  // Only when the call before it had another one.
  system: GenAIMessage[]
  new_messages: GenAIMessage[]
  output: GenAIMessage[]
  omitted_messages: number
  truncated: boolean
}
