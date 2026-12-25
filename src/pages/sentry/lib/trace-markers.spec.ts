import { describe, expect, it } from 'vitest'
import type { LogLine } from '@/entities/sentry'
import { RouteName, type ServerEvent } from '@/shared/types'
import { traceMarkers } from './trace-markers'

const START = '2026-11-22T10:00:00.000Z'
const at = (ms: number) => Date.parse(START) / 1000 + ms / 1000

const event = (type: string, payload: object, ms: number): ServerEvent<unknown> => ({
  uuid: `${type}-1`,
  type,
  payload,
  project: null,
  timestamp: at(ms)
})

describe('traceMarkers', () => {
  it('places a Monolog record by its own datetime, with its level as tone', () => {
    const [m] = traceMarkers(
      START,
      [event('monolog', { level_name: 'ERROR', message: 'OrderFailed', channel: 'app', datetime: '2026-11-22T10:00:00.362Z' }, 400)],
      [],
      []
    )
    expect(m).toMatchObject({
      lane: 'logs',
      atMs: 362,
      label: 'ERROR OrderFailed',
      tone: 'error',
      details: ['Monolog · app'],
      to: { name: RouteName.EventPage, params: { type: 'monolog', id: 'monolog-1' } }
    })
  })

  // #12641: it stood among the dumps too, «Dumps 2» for one dump.
  it('an error the server names twice is one moment', () => {
    const error = { id: 'sentry-1', exception_type: 'Oops', exception_value: '', message: '', received_at: START } as never
    expect(traceMarkers(START, [event('sentry', {}, 5)], [error], []).map(({ lane }) => lane)).toEqual(['events'])
  })

  it('places a mail and an HTTP dump by the time they were received', () => {
    const [mail, dump] = traceMarkers(
      START,
      [
        event('smtp', { subject: 'OpsAlert', to: [{ email: 'ops@example.com' }], from: [{ name: 'Shop', email: 'shop@example.com' }] }, 366),
        event('http-dump', { request: { method: 'POST', uri: '/hook' } }, 20)
      ],
      [],
      []
    )
    expect(mail).toMatchObject({ lane: 'mail', label: 'OpsAlert to ops@example.com', details: ['From: Shop <shop@example.com>', 'To: ops@example.com'] })
    expect(mail.atMs).toBeCloseTo(366, 0)
    expect(dump).toMatchObject({ lane: 'dumps', label: 'POST /hook' })
  })

  it('adds the trace errors and the Sentry and OTel logs', () => {
    const line = (over: Partial<LogLine>): LogLine => ({
      source: 'sentry', id: 'l1', level: 'warn', level_name: 'warn', body: 'slow', channel: '', service_name: '',
      trace_id: 't', span_id: '', timestamp: '2026-11-22T10:00:00.010Z', project: '', attributes: null, ...over
    })
    const markers = traceMarkers(
      START,
      [],
      [{ id: 'e1', exception_type: 'OrderFailedException', received_at: '2026-11-22T10:00:00.364Z' }],
      [line({}), line({ source: 'otel', id: 'l2', level: 'error', body: 'boom', service_name: 'api', timestamp: '2026-11-22T10:00:00.020Z' })]
    )
    expect(markers).toMatchObject([
      { lane: 'events', atMs: 364, tone: 'error', label: 'OrderFailedException', to: { name: RouteName.SentryExceptionDetail, params: { id: 'e1' } } },
      { lane: 'logs', atMs: 10, tone: 'warning', label: 'WARN slow', details: ['Sentry log'] },
      { lane: 'logs', atMs: 20, tone: 'error', label: 'ERROR boom', details: ['OpenTelemetry log · api'] }
    ])
  })

  // received_at is whole seconds: an error 205 ms into the request stood
  // before its start. The server's event_ts carries the event's own time.
  it('places an error by event_ts, by received_at on an older server', () => {
    const [byEventTs, byReceived] = traceMarkers(
      '2026-11-22T10:00:00.100Z',
      [],
      [
        { id: 'e1', exception_type: 'A', received_at: '2026-11-22T10:00:00Z', event_ts: '2026-11-22T10:00:00.305Z' },
        { id: 'e2', exception_type: 'B', received_at: '2026-11-22T10:00:01Z' }
      ],
      []
    )
    expect(byEventTs.atMs).toBe(205)
    expect(byReceived.atMs).toBe(900)
  })
})
