import type { SentrySpan, SentryTraceDetail } from '@/entities/sentry/types'
import type { RelatedItem } from '@/shared/lib/request-context'

// One failed checkout for the specs: what the server answers about it.
const START = Date.parse('2026-12-25T10:00:00.000Z')

export const item = (id: string, at: number, over: Partial<RelatedItem> = {}): RelatedItem => ({
  id, time: new Date(START + at).toISOString(), offset_ms: at, kind: 'log', trace_id: 't1', matched_by: 'trace', ...over
})

export const ITEMS: RelatedItem[] = [
  item('tx', 0, { kind: 'transaction', title: 'http.server POST /checkout', duration_ms: 5000 }),
  item('otel', 10, { title: 'Checkout started' }),
  item('call', 60, { kind: 'span', is_error: true, title: 'POST payments' }),
  item('err', 4900, { kind: 'exception', type: 'sentry', title: 'PaymentTimeout', is_error: true, matched_by: 'anchor' }),
  item('mail', 4950, { kind: 'mail', type: 'smtp', title: 'Payment failed' })
]

const span = (id: string, op: string, at: number, took: number, over: Partial<SentrySpan> = {}): SentrySpan => ({
  span_id: id, parent_span_id: 'root', op, description: id, status: 'ok', start_offset_ms: at, duration_ms: took,
  peer_type: null, peer_address: null, is_error: false, service_name: 'shop', ...over
})

export const detail = (spans: SentrySpan[] = []): SentryTraceDetail => ({
  trace_id: 't1',
  transaction: {
    id: 'tx', transaction_name: 'POST /checkout', op: 'http.server', status: 'internal_error',
    start_ts: new Date(START).toISOString(), end_ts: '', duration_ms: 5000, span_id: 'root', service_name: 'shop'
  },
  spans,
  related_errors: [],
  related_log_count: 1
})
export { span }

export const answer = (items: RelatedItem[], over = {}) => ({
  trace_ids: ['t1'], items, nearby: [], counts: {}, truncated: false, ...over
})
