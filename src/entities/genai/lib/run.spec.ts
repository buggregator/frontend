import { describe, expect, it } from 'vitest'
import { genaiCallMock } from '../mocks'
import { axisTicks, buildRun, runRefOf, toolSpansOf } from './run'

const at = (s: number) => new Date(Date.UTC(2026, 11, 23, 10, 0, s)).toISOString()
const call = (patch: object) => ({ ...genaiCallMock, trace_id: 't1', conversation_id: '', ...patch })

describe('runRefOf', () => {
  it('a conversation wins over a trace', () => {
    expect(runRefOf(call({ conversation_id: 'c1' }))).toEqual({ kind: 'conversation', id: 'c1' })
    expect(runRefOf(call({}))).toEqual({ kind: 'trace', id: 't1' })
  })
  it('a proxied call without a trace belongs to no run', () => {
    expect(runRefOf(call({ trace_id: '' }))).toBeNull()
  })
})

describe('toolSpansOf', () => {
  it('takes the execute_tool spans of a trace, at their own time', () => {
    const spans = [
      { span_id: 'a', op: 'gen_ai.execute_tool', description: 'x', start_offset_ms: 1000, duration_ms: 480, attributes: { 'gen_ai.tool.name': 'get_order' } },
      { span_id: 'b', op: 'execute_tool', description: 'execute_tool search_kb', start_offset_ms: 2000, duration_ms: 5 },
      { span_id: 'c', op: 'internal', description: 'execute_tool send', start_offset_ms: 2500, duration_ms: 7, attributes: { 'gen_ai.operation.name': 'execute_tool' } },
      { span_id: 'd', op: 'db.query', description: 'select 1', start_offset_ms: 2000, duration_ms: 5 }
    ]
    expect(toolSpansOf({ transaction: { start_ts: at(0) }, spans })).toEqual([
      { id: 'a', name: 'get_order', startedAt: Date.parse(at(1)), durationMs: 480 },
      { id: 'b', name: 'search_kb', startedAt: Date.parse(at(2)), durationMs: 5 },
      { id: 'c', name: 'send', startedAt: Date.parse(at(2)) + 500, durationMs: 7 }
    ])
  })
})

describe('buildRun', () => {
  const first = call({ id: '1', started_at: at(0), duration_ms: 2000, ttft_ms: 500, cost_usd: 0.01 })
  const second = call({ id: '2', started_at: at(6), duration_ms: 4000, ttft_ms: null, cost_usd: null })
  const tool = { id: 's', name: 'get_order', startedAt: Date.parse(at(3)), durationMs: 1000 }

  it('puts calls and measured tools on one time line, oldest first', () => {
    const run = buildRun([second, first], [tool])
    expect(run.wallMs).toBe(10000)
    expect(run.steps.map((s) => s.kind)).toEqual(['call', 'tool', 'call'])
    expect(run.steps[0]).toMatchObject({ number: 1, left: 0, width: 20, waitPercent: 25, costSoFar: 0.01 })
    expect(run.steps[1]).toMatchObject({ name: 'get_order', left: 30, width: 10, durationMs: 1000 })
    expect(run.steps[2]).toMatchObject({ number: 2, left: 60, width: 40, waitPercent: 0, costSoFar: 0.01 })
  })

  it('no tool spans, no tool rows: the gap is not a measurement', () => {
    expect(buildRun([first, second], []).steps).toHaveLength(2)
  })

  it('cost so far stays unknown until a call has a price', () => {
    expect(buildRun([second], []).steps[0]).toMatchObject({ costSoFar: null })
  })
})

describe('axisTicks', () => {
  it('has at most nine round ticks', () => {
    expect(axisTicks(16700).map((t) => t.label)).toEqual(['0', '5 s', '10 s', '15 s'])
    expect(axisTicks(700).map((t) => t.label)[1]).toBe('100 ms')
    expect(axisTicks(3_600_000).length).toBeLessThanOrEqual(9)
  })
})
