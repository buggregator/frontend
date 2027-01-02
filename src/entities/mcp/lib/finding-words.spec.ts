import { describe, expect, it } from 'vitest'
import { RouteName } from '@/shared/types'
import { mcpFinding, mcpFindingsMock } from '../mocks'
import type { McpFinding } from '../types'
import { findingOther, findingProof } from './finding-links'
import { findingFix, findingWords } from './finding-words'

const textOf = (finding: McpFinding) => Object.values(findingWords(finding)).join(' | ')

describe('the words of a problem', () => {
  it('a program: how it ended, how often, and its own last words', () => {
    const said = findingWords(mcpFinding('did_not_start', { server: mcpFindingsMock.data[0].server }))
    expect(said).toMatchObject({
      title: 'The server stock does not start',
      text: 'Exit code 1 after 325 ms. 2 of the last 2 starts ended badly.',
      said: 'Error: connect ECONNREFUSED 127.0.0.1:5432'
    })
    expect(textOf(mcpFinding('did_not_start', { sure: false }, { end_seen: false, exit_code: null }))).toContain('Nobody saw how it ended')
    expect(findingWords(mcpFinding('did_not_start', {}, { error: 'exec: "nod": not found' }))).toMatchObject({
      title: 'The program of shop could not be started', said: 'exec: "nod": not found'
    })
    expect(textOf(mcpFinding('broke_down'))).toContain('Ended by SIGSEGV')
  })

  it('the limit of Claude Code is told of Claude Code alone', () => {
    expect(textOf(mcpFinding('big_answer'))).toContain('200,775 characters, more than the limit of Claude Code')
    const other = textOf(mcpFinding('big_answer', {}, { client: 'cursor' }))
    expect(other).toContain('200,775 characters')
    expect(other).not.toContain('Claude')
    expect(textOf(mcpFinding('big_answer', { sure: false }, { chars: null }))).toContain('probably more than')
  })

  it('a failure: what kind, and that it went well later', () => {
    expect(findingWords(mcpFinding('failed', { tool: 'pay_order', count: 3 }))).toMatchObject({
      title: 'pay_order fails', text: 'The tool itself said no.', said: 'Payment failed', proof: '3 calls ended in the same way.'
    })
    expect(textOf(mcpFinding('failed', {}, { state: 'lost' }))).toContain('got no answer')
    expect(textOf(mcpFinding('failed', {}, { worked_call_id: 'x' }))).toContain('A later call of it in that run went well')
    expect(textOf(mcpFinding('failed', {}, { source: 'form' }))).toContain('Called by hand')
  })

  it('the end nobody saw is not called a bad one; the median is that of the slow calls', () => {
    expect(textOf(mcpFinding('did_not_start', { sure: false }, { end_seen: false, exit_code: null }))).not.toContain('ended badly')
    expect(textOf(mcpFinding('slow', { count: 12 }))).toContain('12 of 12 calls were slow. The slow ones usually take 9.0 s.')
    expect(textOf(mcpFinding('slow', { count: 1 }, { calls_total: 20 }))).not.toContain('usually')
  })

  it('a value the server cut: the sentence shows that, and it is no example for the schema', () => {
    const cut = mcpFinding('wrong_argument', {}, { worked: 'x'.repeat(200) })
    expect(textOf(cut)).toContain('x…»')
    expect(findingFix(cut)).toEqual([])
    // Over 200 bytes, under 200 characters: whole, but a text in place of a list.
    const list = JSON.stringify(Array.from({ length: 12 }, (_, i) => `заказ-${100 + i}`))
    expect(list.length).toBeLessThan(199)
    expect(findingFix(mcpFinding('wrong_argument', {}, { worked: list, schema: { type: 'array' } }))).toEqual([])
  })

  it('an argument: what was sent and what worked, also when one of them was not there', () => {
    expect(textOf(mcpFinding('wrong_argument', { count: 4 }))).toContain('With «paid» the call failed, with «PAID» it went well.')
    expect(textOf(mcpFinding('wrong_argument', {}, { sent: null, sent_missing: true }))).toContain('Without status the call failed')
    expect(textOf(mcpFinding('wrong_argument', {}, { worked: null, worked_missing: true }))).toContain('the call failed, and went well without it')
  })

  it.each(mcpFindingsMock.data.map((one) => [one.kind, one] as const))('%s: nothing unknown stands in the text', (_, one) => {
    expect(textOf(one)).not.toMatch(/null|undefined|NaN|\[object/)
  })

  it('contents that are not kept, and a kind of a newer server', () => {
    expect(findingWords(mcpFinding('failed', {}, { text: null })).said).toBe('')
    expect(findingWords(mcpFinding('stray_output', {}, { lines: null })).said).toBeUndefined()
    const next = { ...mcpFinding('failed'), kind: 'too_many_tools' } as unknown as McpFinding
    expect(findingWords(next).title).toBe('sales_report: too many tools')
  })

  it('the fix: the value that worked, in the schema; none where it would not help', () => {
    expect(findingFix(mcpFinding('wrong_argument')).map(({ text }) => text)).toEqual([
      '"status": {"type":"string","description":"Order status"}',
      '"status": {"type":"string","description":"Order status","examples":["PAID"]}'
    ])
    expect(findingFix(mcpFinding('wrong_argument', {}, { schema: null }))).toEqual([])
    expect(findingFix(mcpFinding('wrong_argument', {}, { schema: { enum: ['PAID'] } }))).toEqual([])
    expect(findingFix(mcpFinding('wrong_argument', {}, { sent_missing: true }))).toEqual([])
    expect(findingFix(mcpFinding('slow'))).toEqual([])
  })
})

describe('the way to the proof', () => {
  const proofOf = (one: McpFinding) => findingProof(one).to

  it('one call; several beside each other, the one that says most open', () => {
    expect(proofOf(mcpFinding('failed', { call_id: 'a' }))).toEqual({ name: RouteName.McpCalls, query: { call: 'a' } })
    expect(proofOf(mcpFinding('slow', { call_id: 'a', count: 12 }))).toEqual({
      name: RouteName.McpCalls, query: { call: 'call-report-3', server: 'shop', q: 'sales_report', state: 'slow' }
    })
    expect(proofOf(mcpFinding('big_answer', { call_id: 'a' }))).toMatchObject({ query: { call: 'call-export' } })
  })

  it('a start, a server, a tool nobody called', () => {
    expect(proofOf(mcpFinding('did_not_start', { start_id: 's1' }))).toEqual({
      name: RouteName.McpServers, query: { server: 'srv-shop', start: 's1' }
    })
    expect(findingProof(mcpFinding('unreachable')).label).toBe('Open the server')
    expect(proofOf(mcpFinding('costly_unused'))).toEqual({ name: RouteName.McpTools, query: { server: 'srv-shop', name: 'sales_report' } })
  })

  it('the call that went well stands beside it', () => {
    expect(findingOther(mcpFinding('wrong_argument'))?.to).toMatchObject({ query: { call: 'call-PAID' } })
    expect(findingOther(mcpFinding('same_again'))?.to).toMatchObject({ query: { call: 'call-refund' } })
    expect(findingOther(mcpFinding('failed'))).toBeNull()
    expect(findingOther(mcpFinding('slow'))).toBeNull()
  })
})
