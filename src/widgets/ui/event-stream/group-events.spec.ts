import { describe, expect, it } from 'vitest'
import type { SentryTrace } from '@/entities/sentry/types'
import type { ServerEvent } from '@/shared/types'
import { foldLines, MAX_LINES } from './fold-lines'
import { groupEvents, traceIdOf } from './group-events'
import { groupHead, hasHead } from './group-head'

let n = 0
const event = (type: string, at: number, trace?: string, payload: object = {}, over = {}): ServerEvent<unknown> => ({
  uuid: `e${++n}`, type, project: 'shop', timestamp: at, payload, ...(trace ? { facets: { trace: [trace] } } : {}), ...over
})
const error = (at: number, trace?: string, type = 'PaymentTimeout') =>
  event('sentry', at, trace, { exception: { values: [{ type, value: 'No answer' }] } })
const log = (at: number, trace?: string, level = 200) =>
  event('monolog', at, trace, { message: `Line ${at}`, channel: 'app', level, context: {}, extra: {} })
const mail = (at: number, trace?: string, subject = `Mail ${at}`) =>
  event('smtp', at, trace, { subject, to: [{ email: 'anna@example.com' }] })
const dump = (at: number, trace?: string, line = 44, value = `${at}`) =>
  event('var-dump', at, trace, { payload: { type: 'integer', value, label: null }, context: { source: { file: '/app/src/List.php', line } } })
const trace = (over: Partial<SentryTrace> = {}) =>
  ({ trace_id: 't1', transaction_name: 'POST /checkout', op: 'http.server', status: 'ok', duration_ms: 5148, ...over }) as SentryTrace

// The feed gives the newest first.
const stream = (...events: ServerEvent<unknown>[]) => [...events].reverse()
const titles = (events: ServerEvent<unknown>[]) => foldLines(events).map((l) => l.summary.title)

// B-text.md, «Как события собираются в группы», a block per row.
describe('one trace id: one group', () => {
  it('holds all its events, the error first, then as they happened', () => {
    const [group, ...others] = groupEvents(stream(mail(10, 't1'), dump(11, 't1'), error(12, 't1')))
    expect(others).toEqual([])
    expect(group.lines.map((l) => l.type)).toEqual(['sentry', 'smtp', 'var-dump'])
  })

  it('stands at the time of its first event and does not jump when more come', () => {
    const [a, b, c] = [mail(10, 'a'), mail(20, 'b'), mail(30, 'a')]
    expect(groupEvents(stream(a, b)).map((g) => g.traceId)).toEqual(['b', 'a'])
    expect(groupEvents(stream(a, b, c)).map((g) => g.traceId)).toEqual(['b', 'a'])
  })

  it('stays there when its first event is deleted or falls out of the list', () => {
    const since = new Map<string, number>()
    const [a, b, c] = [mail(10, 'a'), mail(20, 'b'), mail(30, 'a')]
    groupEvents(stream(a, b, c), { since })
    expect(groupEvents(stream(b, c), { since }).map((g) => g.traceId)).toEqual(['b', 'a'])
  })

  // #12641: one failed checkout stood twice.
  it('also when its events were sent to two projects', () => {
    const other = event('smtp', 11, 't1', { subject: 'x' }, { project: 'stock' })
    expect(groupEvents(stream(mail(10, 't1'), other))).toHaveLength(1)
  })

  it('finds the id in the payload when the server gives no facet', () => {
    expect(traceIdOf(event('sentry', 1, undefined, { trace_id: 'p' }))).toBe('p')
    expect(traceIdOf(event('sentry', 1, undefined, { contexts: { trace: { trace_id: 'c' } } }))).toBe('c')
    expect(traceIdOf(event('monolog', 1, undefined, { extra: { trace_id: 'x' }, context: null }))).toBe('x')
    expect(traceIdOf(event('inspector', 1, undefined, [] as never))).toBeUndefined()
  })
})

describe('no trace id: a row of its own', () => {
  it('equal ones do not fold across events that nothing ties', () => {
    const groups = groupEvents(stream(mail(10, undefined, 'Same'), mail(11, undefined, 'Same')))
    expect(groups).toHaveLength(2)
    expect(groups.every((g) => !hasHead(g, undefined))).toBe(true)
  })

  it('an event without a time stands beside its neighbour', () => {
    const events = stream(mail(10), event('ray', 0, undefined, { payloads: [] }), mail(30))
    expect(groupEvents(events).map((g) => g.lines[0].type)).toEqual(['smtp', 'ray', 'smtp'])
  })

  it('a single event of a trace nobody stored is a plain row, of a stored one a request', () => {
    const [group] = groupEvents([error(10, 't1')])
    expect(hasHead(group, undefined)).toBe(false)
    expect(hasHead(group, trace())).toBe(true)
  })
})

describe('very many events of one request', () => {
  it('equal ones are one row with a count, dumps by their place in the code', () => {
    const lines = foldLines([...Array(214)].map((_, i) => dump(i, 't1')))
    expect(lines).toHaveLength(1)
    expect(lines[0].count).toBe(214)
    expect(foldLines([dump(1, 't1', 44), dump(2, 't1', 45)])).toHaveLength(2)
  })

  it('logs are one row that says what is wrong in them; it opens the failed one', () => {
    const [line] = foldLines([log(1), log(2, 't1', 400), log(3, 't1', 300), log(4)])
    expect(line.summary).toMatchObject({ title: '4 logs', line: '1 error, 1 warning', tone: 'err' })
    expect(line.target.timestamp).toBe(2)
    expect(titles([log(7)])).toEqual(['Line 7'])
  })

  it('never more than five rows: the type with the most rows folds first', () => {
    const lines = foldLines([error(1), ...[2, 3, 4, 5, 6, 7].map((at) => mail(at)), dump(8, 't', 1), dump(9, 't', 2)])
    expect(lines.map((l) => l.summary.title)).toEqual(['PaymentTimeout', '6 mails', '8', '9'])
  })

  it('five types and more: the last row names the rest', () => {
    const types = ['sms', 'http-dump', 'html', 'csp', 'broadcast', 'profiler']
    const lines = foldLines([error(1), ...types.map((type, i) => event(type, i + 2, 't1', {}))])
    expect(lines).toHaveLength(MAX_LINES)
    expect(lines[4].summary.title).toBe('3 more')
    expect(lines.flatMap((l) => l.events)).toHaveLength(7)
  })

  it('different errors are the last to fold', () => {
    const lines = foldLines([...['A', 'B', 'C', 'D'].map((type) => error(1, 't', type)), mail(2), mail(3)])
    expect(lines.map((l) => l.summary.title)).toEqual(['A', 'B', 'C', 'D', '2 mails'])
  })

  it('a row keeps its id while equal ones join it', () => {
    const events = [dump(1, 't1'), dump(2, 't1')]
    expect(foldLines(events.slice(0, 1))[0].id).toBe(foldLines(events)[0].id)
  })
})

describe('the request is still running', () => {
  const [group] = groupEvents(stream(mail(100, 't1'), mail(104, 't1')))

  it('until its root is stored: the time so far', () => {
    expect(groupHead(group, undefined, 110)).toMatchObject({ isRunning: true, duration: '10 s' })
    expect(groupHead(group, trace(), 110)).toMatchObject({ isRunning: false, duration: '5.1 s' })
  })

  it('or until 30 seconds of silence: the time it surely took, with a plus', () => {
    expect(groupHead(group, undefined, 133.9).isRunning).toBe(true)
    expect(groupHead(group, undefined, 134)).toMatchObject({ isRunning: false, duration: '4.0 s+' })
  })

  it('a trace without its root runs until the silence, then its time is «at least»', () => {
    const part = trace({ has_root: false })
    expect(groupHead(group, part, 110)).toMatchObject({ isRunning: true, duration: '10 s', name: '/checkout' })
    expect(groupHead(group, part, 134)).toMatchObject({ isRunning: false, duration: '5.1 s+' })
    expect(groupHead(group, trace({ has_root: false, duration_ms: 900 }), 134).duration).toBe('4.0 s+')
    expect(groupHead(group, trace({ has_root: true }), 110)).toMatchObject({ isRunning: false, duration: '5.1 s' })
  })
})

describe('a job the request queued', () => {
  it('is in the group of the request: they share the trace', () => {
    const groups = groupEvents(stream(error(10, 't1'), mail(20, 't2'), log(70, 't1')))
    expect(groups.map((g) => g.events.length)).toEqual([1, 2])
  })
})

describe('groupHead', () => {
  const [group] = groupEvents(stream(mail(100, 't1'), mail(104, 't1')))
  it.each([
    ['POST /checkout', 'http.server', 'POST', '/checkout'],
    ['App\\Jobs\\RefundPayment', 'queue.process', 'JOB', 'RefundPayment'],
    ['report:month', 'console.command', 'CLI', 'report:month'],
    ['checkout', 'http.server', '', 'checkout']
  ])('%s', (name, op, verb, short) => {
    expect(groupHead(group, trace({ transaction_name: name, op }), 200)).toMatchObject({ verb, name: short, fullName: name })
  })

  it('says how it ended by its root, not by a log line inside', () => {
    expect(groupHead(group, trace({ status: 'error', root_status: 'ok' }), 200).state).toEqual({ text: 'ok', tone: 'ok' })
    expect(groupHead(group, trace({ root_status: 'internal_error' }), 200).state).toEqual({ text: 'internal error', tone: 'err' })
    expect(groupHead(group, trace({ status: 'error' }), 200).state).toEqual({ text: 'failed', tone: 'err' })
  })

  it('without a trace it is named by the profile of the request, if there is one', () => {
    const profile = event('profiler', 101, 't1', { tags: { url: 'GET /cart' }, peaks: {} })
    expect(groupHead(groupEvents(stream(mail(100, 't1'), profile))[0], undefined, 200)).toMatchObject({ verb: 'GET', name: '/cart' })
    expect(groupHead(group, undefined, 200).name).toBe('Request')
  })
})

it('500 events are grouped within a frame', () => {
  const events = stream(...[...Array(500)].map((_, i) => (i % 3 ? log(i, `t${i % 40}`) : dump(i, `t${i % 40}`))))
  groupEvents(events)
  const from = performance.now()
  for (let i = 0; i < 10; i++) groupEvents(events)
  expect((performance.now() - from) / 10).toBeLessThan(16)
})
