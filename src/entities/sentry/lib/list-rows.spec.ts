import { describe, expect, it } from 'vitest'
import type { SentryErrorGroup, SentryFeedback, SentryTrace } from '../types'
import { errorGroupRow, feedbackRow, listTime, traceRows } from './list-rows'

const trace = (more: Partial<SentryTrace>) =>
  ({ trace_id: 't1', transaction_name: 'POST /checkout', duration_ms: 100, span_count: 4, services: ['shop', 'mailer'], error_count: 0, status: 'ok', received_at: '2026-12-24T10:00:00Z', ...more }) as SentryTrace
const group = (more: Partial<SentryErrorGroup>) =>
  ({ fingerprint: 'f', exception_type: 'App\\\\Tax\\\\NoRate', exception_value: 'No tax rate', count: 3, level: 'error', sample_event_id: 'e1', first_seen: '2026-12-24T10:00:00Z', last_seen: '2026-12-24T11:00:00Z', ...more }) as SentryErrorGroup

describe('rows of the Sentry lists', () => {
  it('a trace: its time beside the slowest one, red with the reason when it failed', () => {
    const [slow, quick] = traceRows([trace({ duration_ms: 200, failed_spans: 2, error_count: 5 }), trace({ trace_id: 't2' })])
    expect(slow).toMatchObject({ id: 't1', bar: { share: 100, tone: 'err' }, summary: { state: '2 failed', tone: 'err', line: 'shop, mailer, 4 spans' } })
    expect(quick.bar).toEqual({ share: 50 })
    expect(quick.summary.state).toBeUndefined()
  })

  it('a trace without a name or a duration still has a row', () => {
    expect(traceRows([trace({ transaction_name: '', duration_ms: 0, services: undefined })])[0]).toMatchObject({ bar: { share: 0 }, summary: { title: 't1', line: '4 spans' } })
  })

  it('a group: the class alone, how often, orange until somebody opened it', () => {
    const row = errorGroupRow(group({}), () => false)
    expect(row).toMatchObject({ id: 'e1', count: 3, hot: true, summary: { title: 'NoRate', line: 'No tax rate' } })
    expect(row.summary.state).toBeUndefined()
    expect(errorGroupRow(group({ level: 'warning' }), () => true)).toMatchObject({ hot: false, summary: { state: 'warning', tone: 'warn' } })
    expect(errorGroupRow(group({ exception_type: '', message: 'Gateway slow' }), () => true).summary).toMatchObject({ title: 'Gateway slow', line: 'a message, not an exception' })
  })

  it('feedback: the words, who wrote them, and whether an error stands behind', () => {
    const item = { id: 'x', message: 'Button dead', name: 'Jane', email: '', url: 'https://shop.test/cart', event_id: '', received_at: '2026-12-24T10:00:00Z' } as SentryFeedback
    expect(feedbackRow(item)).toMatchObject({ to: { query: { id: 'x' } }, summary: { title: 'Button dead', line: 'Jane, on /cart' } })
    expect(feedbackRow({ ...item, name: '', event_id: 'e1' }).summary.line).toBe('Anonymous, with the error')
  })

  it('the clock of today, the date of another day, nothing for no time', () => {
    const now = new Date(2026, 11, 24, 12)
    expect(listTime(new Date(2026, 11, 24, 9, 5, 7).toISOString(), now)).toBe('09:05:07')
    expect(listTime(new Date(2026, 11, 23, 9, 5, 7).toISOString(), now)).toBe('23.12 09:05:07')
    expect(listTime('')).toBe('')
  })
})
