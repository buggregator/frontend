import type {
  GenAICall,
  GenAICallDetail,
  GenAIChatDetail,
  GenAIMessage,
  GenAIPart,
  GenAIStats,
  GenAITotals,
  GenAITurn,
  GenAITurnMessages
} from '../types'
import data from './genai-calls.json'

// 20 calls: a support agent's run of 7 (one trace, one 529), a docs chat of 3
// (one conversation, spans), failed and unpriced ones, one without messages.
// Each is a chat of its own, but the docs chat.
const linked = (call: unknown) => {
  const own = call as GenAICallDetail
  return { ...own, chat_id: own.conversation_id || own.id, parent_id: '' }
}
export const genaiCallsMock = data.calls.map(linked)
// The call that arrives while the page is open.
export const genaiLiveCallMock = linked(data.live)

export const genaiCallMock: GenAICallDetail = genaiCallsMock.find((c) => c.id.startsWith('a5e9c8f0'))!

const percentile = (values: number[], p: number) => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)] : null
}

// What GET /api/genai/stats answers for these calls.
const totalsOf = (calls: GenAICall[]): GenAITotals => {
  const sum = (key: 'tool_calls' | 'input_tokens' | 'output_tokens' | 'cached_tokens' | 'cache_write_tokens' | 'reasoning_tokens') =>
    calls.reduce((n, c) => n + (c[key] ?? 0), 0)
  const priced = calls.filter((c) => c.cost_usd !== null)
  const ttft = calls.flatMap((c) => (c.ttft_ms === null ? [] : [c.ttft_ms]))
  const duration = calls.map((c) => c.duration_ms)
  return {
    chats: new Set(calls.map((c) => c.chat_id)).size,
    calls: calls.length,
    errors: calls.filter((c) => c.error).length,
    tool_calls: sum('tool_calls'),
    input_tokens: sum('input_tokens'),
    output_tokens: sum('output_tokens'),
    cached_tokens: sum('cached_tokens'),
    cache_write_tokens: sum('cache_write_tokens'),
    reasoning_tokens: sum('reasoning_tokens'),
    untokened_calls: calls.filter((c) => c.input_tokens === null && c.output_tokens === null).length,
    cost_usd: priced.length ? priced.reduce((n, c) => n + (c.cost_usd ?? 0), 0) : null,
    unpriced_calls: calls.length - priced.length,
    ttft_ms: { p50: percentile(ttft, 50), p95: percentile(ttft, 95) },
    duration_ms: { p50: percentile(duration, 50), p95: percentile(duration, 95) }
  }
}

export const genaiStatsOf = (calls: GenAICall[]): GenAIStats => {
  const groups = new Map<string, GenAICall[]>()
  for (const call of calls) {
    const key = `${call.provider}|${call.request_model || call.model}`
    groups.set(key, [...(groups.get(key) ?? []), call])
  }
  return {
    total: totalsOf(calls),
    models: [...groups.values()]
      .map((group) => ({
        provider: group[0].provider,
        model: group[0].request_model || group[0].model,
        ...totalsOf(group)
      }))
      .sort((a, b) => (b.cost_usd ?? 0) - (a.cost_usd ?? 0) || b.calls - a.calls)
  }
}

export const genaiStatsMock = genaiStatsOf(genaiCallsMock)

// ---- chats

const part = (type: string, content: string): GenAIPart => ({ type, content })
const message = (role: string, ...parts: GenAIPart[]): GenAIMessage => ({ role, parts })

type Step = Partial<GenAITurn> & { id: string; at: number; asks?: GenAIMessage[]; says?: GenAIPart[]; system?: string }

// What the server answers for a chat of these calls, `at` seconds after its start.
export const genaiChatOf = (id: string, steps: Step[]) => {
  const start = Date.parse('2026-12-23T21:58:00Z')
  const turns = steps.map(({ at, asks: _a, says: _s, system: _y, ...patch }): GenAITurn => {
    const { messages: _m, output: _o, tools: _t, params: _p, omitted_messages: _n, truncated: _c, ...call } = genaiCallMock
    return {
      ...call, error: '', finish_reason: 'end_turn', prompt: '', answer: '', tool_calls: 0,
      parent_id: '', link: 'next', chat_id: id, started_at: new Date(start + at * 1000).toISOString(), ...patch
    }
  })
  const last = turns.at(-1)!
  const totals = totalsOf(turns)
  const models = genaiStatsOf(turns).models.map(({ provider, model, calls }) => ({ provider, model, calls }))
  const chat: GenAIChatDetail = {
    ...totals, id, project: last.project, conversation_id: '', services: [last.service], models,
    prompt: turns.find((t) => t.prompt)?.prompt ?? '', answer: [...turns].reverse().find((t) => t.answer)?.answer ?? '', last_error: last.error,
    started_at: turns[0].started_at, last_at: last.started_at, duration_ms: steps.at(-1)!.at * 1000, model_ms: 1000,
    last_call: last, turns
  }
  const messages = steps.map((s): GenAITurnMessages => ({
    call_id: s.id,
    system: s.system ? [message('system', part('text', s.system))] : [],
    new_messages: s.asks ?? [],
    output: s.says ? [message('assistant', ...s.says)] : [],
    omitted_messages: 0,
    truncated: false
  }))
  return { chat, messages }
}

const user = (text: string) => ({ prompt: text, asks: [message('user', part('text', text))] })
const says = (text: string) => ({ answer: text, says: [part('text', text)] })
const WHERE = 'Where is my order A-1063?'
const NEIGHBOUR = 'Can they leave it with my neighbour?'
const found = message('tool', { type: 'tool_call_response', id: 'call-1', response: { status: 'shipped' } })

// A failed call sent again, one cut off and sent again, a tool with its result.
export const genaiSupportChat = genaiChatOf('s1', [
  { id: 's1', at: 0, link: 'first', system: 'You are the support agent.', ...user(WHERE), tool_calls: 1, finish_reason: 'tool_use', says: [part('reasoning', 'The order first.'), { type: 'tool_call', id: 'call-1', name: 'find_order', arguments: { order_id: 'A-1063' } }] },
  { id: 's2', at: 2, parent_id: 's1', prompt: WHERE, asks: [found], error: 'Overloaded', status_code: 529 },
  { id: 's3', at: 5, parent_id: 's1', prompt: WHERE, link: 'retry', asks: [found], ...says('It is on its way.') },
  { id: 's4', at: 60, parent_id: 's3', ...user(NEIGHBOUR), ...says('Done: they will leave'), error: 'the stream ended before the model finished', status_code: 200 },
  { id: 's5', at: 64, parent_id: 's3', link: 'retry', ...user(NEIGHBOUR), ...says('Done: they will leave it at number 14.') }
])

// The app went on from the second answer twice.
export const genaiForkedChat = genaiChatOf('f1', [
  { id: 'f1', at: 0, link: 'first', ...user('Write a product text.'), ...says('One mug for coffee.') },
  { id: 'f2', at: 5, parent_id: 'f1', ...user('Shorter.'), ...says('A mug.') },
  { id: 'f3', at: 10, parent_id: 'f2', ...user('Now in German.'), ...says('Ein Becher.') },
  { id: 'f4', at: 15, parent_id: 'f2', link: 'fork', ...user('Now in French.'), ...says('Une tasse.') },
  { id: 'f5', at: 20, parent_id: 'f4', ...user('Add a title.'), ...says('Tasse') }
])
