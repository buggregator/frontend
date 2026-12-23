import { expect, it } from 'vitest'
import type { SentryMetric } from '@/entities/sentry/types'
import { metricItem } from '../mocks'
import { toValueRows } from './value-rows'

const value = (id: string, v: number, attributes: Record<string, unknown> = {}) =>
  ({
    id,
    value: v,
    unit: '',
    metric_ts: '2026-12-23T12:00:00Z',
    trace_id: '',
    attributes
  }) as unknown as SentryMetric

it('shows what a running total added, per series and after a restart', () => {
  const item = metricItem({ temporality: 'cumulative' })
  const rows = toValueRows(item, [
    value('5', 2, { status: 'ok' }),
    value('4', 9, { status: 'ok' }),
    value('3', 50, { status: 'error' }),
    value('2', 6, { status: 'ok' })
  ])
  expect(rows.map((r) => r.change)).toEqual(['+2', '+3', null, null])
})

it('reads the attributes of both senders and hides their own', () => {
  const attributes = { plan: { value: 'pro', type: 'string' }, n: 3, 'otel.count': 7 }
  const [row] = toValueRows(metricItem(), [value('1', 1, attributes)])
  expect(row.attributes).toEqual([
    { key: 'plan', value: 'pro' },
    { key: 'n', value: '3' }
  ])
  expect(row.count).toBe('7')
})
