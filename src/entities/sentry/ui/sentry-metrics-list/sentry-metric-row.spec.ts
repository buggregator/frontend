import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { SentryMetric } from '../../types'
import SentryMetricRow from './sentry-metric-row.vue'

const metric = (over: Partial<SentryMetric> = {}): SentryMetric => ({
  id: 'm1',
  name: 'http.server.duration',
  type: 'distribution',
  value: 25,
  unit: 'ms',
  trace_id: '',
  span_id: '',
  metric_ts: '2026-11-20T10:00:00Z',
  attributes: null,
  ...over
})

const render = (over?: Partial<SentryMetric>) =>
  mount(SentryMetricRow, {
    props: { metric: metric(over) },
    global: { stubs: { RouterLink: RouterLinkStub } }
  })

describe('SentryMetricRow', () => {
  it('shows the service when the server sends one', () => {
    const service = render({ source: 'otel', service_name: 'checkout-api' }).get('[data-test="metric-service"]')
    expect(service.text()).toBe('checkout-api')
    expect(service.attributes('title')).toBe('checkout-api')
  })

  it.each([undefined, null, ''])('no service (%s): nothing in its place', (service_name) => {
    expect(render({ service_name }).find('[data-test="metric-service"]').exists()).toBe(false)
  })

  it('the row lists only the app’s own attributes; sentry.* and otel.* are in the details', async () => {
    const wrapper = render({
      attributes: {
        'otel.resource': { 'service.name': 'checkout-api' },
        'otel.bucket_counts': [1, 2],
        'sentry.environment': { type: 'string', value: 'local' },
        status: 'error'
      }
    })
    expect(wrapper.findAll('.metric-row__attr-chip').map((c) => c.text())).toEqual(['status=error'])

    await wrapper.trigger('click')
    const keys = wrapper.findAll('.metric-row__attr-key').map((k) => k.text())
    expect(keys).toEqual(['otel.resource', 'otel.bucket_counts', 'sentry.environment', 'status'])
  })
})
