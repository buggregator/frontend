import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { SentrySpan } from '../../types'
import TraceCallGraph from './trace-call-graph.vue'
import TraceInsight from './trace-insight.vue'
import TraceTimeBreakdown from './trace-time-breakdown.vue'

const span = (id: string, parent: string | null, service: string, start: number, duration: number, extra: Partial<SentrySpan> = {}): SentrySpan => ({
  span_id: id,
  parent_span_id: parent,
  op: 'http.server',
  description: id,
  status: 'ok',
  start_offset_ms: start,
  duration_ms: duration,
  peer_type: null,
  peer_address: null,
  is_error: false,
  service_name: service,
  ...extra
})

const spans = [
  span('root', null, 'shop-web', 0, 372),
  span('call', 'root', 'checkout-api', 30, 300, { is_error: true, op: 'http.client' }),
  span('charge', 'call', 'payments-worker', 50, 900)
]

describe('TraceTimeBreakdown (#6533)', () => {
  const w = mount(TraceTimeBreakdown, { props: { spans } })

  it('lists services by own time', () => {
    const rows = w.findAll('[data-test="time-service"]').map((r) => r.text())
    expect(rows[0]).toContain('payments-worker')
    expect(rows[0]).toContain('900 ms')
  })

  it('an operation says whose it is; one service alone is not repeated', () => {
    expect(w.findAll('[data-test="time-operation"]')[0].text()).toBe('chargepayments-worker900 ms')
    const one = mount(TraceTimeBreakdown, { props: { spans: [span('a', null, 'shop', 0, 10), span('b', 'a', 'shop', 0, 4)] } })
    expect(one.findAll('[data-test="time-operation"]')[0].text()).toBe('a6 ms')
  })

  it('an operation is a button that opens its span in the waterfall', async () => {
    await w.findAll('[data-test="time-operation"]')[0].trigger('click')
    expect(w.emitted('show-in-waterfall')?.[0]).toEqual(['charge'])
  })
})

describe('TraceCallGraph (#12557)', () => {
  it('a box per service with its time, a press opens its span', async () => {
    const w = mount(TraceCallGraph, { props: { spans } })
    const boxes = w.findAll('[data-test="call-node"]')
    expect(boxes.map((b) => b.text())).toEqual(['shop-web372 ms', 'checkout-api300 ms', 'payments-worker900 ms'])
    expect(boxes[2].attributes('aria-label')).toContain('took the most time')
    expect(w.findAll('[data-test="call-edge"]')).toHaveLength(2)
    await boxes[1].trigger('click')
    expect(w.emitted('show-in-waterfall')?.[0]).toEqual(['call'])
  })
})

describe('TraceInsight (#6533)', () => {
  it('says which service kept working after its caller gave up', () => {
    const text = mount(TraceInsight, { props: { spans } }).text()
    expect(text).toContain('payments-worker kept working 620 ms after checkout-api gave up.')
    expect(text).toContain('checkout-api waited 300 ms and failed')
  })

  it('renders nothing without such a call', () => {
    expect(mount(TraceInsight, { props: { spans: spans.slice(0, 1) } }).find('[data-test="trace-insight"]').exists()).toBe(false)
  })
})
