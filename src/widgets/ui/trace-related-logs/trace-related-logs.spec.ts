import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { LogLine } from '@/entities/sentry/lib'
import TraceRelatedLogs from './trace-related-logs.vue'

const getTraceLogs = vi.fn()
vi.mock('@/entities/sentry/lib', async (importOriginal) => {
  const { computed } = await import('vue')
  return {
    ...(await importOriginal<typeof import('@/entities/sentry/lib')>()),
    useSentryRequests: () => ({ getTraceLogs }),
    useKnownTrace: () => computed(() => true)
  }
})

// A row of GET /api/logs: Monolog (no span, a channel), Sentry or OTel.
const line = (id: string, ms: number, over: Partial<LogLine> = {}): LogLine => ({
  source: 'sentry',
  id,
  level: 'info',
  level_name: 'info',
  body: `body ${id}`,
  channel: '',
  service_name: 'checkout-api',
  trace_id: 't1',
  span_id: '',
  timestamp: `2026-11-20T10:00:00.${String(ms).padStart(3, '0')}Z`,
  project: 'default',
  attributes: { 'http.route': '/orders' },
  ...over
})
const monolog = (id: string, ms: number, over: Partial<LogLine> = {}) =>
  line(id, ms, {
    source: 'monolog',
    level: 'warn',
    level_name: 'WARNING',
    channel: 'payments',
    service_name: '',
    attributes: { context: { order: 7 }, extra: {} },
    ...over
  })

const render = (props: { spanId?: string } = {}) =>
  mount(TraceRelatedLogs, {
    props: { traceId: 't1', spanIds: new Set(['s1']), ...props },
    global: { stubs: { RouterLink: { props: ['to'], template: '<a class="router-link"><slot /></a>' } } }
  })

const rows = (w: ReturnType<typeof render>) => w.findAll('.log-row')

describe('TraceRelatedLogs (#6533 related-logs)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    getTraceLogs.mockReset()
  })

  it('lists Monolog, Sentry and OTel lines oldest first, with level, source and channel or service', async () => {
    getTraceLogs.mockResolvedValue({
      data: [
        line('o1', 300, { source: 'otel', level: 'error', level_name: 'ERROR', service_name: 'billing' }),
        monolog('m1', 200),
        line('s1', 100)
      ],
      meta: { total: 3 }
    })
    const w = render()
    await flushPromises()
    expect(getTraceLogs).toHaveBeenCalledWith('t1', 1, undefined)
    const r = rows(w)
    expect(r.map((x) => x.attributes('data-source'))).toEqual(['sentry', 'monolog', 'otel'])
    expect(r.map((x) => x.get('[data-test="log-message"]').text())).toEqual(['body s1', 'body m1', 'body o1'])
    expect(r[1].get('[data-test="log-level"]').text()).toBe('Warn')
    expect(r[1].get('[data-test="log-level"]').attributes('title')).toBe('WARNING')
    expect(r[1].get('[data-test="log-source"]').text()).toBe('Monolog')
    expect(r[1].get('[data-test="log-origin"]').text()).toBe('payments')
    expect(r[2].get('[data-test="log-source"]').text()).toBe('OTel')
    expect(r[2].get('[data-test="log-origin"]').text()).toBe('billing')
    expect(r[2].classes()).toContain('log-row--error')
    // No link to the trace the page shows.
    expect(w.find('[data-test="log-trace-link"]').exists()).toBe(false)
    expect(w.find('[data-test="trace-logs-more"]').exists()).toBe(false)
  })

  it('a Monolog and a Sentry line with the same id are two rows', async () => {
    getTraceLogs.mockResolvedValue({ data: [monolog('x', 1), line('x', 2)], meta: { total: 2 } })
    const w = render()
    await flushPromises()
    expect(rows(w)).toHaveLength(2)
  })

  it('«span →» only for a span of this trace, and it asks for that span', async () => {
    getTraceLogs.mockResolvedValue({
      data: [line('a', 1, { span_id: 's1' }), line('b', 2, { span_id: 'elsewhere' }), monolog('m', 3)],
      meta: { total: 3 }
    })
    const w = render()
    await flushPromises()
    const buttons = w.findAll('[data-test="log-span"]')
    expect(buttons).toHaveLength(1)
    await buttons[0].trigger('click')
    expect(w.emitted('span')).toEqual([['s1']])
  })

  it('with a span: asks for that span\'s logs, says so when there are none', async () => {
    getTraceLogs.mockResolvedValue({ data: [], meta: { total: 0 } })
    const w = render({ spanId: 's1' })
    await flushPromises()
    expect(getTraceLogs).toHaveBeenCalledWith('t1', 1, 's1')
    expect(w.get('[data-test="trace-related-logs"]').attributes('aria-label')).toBe('Logs of this span')
    expect(w.text()).toContain('No logs for this span.')
  })

  it('loads the next page on demand', async () => {
    getTraceLogs
      .mockResolvedValueOnce({ data: [monolog('a', 1)], meta: { total: 2 } })
      .mockResolvedValueOnce({ data: [line('b', 2)], meta: { total: 2 } })
    const w = render()
    await flushPromises()
    expect(w.get('[data-test="trace-logs-more"]').text()).toBe('Show more (1 left)')
    await w.get('[data-test="trace-logs-more"]').trigger('click')
    await flushPromises()
    expect(getTraceLogs).toHaveBeenLastCalledWith('t1', 2, undefined)
    expect(rows(w)).toHaveLength(2)
    expect(w.find('[data-test="trace-logs-more"]').exists()).toBe(false)
  })

  it('says so on an error and retries', async () => {
    getTraceLogs
      .mockRejectedValueOnce(new Error('Request failed: 500'))
      .mockResolvedValueOnce({ data: [], meta: { total: 0 } })
    const w = render()
    await flushPromises()
    expect(w.text()).toContain('Could not load the logs')
    await w.get('.trace-logs__link').trigger('click')
    await flushPromises()
    expect(w.text()).toContain('No logs for this trace.')
  })
})
