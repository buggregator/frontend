import { describe, expect, it } from 'vitest'
import { RouteName } from '@/shared/types'
import { mcpInsideMock, mcpModelTimelineMock, mcpServer, mcpServerMock, mcpServersMock, mcpStart, mcpTimelineMock } from '../mocks'
import { insideLink } from './inside-link'
import { endText, nameError, sortServers, startFailure, tellingLine, urlError } from './server-words'
import { answerLine, barOf, causeOf, modelAnswers, tellingCall, timelineLines, timelineScale } from './timeline-rows'

describe('servers', () => {
  it('those in trouble first, then by name', () => {
    expect(sortServers(mcpServersMock).map((s) => s.name)).toEqual(['stock', 'crm', 'files', 'pay', 'shop'])
    expect(sortServers([mcpServer(), mcpServer({ name: 'zoo', state: 'unreachable' })])[0].name).toBe('zoo')
  })

  it.each([
    ['Node: above the stack and the version', 'Error: no database\n    at x\n\nNode.js v22\n', 'Error: no database'],
    ['Python: under the traceback', 'Traceback (most recent call last):\n  File "a.py"\nConnectionRefusedError: [Errno 111]\n', 'ConnectionRefusedError: [Errno 111]'],
    ['nothing that looks like an error: the last line', 'starting\nno license\n\n', 'no license'],
    ['nothing', null, '']
  ])('what stderr says, %s', (_, stderr, said) => expect(tellingLine(stderr)).toBe(said))

  it('why a program did not start, and how often in a row', () => {
    expect(startFailure(mcpServerMock('srv-stock')!.starts)).toEqual({
      title: 'The program ended before its first answer.',
      said: 'Error: connect ECONNREFUSED 127.0.0.1:5432',
      how: 'Exit code 1 after 325 ms, the agent had asked initialize.',
      again: 'The last 2 starts ended the same way.'
    })
    const good = mcpStart({ state: 'ended', exit_code: 0 })
    expect(startFailure([mcpStart(), good, mcpStart()])?.again).toBe('')
    expect(startFailure([good, mcpStart()])).toBeNull()
    expect(startFailure([])).toBeNull()
    const missing = startFailure([mcpStart({ exit_code: 127, error: 'exec: "nod": not found', stderr: null })])
    expect(missing).toMatchObject({ title: 'The program could not be started.', said: 'exec: "nod": not found' })
  })

  it('how a run ended', () => {
    expect(endText(mcpStart({ exit_code: null, signal: 'SIGKILL' }))).toBe('Ended by SIGKILL')
    expect(endText(mcpStart({ exit_code: 0 }))).toBe('Exit code 0')
    expect(endText(mcpStart({ exit_code: null }))).toBe('Ended, nobody saw how')
    expect(endText(mcpStart({ exit_code: null, ended_at: null }))).toBe('')
  })

  it('the form: a name for an address, a key that is typed again', () => {
    expect(['shop', 'a-1'].map(nameError)).toEqual(['', ''])
    for (const bad of ['', 'Shop', '-a', 'mock', 'a'.repeat(41), 'a/b']) expect(nameError(bad)).not.toBe('')
    expect(urlError('https://a.test/mcp')).toBe('')
    for (const bad of ['', 'a.test/mcp', 'ftp://a.test', 'http://']) expect(urlError(bad)).not.toBe('')
    const shown = 'https://a.test/mcp?key=***'
    expect(urlError(shown, shown)).toBe('')
    expect(urlError('https://b.test/mcp?key=***', shown)).toContain('Type it again')
  })
})

describe('the timeline', () => {
  const { rows, total_ms: total } = mcpTimelineMock('run-pay')!

  it('each row hangs under its call; one call alone takes only its own', () => {
    expect(timelineLines(rows).map((l) => l.depth)).toEqual([0, 0, 1, 2])
    expect(timelineLines(rows, 'call-pay').map((l) => l.id)).toEqual(['call:call-pay', 'in:ev-bank', 'in:ev-error'])
  })

  it('rows that hang under each other in a ring do not hang the page', () => {
    const ring = rows.slice(2).map((row, i, all) => ({ ...row, parent: all[1 - i].id }))
    expect(timelineLines(ring)).toHaveLength(2)
  })

  it('the scale: the whole run, or from the start of the call to its end', () => {
    expect(timelineScale(timelineLines(rows), total, true)).toEqual({ from: 0, length: 5100 })
    const lines = timelineLines(rows, 'call-pay')
    const scale = timelineScale(lines, total, false)
    expect(scale).toEqual({ from: 2950, length: 16 })
    expect(barOf(lines[0], scale)).toEqual({ left: 0, width: 100, isMoment: false })
    expect(barOf(lines[2], scale)).toMatchObject({ left: 50, isMoment: true })
  })

  it('a call that still runs reaches the end', () => {
    const [line] = timelineLines([{ ...rows[0], start_ms: 2550, duration_ms: null }])
    expect(barOf(line, { from: 0, length: 5100 })).toEqual({ left: 50, width: 50, isMoment: false })
  })

  it('an answer with a certain call and a guessed one tells of the guess', () => {
    const rows = mcpModelTimelineMock().rows.map((row) =>
      row.id === 'call:call-PAID' ? { ...row, asked_by: { row: 'model:m2', tie: 'guess' as const } } : row)
    const answer = rows.find(({ id }) => id === 'model:m2')!
    expect(answerLine(answer, modelAnswers(rows))).toBe('answer 2, asked for 2 calls, 1 by a guess')
  })

  it('the cause: an exception before the request that failed', () => {
    expect(tellingCall(rows)).toBe('call-pay')
    expect(causeOf(rows, 'call-pay')?.title).toBe('Error: Bank answered 404 for order 77')
    expect(causeOf(rows.slice(0, 3), 'call-pay')?.word).toBe('404')
    expect(causeOf(rows, 'call-PAID')).toBeNull()
  })
})

it('inside: an event opens as an event, a row of the trace as the trace, a log line in the logs', () => {
  const [bank, error] = mcpInsideMock.items
  expect(insideLink(error, 't1')).toMatchObject({ name: RouteName.SentryExceptionDetail, params: { id: 'ev-error' } })
  expect(insideLink(bank, 't1')).toMatchObject({ name: RouteName.EventPage, params: { type: 'http-dump' } })
  expect(insideLink({ ...bank, type: null, kind: 'span' }, 't1')).toMatchObject({ name: RouteName.SentryTraceDetail })
  expect(insideLink({ ...bank, type: null, kind: 'log' }, 't1')).toMatchObject({ name: RouteName.Logs })
  expect(insideLink({ ...bank, type: null, kind: 'span' }, null)).toBeUndefined()
})
