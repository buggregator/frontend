import { describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { broadcastInvalidJsonMock, broadcastMultiChannelMock } from '@/entities/broadcast/mocks'
import { htmlReportMock } from '@/entities/html/mocks'
import { httpDumpMock, httpDumpProxy4xxMock, httpDumpProxyErrorMock } from '@/entities/http-dump/mocks'
import { inspectorMock } from '@/entities/inspector/mocks'
import { mcpRunEventMock, mcpStartEventMock } from '@/entities/mcp-event/mocks'
import { monologErrorMock, monologInfoMock } from '@/entities/monolog/mocks'
import { mqttEventMock, mqttRefusedEventMock } from '@/entities/mqtt-event/mocks'
import { pluginCardMock } from '@/entities/plugin/mocks'
import { profilerMock } from '@/entities/profiler/mocks'
import * as rayMocks from '@/entities/ray/mocks'
import { sentryGoMessageMock, sentryLaravelMock } from '@/entities/sentry/mocks'
import { smsTwilioMock, smsTwilioWarningsMock } from '@/entities/sms/mocks'
import { smtpInviteMock, smtpRejectedDataMock, smtpWelcomeMock } from '@/entities/smtp/mocks'
import { varDumpObjectMock, varDumpStringMock } from '@/entities/var-dump/mocks'
import { xdebugTraceMock } from '@/entities/xdebug-trace/mocks'
import { EventTypes, type ServerEvent } from '@/shared/types'
import { eventSummary, SUMMARIES } from './event-summary'

const of = (mock: unknown) => eventSummary(mock as ServerEvent<unknown>)
const event = (type: string, payload: unknown) => of({ uuid: '1', type, payload, project: null, timestamp: 1 })
const csp = { format: 'csp-report', reports: [{ type: 'csp-violation', url: 'https://shop.test/cart', directive: 'script-src', blocked: 'inline' }] }

describe('eventSummary', () => {
  it('knows every type the app knows', () => {
    const known = [...Object.keys(SUMMARIES), EventTypes.XdebugTrace].sort()
    expect(known).toEqual(Object.values(EventTypes).sort())
  })

  it.each([
    ['sentry', sentryLaravelMock], ['sentry message', sentryGoMessageMock], ['monolog', monologInfoMock],
    ['http', httpDumpMock], ['inspector', inspectorMock], ['profiler', profilerMock], ['sms', smsTwilioMock],
    ['smtp', smtpWelcomeMock], ['invite', smtpInviteMock], ['var-dump', varDumpObjectMock], ['broadcast', broadcastMultiChannelMock],
    ['html', htmlReportMock], ['plugin', pluginCardMock], ['xdebug', xdebugTraceMock],
    ['mcp call', mcpRunEventMock], ['mcp start', mcpStartEventMock],
    ['mqtt', mqttEventMock], ['mqtt refused', mqttRefusedEventMock],
    ...Object.entries(rayMocks).filter(([, m]) => (m as { type?: string })?.type === 'ray')
  ])('%s: a kind, a title and a line, without markup', (_, mock) => {
    const { kind, title, line, code = '' } = of(mock)
    expect(kind).toBeTruthy()
    expect(title.trim()).toBeTruthy()
    expect(line).toBeTruthy()
    expect(`${title} ${line} ${code}`).not.toMatch(/sf-dump|undefined|\[object|NaN/)
  })

  it('an error is always red, a message as loud as its level', () => {
    expect(of(sentryLaravelMock).tone).toBe('err')
    const message = (level?: string) => event('sentry', { message: 'Gateway slow', level })
    expect(message('warning')).toMatchObject({ kind: 'Message', title: 'Gateway slow', state: 'warning', tone: 'warn' })
    expect(message('info')).toMatchObject({ state: undefined, tone: undefined })
    expect(message('fatal').tone).toBe('err')
  })

  it('a log says its level and channel', () => {
    expect(of(monologErrorMock)).toMatchObject({ kind: 'Log', state: 'error', tone: 'err' })
    expect(of(monologErrorMock).line).toMatch(/^channel /)
    expect(of(monologInfoMock)).toMatchObject({ state: undefined, tone: undefined })
  })

  it('a dump with a label is named by it, without one by its value', () => {
    const dump = (label: string | null) =>
      event('var-dump', { payload: { type: 'integer', value: 42, label }, context: { source: { file: '/app/src/Cart.php', line: 25 } } })
    expect(dump(null)).toMatchObject({ title: '42', mono: true, line: 'var_dump, src/Cart.php:25' })
    expect(dump('$total')).toMatchObject({ title: '$total', code: '42' })
    // One place in a loop: equal, whatever the values.
    expect(dump('$total').same).toBe('$total src/Cart.php:25')
    expect(of(varDumpStringMock).title).not.toBe('')
  })

  it('a boolean of the server is a word', () => {
    const bool = (value: string) => event('var-dump', { payload: { type: 'boolean', value, label: null }, context: {} }).title
    expect([bool('1'), bool('0')]).toEqual(['true', 'false'])
  })

  it.each([
    ['a job as JSON', { type: 'job_event', content: { job: { class: 'App\\Jobs\\SendReceipt', order: 42 } } }, 'App\\Jobs\\SendReceipt'],
    ['objects', { type: 'log', content: { values: [{ a: 1 }] } }, '{"a":1}'],
    ['false and null', { type: 'log', content: { values: [false, null, 2] } }, 'false, null, 2'],
    ['null alone', { type: 'log', content: { values: [null] } }, 'null'],
    ['a boolean with its name', { type: 'custom', content: { label: 'Boolean', content: false } }, 'false']
  ])('Ray: %s', (_, payload, title) => {
    expect(event('ray', { payloads: [payload] }).title).toBe(title)
  })

  it('Ray: a counter shows its last call', () => {
    expect(of(rayMocks.rayCounterMock).title).toBe('Called 8 times.')
    expect(of(rayMocks.rayHtmlMock).title).toBe('HTML')
  })

  it('an error without a type is named by its text', () => {
    expect(event('sentry', { exception: { values: [{ value: 'Cart is empty' }] } })).toMatchObject({ title: 'Cart is empty' })
  })

  it('a mail without To says nothing about it: Cc and Bcc are not in the feed', () => {
    expect(event('smtp', { subject: 'Hi', from: [], to: [] }).line).toBe('')
  })

  it('a mail says the beginning of its text, without one to whom it went', () => {
    const mail = { subject: 'Hi', from: [], to: [{ email: 'anna@example.com' }] }
    expect(event('smtp', { ...mail, excerpt: 'Hi Anna,\n\nyour order left.' }).line).toBe('Hi Anna, your order left.')
    expect(event('smtp', mail).line).toBe('to anna@example.com')
    const refused = { ...smtpRejectedDataMock.payload, excerpt: 'Hi Anna' }
    expect(event('smtp', refused).line).toMatch(/by the rule/)
  })

  it('a transaction that ended with an error is red without an error item too', () => {
    const [transaction] = inspectorMock.payload as object[]
    expect(event('inspector', [{ ...transaction, result: '500' }])).toMatchObject({ state: '500', tone: 'err' })
  })

  it('a mail a rule refused says so', () => {
    expect(of(smtpRejectedDataMock).tone).toBe('err')
    expect(of(smtpRejectedDataMock).state).toMatch(/rejected/)
    expect(of(smtpRejectedDataMock).line).toMatch(/by the rule/)
    expect(of(smtpInviteMock).line).toMatch(/an invitation/)
  })

  it('an HTTP call says who answered and how', () => {
    expect(of(httpDumpProxy4xxMock)).toMatchObject({ tone: 'warn' })
    expect(of(httpDumpProxy4xxMock).line).toMatch(/through the proxy/)
    expect(of(httpDumpProxyErrorMock).tone).toBe('err')
    expect(of(httpDumpMock).state).toBeUndefined()
  })

  it('a warning of an SMS, a broadcast or a browser is in words', () => {
    expect(of(smsTwilioWarningsMock)).toMatchObject({ state: 'check it', tone: 'warn' })
    expect(of(broadcastInvalidJsonMock)).toMatchObject({ state: 'check it', tone: 'err' })
    expect(event('csp', csp)).toMatchObject({ title: 'An inline script was blocked', line: 'on shop.test/cart', tone: 'err' })
  })

  it('a type or a payload nobody expected costs only its row', () => {
    expect(event('telegram', {})).toMatchObject({ kind: 'telegram', title: 'telegram' })
    expect(event('sms', null)).toMatchObject({ line: 'Its content could not be read' })
  })

  it('is read once, and again when the server updates the event', () => {
    const first = { ...smsTwilioMock } as unknown as ServerEvent<unknown>
    expect(eventSummary(reactive(first))).toBe(eventSummary(first))
    const next = { ...first, payload: { ...(first.payload as object), message: 'Another text' } }
    expect(eventSummary(next).title).toBe('Another text')
  })
})
