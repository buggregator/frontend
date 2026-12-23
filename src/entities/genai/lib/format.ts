import { useFormats } from '@/shared/lib/formats'
import type { GenAICall, GenAITotals } from '../types'

const { formatDuration } = useFormats()

export const UNKNOWN = '—'

const usd = (v: number) => {
  if (v === 0) return '$0'
  if (v >= 1) return `$${v.toFixed(2)}`
  if (v >= 0.01) return `$${v.toFixed(3)}`
  // Two significant digits, at least four after the point.
  return `$${v.toFixed(Math.max(4, 1 - Math.floor(Math.log10(v))))}`
}

// An estimate from the price list, so always «≈».
export const formatCost = (v: number | null) => (v === null ? UNKNOWN : `≈${usd(v)}`)

export const formatTokens = (n: number | null) => {
  if (n === null) return UNKNOWN
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`
  if (n >= 100_000) return `${Math.round(n / 1000)}k`
  if (n >= 10_000) return `${(n / 1000).toFixed(1)}k`
  return n.toLocaleString('en-US')
}

export const formatTokenPair = (c: Pick<GenAICall, 'input_tokens' | 'output_tokens'>) =>
  `${formatTokens(c.input_tokens)} / ${formatTokens(c.output_tokens)}`

// «in / out» of several calls. The server sums an unknown count as 0.
export const formatTokenSums = (
  t: Pick<GenAITotals, 'calls' | 'untokened_calls' | 'input_tokens' | 'output_tokens'>
) =>
  t.untokened_calls === t.calls
    ? UNKNOWN
    : formatTokenPair(t)

// Finer than formatDuration's compact style: calls are compared by it.
export const formatMs = (ms: number | null) => {
  if (ms === null) return UNKNOWN
  if (ms < 1000) return `${Math.round(ms)} ms`
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s`
  return formatDuration(ms, { unit: 'ms', style: 'compact' })
}

const isSelfHosted = (provider: string) => provider === 'ollama' || provider.endsWith('-compatible')

// Why a call has no price; empty when it has one.
export const costReason = (
  call: Pick<GenAICall, 'cost_usd' | 'input_tokens' | 'output_tokens' | 'provider'>
) => {
  if (call.cost_usd !== null) return ''
  if (call.input_tokens === null || call.output_tokens === null) return 'the call has no token counts'
  if (isSelfHosted(call.provider)) {
    return 'a self-hosted model has no list price. Set one in buggregator.yaml › genai.prices'
  }
  // The server does not say which of these it is.
  return 'no list price fits this call: the model is not in the list, the answer was cut, or it used another service tier'
}

type Outcome = Pick<GenAICall, 'error' | 'status_code' | 'finish_reason' | 'answer' | 'tool_calls'>

// It failed after a part of the answer had come.
export const isCutOff = (call: Outcome) => !!call.error && (!!call.answer || call.tool_calls > 0)

const failure = (call: Outcome) => {
  if (isCutOff(call)) return 'cut off'
  return call.status_code ? `error ${call.status_code}` : 'no answer'
}
export const callOutcome = (call: Outcome) =>
  call.error ? { failed: true, text: failure(call) } : { failed: false, text: call.finish_reason }

// The usual ends of an answer: nothing to say about them.
const USUAL = ['', 'stop', 'end_turn', 'tool_use', 'tool_calls']
export const isUsualFinish = (reason: string) => USUAL.includes(reason.toLowerCase())

export const countOf = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`

// The name the app asked for; the one that answered is in the call's details.
export const modelName = (call: Pick<GenAICall, 'request_model' | 'model'>) =>
  call.request_model || call.model

// Local time; the day only when it is not today's.
export const formatClock = (iso: string, now = new Date()) => {
  const date = new Date(iso)
  return {
    time: date.toLocaleTimeString('en-GB'),
    day:
      date.toDateString() === now.toDateString()
        ? ''
        : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  }
}
