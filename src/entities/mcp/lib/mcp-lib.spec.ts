import { describe, expect, it } from 'vitest'
import { claude, failedCall, mcpCall, mcpDetail, mcpRun, script, unknownToolCall } from '../mocks'
import type { McpAnswer } from '../types'
import { answerFacts, jsonOf } from './answer-facts'
import { foldCalls } from './call-folds'
import { argsLine, callState } from './call-words'
import { changedArgs, explainCall } from './explain-call'
import { putCall } from './put-call'

const at = (second: number) => `2026-12-30T18:00:${String(second).padStart(2, '0')}.000Z`

describe('foldCalls', () => {
  const same = (count: number, over = {}) =>
    Array.from({ length: count }, (_, i) => mcpCall({ id: `s${i}`, name: 'sales_report', duration_ms: 1000, ...over }))

  it('four equal calls in a row are one line with their time together; three are not', () => {
    const [row, ...rest] = foldCalls(same(4))
    expect(rest).toEqual([])
    expect(row.fold).toMatchObject({ name: 'sales_report', duration: 4000 })
    expect(foldCalls(same(3)).every(({ call }) => call)).toBe(true)
  })

  it('a failed call and one still at work are never hidden in a fold', () => {
    expect(foldCalls(same(5, { state: 'tool_error' }))).toHaveLength(5)
    expect(foldCalls(same(5, { state: 'running' }))).toHaveLength(5)
    expect(foldCalls(same(5, { state: 'lost' }))).toHaveLength(5)
    expect(foldCalls(same(5, { state: 'cancelled' }))).toHaveLength(5)
    const calls = [...same(4), failedCall, ...same(4).map((c) => ({ ...c, id: `b${c.id}` }))]
    expect(foldCalls(calls).map(({ fold }) => fold?.calls.length ?? 0)).toEqual([4, 0, 4])
  })

  it('a new call on top keeps the key of the fold: it stays open', () => {
    const calls = same(4)
    const [before] = foldCalls(calls)
    const [after] = foldCalls([mcpCall({ id: 'new', name: 'sales_report' }), ...calls])
    expect(after.key).toBe(before.key)
  })
})

describe('putCall', () => {
  const older = mcpRun({ id: 'a', calls: [mcpCall({ id: 'a1', started_at: at(1) })], duration_ms: 1000 })
  const newer = mcpRun({ id: 'b', calls: [mcpCall({ id: 'b1', started_at: at(10) })], duration_ms: 1000 })
  const infoOf = (run: typeof older, over = {}) => ({ ...run, ...over })

  it('replaces a call by its id', () => {
    const done = mcpCall({ id: 'a1', started_at: at(1), state: 'cancelled' })
    const [, run] = putCall([newer, older], done, older)
    expect(run.calls).toEqual([done])
  })

  it('a new call goes on top of its run, and the run on top of the list', () => {
    const call = mcpCall({ id: 'a2', started_at: at(20) })
    const runs = putCall([newer, older], call, infoOf(older, { calls_total: 2, duration_ms: 20_000 }))
    expect(runs.map(({ id }) => id)).toEqual(['a', 'b'])
    expect(runs[0].calls.map(({ id }) => id)).toEqual(['a2', 'a1'])
    expect(runs[0].calls_more).toBe(0)
  })

  it('a run that is not loaded says how many calls are missing', () => {
    const run = mcpRun({ id: 'c', calls: [], started_at: at(0), duration_ms: 30_000, calls_total: 7 })
    expect(putCall([newer], mcpCall({ started_at: at(30) }), run)[0].calls_more).toBe(6)
  })

  it('an old call of the part that is not loaded is not put among the newest', () => {
    const run = mcpRun({ id: 'a', calls: [mcpCall({ id: 'a9', started_at: at(9) })], calls_total: 3, calls_more: 2 })
    const [now] = putCall([run], mcpCall({ id: 'a1', started_at: at(1) }), run)
    expect(now.calls.map(({ id }) => id)).toEqual(['a9'])
    expect(now.calls_more).toBe(2)
  })

  it('service messages are no calls of a run', () => {
    const runs = [older]
    expect(putCall(runs, mcpCall({ service: true }), older)).toBe(runs)
  })
})

describe('the words of a call', () => {
  it('a state says its code, or how far it is', () => {
    expect(callState(unknownToolCall).text).toBe('Protocol error -32602')
    const running = { state: 'running', error: null } as const
    expect(callState({ ...running, progress: { done: 3, total: 6, message: null } }).text).toBe('Running, 3 of 6')
    expect(callState({ ...running, progress: { done: 3, total: null, message: null } }).text).toBe('Running, 3')
  })

  it('arguments in one line, also when they are cut', () => {
    expect(argsLine('{"status":"paid","ids":[1,2]}')).toBe('status: paid, ids: [1,2]')
    expect(argsLine('{"text":"abc')).toBe('{"text":"abc')
    expect(argsLine(null)).toBe('')
  })

  it('an error of the tool: HTTP 200 is named as the trap it is, a 500 is not', () => {
    expect(explainCall(mcpDetail(failedCall))?.text).toContain('HTTP says 200')
    expect(explainCall(mcpDetail({ ...failedCall, http_status: 500 }))?.text).not.toContain('HTTP')
    expect(explainCall(mcpDetail({ ...failedCall, http_status: null }))?.text).not.toContain('HTTP')
  })

  it('an error of the protocol did not get to the tool, or the resource', () => {
    const detail = mcpDetail(unknownToolCall, { explain: { code: -32602, key: 'unknown_tool' } })
    expect(explainCall(detail)).toMatchObject({
      title: 'Error of the protocol, -32602. It did not get to the tool.',
      text: 'There is no tool with this name. Usually the code is to blame, not the model.'
    })
    const read = mcpDetail({ ...unknownToolCall, method: 'resources/read' }, { explain: detail.explain })
    expect(explainCall(read)?.title).toContain('the resource')
    const list = mcpDetail({ ...unknownToolCall, method: 'tools/list', service: true })
    expect(explainCall(list)?.title).toBe('Error of the protocol, -32602.')
  })

  it.each(['other', 'missing_capability'] as const)('%s: the tool may have been at work, so nothing is said of it', (key) => {
    const note = explainCall(mcpDetail(unknownToolCall, { explain: { code: -32603, key } }))
    expect(`${note?.title} ${note?.text}`).not.toMatch(/did not get to|to blame/)
  })

  it('a good call and one at work need no note', () => {
    expect(explainCall(mcpDetail(mcpCall()))).toBeNull()
    expect(explainCall(mcpDetail(mcpCall({ state: 'running' })))).toBeNull()
  })

  it('what the next try sent otherwise', () => {
    expect(changedArgs({ status: 'paid', limit: 2 }, { status: 'PAID', limit: 2 })).toBe('status: PAID')
    expect(changedArgs({ a: 1, b: 2 }, { a: 1 })).toBe('no b')
    expect(changedArgs(null, { a: 1 })).toBe('')
  })
})

describe('answerFacts', () => {
  const answer = (over: Partial<McpAnswer>): McpAnswer => ({
    text: 'abc', structured: null, blocks: [], size: 3, chars: 3, tokens_about: 1, truncated: false, twice: false, ...over
  })

  it('all of it is here: nothing about a cut, also with characters outside the basic plane', () => {
    expect(answerFacts(answer({}), claude)).toMatchObject({ isCut: false, cut: '', kept: '', isOverLimit: false })
    expect(answerFacts(answer({ text: 'a😀', chars: 2, size: 5 }), claude).isCut).toBe(false)
  })

  it('a text cut for the page says how much of it is shown', () => {
    const facts = answerFacts(answer({ text: 'x'.repeat(65536), chars: 200_775, size: 230_654 }), claude)
    expect(facts.isCut).toBe(true)
    expect(facts.cut).toBe('Shown is the start, 64.0 KB of 225.2 KB.')
  })

  it('a stored part says that the agent had more', () => {
    const { kept } = answerFacts(answer({ truncated: true, size: 3 * 1024 * 1024 }), claude)
    expect(kept).toContain('3.0 MB')
    expect(kept).toContain('The agent got all of it')
  })

  it('the limit is said of Claude Code alone: of others we do not know it', () => {
    const long = answer({ chars: 200_775, tokens_about: 50_194 })
    expect(answerFacts(long, claude).isOverLimit).toBe(true)
    expect(answerFacts(long, script).isOverLimit).toBe(false)
    expect(answerFacts(long, null).isOverLimit).toBe(false)
  })

  it('only an object or a list is a tree', () => {
    expect(jsonOf(' {"a":1}')).toEqual({ a: 1 })
    expect(jsonOf('[1,')).toBeUndefined()
    expect(jsonOf('42')).toBeUndefined()
  })
})
