import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { SentryTrace } from '../../types'
import TraceTable from './trace-table.vue'

const trace = (over: Partial<SentryTrace> = {}): SentryTrace => ({
  trace_id: 't1',
  transaction_id: 'x',
  transaction_name: 'POST /checkout',
  op: 'http.server',
  status: 'internal_error',
  duration_ms: 1800,
  span_count: 3,
  error_count: 3,
  received_at: new Date().toISOString(),
  preview_spans: [],
  sources: ['otel'],
  services: ['checkout-api', 'inventory-svc'],
  ...over
})

const mountTable = (traces: SentryTrace[]) =>
  mount(TraceTable, { props: { traces }, global: { stubs: { RouterLink: RouterLinkStub } } })

// The Traces section list (#9245, design #9236 A).
describe('TraceTable', () => {
  it('a failed trace: red status with an icon and the word, errors, the route set apart', () => {
    const row = mountTable([trace()]).get('[data-test="trace-row"]')

    const status = row.get('[data-test="trace-row-status"]')
    expect(status.text()).toBe('⊗ internal_error')
    expect(status.classes()).toContain('trace-table__status--error')
    expect(row.get('[data-test="trace-row-errors"]').text()).toBe('⚠ 3 errors')
    expect(row.get('.trace-table__method').text()).toBe('POST')
    expect(row.get('.trace-table__route').text()).toBe('/checkout')
    expect(row.get('.trace-table__service').text()).toBe('checkout-api → inventory-svc')
    expect(row.get('.trace-table__source').text()).toBe('OTel')
    expect(row.get('.trace-table__duration-value').text()).toBe('1.8 s')
  })

  it('an ok trace with one span and no errors', () => {
    const row = mountTable([trace({ status: 'ok', span_count: 1, error_count: 0 })]).get('[data-test="trace-row"]')

    expect(row.get('[data-test="trace-row-status"]').classes()).toContain('trace-table__status--ok')
    expect(row.get('.trace-table__spans').text()).toBe('1 span')
    expect(row.find('[data-test="trace-row-errors"]').exists()).toBe(false)
    expect(row.get('.trace-table__no-errors').text()).toContain('no errors')
  })

  it('a job is named by its op and name, no method', () => {
    const row = mountTable([trace({ op: 'queue.process', transaction_name: 'App\\Jobs\\SendInvoice' })]).get(
      '[data-test="trace-row"]'
    )

    expect(row.get('.trace-table__op').text()).toBe('queue.process')
    expect(row.find('.trace-table__method').exists()).toBe(false)
  })

  it('each row opens the trace page; the slowest fills the bar', () => {
    const w = mountTable([trace({ trace_id: 'slow', duration_ms: 2000 }), trace({ trace_id: 'fast', duration_ms: 500 })])
    const links = w.findAllComponents(RouterLinkStub)

    expect(links[0].props('to')).toEqual({ name: 'sentry-trace-detail', params: { traceId: 'slow' } })
    const fills = w.findAll('.trace-table__bar-fill').map((f) => (f.element as HTMLElement).style.width)
    expect(fills).toEqual(['100%', '25%'])
  })
})
