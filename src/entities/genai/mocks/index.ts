import type { GenAICall, GenAICallDetail, GenAIStats, GenAITotals } from '../types'
import data from './genai-calls.json'

// 20 calls: a support agent's run of 7 (one trace, one 529), a docs chat of 3
// (one conversation, spans), failed and unpriced ones, one without messages.
export const genaiCallsMock = data.calls as unknown as GenAICallDetail[]
// The call that arrives while the page is open.
export const genaiLiveCallMock = data.live as unknown as GenAICallDetail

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
