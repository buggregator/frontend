import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SentryTrace } from '@/entities/sentry/types'
import { RouteName } from '@/shared/types'
import TracePreviewPane from './trace-preview-pane.vue'

const trace: SentryTrace = {
  trace_id: 'abc123',
  transaction_id: 'x',
  transaction_name: 'POST /checkout',
  op: 'http.server',
  status: 'internal_error',
  duration_ms: 1800,
  span_count: 3,
  error_count: 3,
  received_at: new Date().toISOString(),
  preview_spans: [
    { span_id: 's1', op: 'db', description: 'SELECT stock', start_offset_ms: 0, duration_ms: 160, peer_type: 'db', is_error: false },
    { span_id: 's2', op: 'http', description: 'inventory.Reserve', start_offset_ms: 200, duration_ms: 1300, peer_type: 'http', is_error: true }
  ],
  sources: ['otel'],
  services: ['checkout-api', 'inventory-svc']
}

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })

const related = {
  trace_id: 'abc123',
  exceptions: [
    { id: 'e1', exception_type: 'RuntimeException', exception_value: 'stock service timed out', frame: { file: 'app/Stock.php', function: 'reserve', line: 42 }, received_at: '' }
  ],
  logs: [
    { id: 'l1', source: 'otel', level: 'error', body: 'inventory reservation failed', service_name: 'checkout-api', timestamp: '2026-12-10T10:00:00Z' },
    { id: 'l2', source: 'monolog', level: 'info', body: 'cart loaded', channel: 'app', timestamp: '2026-12-10T10:00:01Z' }
  ],
  logs_total: 2
}

const mountPane = () =>
  mount(TracePreviewPane, { props: { trace }, global: { stubs: { RouterLink: RouterLinkStub } } })

// Menu variant C (#9246, design #9236 C): the trace panel beside the list.
describe('TracePreviewPane', () => {
  const fetchMock = vi.fn()
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockReset()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('the trace in short: status, request, duration, services, its spans', async () => {
    fetchMock.mockResolvedValue(json(related))
    const wrapper = mountPane()
    await flushPromises()

    expect(wrapper.get('h2').text()).toBe('POST /checkout')
    expect(wrapper.get('.trace-preview__meta').text()).toContain('1.8 s · 3 spans · checkout-api, inventory-svc')
    expect(wrapper.get('.trace-preview__meta').text()).toContain('internal_error')
    expect(wrapper.text()).toContain('inventory.Reserve')
  })

  it('errors first, each a link to its exception; the logs under them', async () => {
    fetchMock.mockResolvedValue(json(related))
    const wrapper = mountPane()
    await flushPromises()

    const error = wrapper.get('[data-test="trace-preview-error"]')
    expect(error.text()).toContain('RuntimeException')
    expect(error.text()).toContain('stock service timed out · app/Stock.php:42')
    expect(error.findComponent(RouterLinkStub).props('to')).toEqual({
      name: RouteName.SentryExceptionDetail,
      params: { id: 'e1' }
    })

    const logs = wrapper.findAll('[data-test="trace-preview-log"]')
    expect(logs).toHaveLength(2)
    expect(logs[0].text()).toContain('inventory reservation failed')
  })

  it('«All logs of this trace» opens Logs filtered to it', async () => {
    fetchMock.mockResolvedValue(json(related))
    const wrapper = mountPane()
    await flushPromises()

    const link = wrapper.get('[data-test="trace-preview-logs"]')
    expect(link.text()).toBe('All logs of this trace')
    expect(wrapper.findAll('.trace-preview__count').at(-1)?.text()).toBe('2')
    expect(link.findComponent(RouterLinkStub).props('to')).toEqual({ name: RouteName.Logs, query: { trace: 'abc123', window: 'all' } })
    expect(
      wrapper.get('[data-test="trace-preview-open"]').findComponent(RouterLinkStub).props('to')
    ).toEqual({ name: RouteName.SentryTraceDetail, params: { traceId: 'abc123' } })
  })

  it('no errors: only the logs', async () => {
    fetchMock.mockResolvedValue(json({ ...related, exceptions: [] }))
    const wrapper = mountPane()
    await flushPromises()
    expect(wrapper.findAll('.trace-preview__heading').map((h) => h.text())).toEqual(['Logs 2'])
    expect(wrapper.findAll('[data-test="trace-preview-log"]')).toHaveLength(2)
  })

  it('an older server without the route: says so, the links stay', async () => {
    fetchMock.mockResolvedValue(new Response('<html></html>', { headers: { 'content-type': 'text/html' } }))
    const wrapper = mountPane()
    await flushPromises()
    expect(wrapper.find('[data-test="trace-preview-unsupported"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="trace-preview-logs"]').exists()).toBe(true)
  })

  it('a failed request: error with a retry', async () => {
    fetchMock.mockResolvedValueOnce(new Response('x', { status: 500 })).mockResolvedValueOnce(json(related))
    const wrapper = mountPane()
    await flushPromises()
    expect(wrapper.text()).toContain('Could not load the errors and logs')

    await wrapper.get('.status-panel button, button[data-test="status-panel-action"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="trace-preview-error"]').exists()).toBe(true)
  })

  it('Esc or the close button closes it', async () => {
    fetchMock.mockResolvedValue(json(related))
    const wrapper = mountPane()
    await wrapper.get('[data-test="trace-preview-close"]').trigger('click')
    await wrapper.trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('close')).toHaveLength(2)
  })
})
