import type { GenAICall } from '../types'

// A run: the calls of one conversation or one trace, on one time line.
export type RunRef = { kind: 'conversation' | 'trace'; id: string }

export const runRefOf = (call: Pick<GenAICall, 'conversation_id' | 'trace_id'>): RunRef | null => {
  if (call.conversation_id) return { kind: 'conversation', id: call.conversation_id }
  return call.trace_id ? { kind: 'trace', id: call.trace_id } : null
}

export type ToolSpan = { id: string; name: string; startedAt: number; durationMs: number }

// GET /api/traces/{id}, what is needed of it.
type TraceLike = {
  transaction: { start_ts: string }
  spans: {
    span_id: string
    op: string
    description: string
    start_offset_ms: number
    duration_ms: number
    attributes?: Record<string, unknown> | null
  }[]
}

const TOOL_OP = /(^|\.)execute_tool$/

// The tools the app ran, measured: `execute_tool` spans of the trace.
export const toolSpansOf = ({ transaction, spans }: TraceLike): ToolSpan[] => {
  const t0 = Date.parse(transaction.start_ts)
  return spans
    .filter((s) => TOOL_OP.test(s.op) || s.attributes?.['gen_ai.operation.name'] === 'execute_tool')
    .map((s) => ({
      id: s.span_id,
      name:
        String(s.attributes?.['gen_ai.tool.name'] ?? '') ||
        s.description.replace(/^execute_tool\s*/, '') ||
        'tool',
      startedAt: t0 + s.start_offset_ms,
      durationMs: s.duration_ms
    }))
}

// left and width: percent of the run's time.
type OnLine = { left: number; width: number; durationMs: number }
export type CallStep = OnLine & {
  kind: 'call'
  id: string
  number: number
  call: GenAICall
  // The part of the bar before the first token.
  waitPercent: number
  // null: no call up to here has a price.
  costSoFar: number | null
}
export type ToolStep = OnLine & { kind: 'tool'; id: string; name: string }
export type Run = { calls: GenAICall[]; steps: (CallStep | ToolStep)[]; wallMs: number }

export const buildRun = (unordered: GenAICall[], tools: ToolSpan[]): Run => {
  const items = [
    ...unordered.map((call) => ({ call, start: Date.parse(call.started_at), ms: call.duration_ms })),
    ...tools.map((tool) => ({ tool, start: tool.startedAt, ms: tool.durationMs }))
  ].sort((a, b) => a.start - b.start)
  if (!items.length) return { calls: [], steps: [], wallMs: 0 }

  const t0 = items[0].start
  const wallMs = Math.max(...items.map((i) => i.start + i.ms)) - t0
  const percent = (ms: number) => (ms / Math.max(1, wallMs)) * 100

  const calls: GenAICall[] = []
  let costSoFar: number | null = null
  const steps = items.map((item): CallStep | ToolStep => {
    const line = { left: percent(item.start - t0), width: percent(item.ms), durationMs: item.ms }
    if ('tool' in item) return { ...line, kind: 'tool', id: item.tool.id, name: item.tool.name }
    const { call } = item
    calls.push(call)
    if (call.cost_usd !== null) costSoFar = (costSoFar ?? 0) + call.cost_usd
    return {
      ...line,
      kind: 'call',
      id: call.id,
      number: calls.length,
      call,
      waitPercent:
        call.ttft_ms === null || !call.duration_ms
          ? 0
          : Math.min(100, (call.ttft_ms / call.duration_ms) * 100),
      costSoFar
    }
  })
  return { calls, steps, wallMs }
}

const tickLabel = (ms: number) => {
  if (!ms) return '0'
  return ms < 1000 ? `${ms} ms` : `${ms / 1000} s`
}

// Round marks of the time line, 1-2-5 apart.
export const axisTicks = (wallMs: number, max = 8) => {
  let step = 100
  for (let i = 0; wallMs / step > max; i++) step *= i % 3 === 1 ? 2.5 : 2
  const ticks: { left: number; label: string }[] = []
  for (let t = 0; t <= wallMs; t += step) {
    ticks.push({ left: (t / Math.max(1, wallMs)) * 100, label: tickLabel(t) })
  }
  return ticks
}
