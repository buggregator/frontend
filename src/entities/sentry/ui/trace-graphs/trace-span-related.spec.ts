import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import SpanDetails from '../trace-waterfall/span-details.vue'
import TraceSpanRelated from './trace-span-related.vue'

const getTraceLogs = vi.fn()
vi.mock('../../lib/use-sentry-requests', () => ({ useSentryRequests: () => ({ getTraceLogs }) }))

// #9243: a span opened from the call graph shows what else the trace has about it.
// The span's log list is the page's (the `logs` slot): here a stand-in that
// shows what the slot gets.
type LogsSlot = { traceId: string; spanId: string; spanIds: Set<string>; showSpan: (id: string) => void }
const render = (props: Partial<InstanceType<typeof TraceSpanRelated>['$props']> = {}) =>
  mount(TraceSpanRelated, {
    props: { traceId: 't1', spanId: 's2', spanIds: new Set(['s1', 's2']), errors: [], logCount: 0, isRoot: false, ...props },
    slots: {
      logs: (p: LogsSlot) =>
        h('button', { 'data-test': 'slot-logs', 'data-span': `${p.traceId}/${p.spanId}/${p.spanIds.size}`, onClick: () => p.showSpan('s1') }),
    },
    global: { stubs: { RouterLink: RouterLinkStub } },
  })

// A row of GET /api/logs (a Monolog line has no span: span_id '').
const logRow = (id: string, spanId: string) => ({
  source: spanId ? 'sentry' : 'monolog', id, level: 'info', level_name: 'info', body: `body ${id}`, channel: '', service_name: '',
  trace_id: 't1', span_id: spanId, timestamp: '2026-12-10T10:00:00.000Z', project: '', attributes: {},
})

const error = (id: string, spanId?: string) => ({ id, exception_type: `E${id}`, received_at: '', span_id: spanId })

describe('TraceSpanRelated (#9243)', () => {
  beforeEach(() => {
    getTraceLogs.mockReset()
    getTraceLogs.mockResolvedValue({ data: [], meta: { total: 0 } })
  })

  it('nothing related: renders nothing', () => {
    expect(render().find('[data-test="span-related"]').exists()).toBe(false)
  })

  it('errors that say their span: only this span\'s, each a link', () => {
    const w = render({ errors: [error('1', 's2'), error('2', 's9')] })
    const links = w.findAll('[data-test="span-related-error"]')
    expect(links.map((l) => l.text())).toEqual(['E1'])
    expect(w.find('[data-test="span-related-trace-errors"]').exists()).toBe(false)
  })

  it('errors without a span (older server): a way to the trace\'s errors', async () => {
    const w = render({ errors: [error('1'), error('2')] })
    const btn = w.get('[data-test="span-related-trace-errors"]')
    expect(btn.text()).toBe('2 errors in this trace')
    await btn.trigger('click')
    expect(w.emitted('open-view')?.[0]).toEqual(['errors'])
  })

  it('a span without logs of its own: a way to the trace\'s logs', async () => {
    const w = render({ logCount: 1 })
    await flushPromises()
    expect(w.get('[data-test="span-related-logs"]').text()).toBe('1 log in this trace')
    await w.get('[data-test="span-related-logs"]').trigger('click')
    expect(w.emitted('open-view')?.[0]).toEqual(['logs'])
  })

  it('the profile only on the root span', () => {
    expect(render({ profileUuid: 'p1', isRoot: false }).find('[data-test="span-related-profile"]').exists()).toBe(false)
    const link = render({ profileUuid: 'p1', isRoot: true }).getComponent(RouterLinkStub)
    expect(link.props('to')).toEqual({ name: 'event-page', params: { type: 'profiler', id: 'p1' } })
  })
})

describe('SpanDetails: self time and the related slot (#9243)', () => {
  const span = { span_id: 's2', parent_span_id: 's1', op: 'http.client', description: 'GET /x', status: 'ok', start_offset_ms: 5, duration_ms: 30, peer_type: null, peer_address: null, is_error: false }

  it('shows the self time when the view knows it, and what the view puts in the slot', () => {
    const w = mount(SpanDetails, {
      props: { span, selfMs: 12.34 },
      slots: { related: () => h('p', { 'data-test': 'slot' }, 'related here') },
    })
    expect(w.text()).toContain('self_time')
    expect(w.text()).toContain('12.3 ms')
    expect(w.get('[data-test="slot"]').text()).toBe('related here')
  })

  it('no self time row without it', () => {
    expect(mount(SpanDetails, { props: { span } }).text()).not.toContain('self_time')
  })
})

// #9279: the server filters logs by span (server#543).
describe('TraceSpanRelated: the span\'s own logs (#9279)', () => {
  beforeEach(() => getTraceLogs.mockReset())

  it('counts the span\'s logs and lists them on demand', async () => {
    getTraceLogs.mockResolvedValue({ data: [logRow('a', 's2'), logRow('b', 's2')], meta: { total: 2 } })
    const w = render({ logCount: 5 })
    await flushPromises()
    expect(getTraceLogs).toHaveBeenCalledWith('t1', 1, 's2')
    const btn = w.get('[data-test="span-related-span-logs"]')
    expect(btn.text()).toBe('2 logs in this span')
    expect(btn.attributes('aria-expanded')).toBe('false')
    expect(w.find('[data-test="span-related-logs"]').exists()).toBe(false)

    expect(w.find('[data-test="slot-logs"]').exists()).toBe(false)

    await btn.trigger('click')
    await flushPromises()
    expect(btn.attributes('aria-expanded')).toBe('true')
    const list = w.get(`#${btn.attributes('aria-controls')}`)
    const slot = list.get('[data-test="slot-logs"]')
    expect(slot.attributes('data-span')).toBe('t1/s2/2')
    await slot.trigger('click')
    expect(w.emitted('show-in-waterfall')).toEqual([['s1']])
  })

  it('a server without the span filter (logs of other spans, Monolog lines come back): the trace link stays', async () => {
    getTraceLogs.mockResolvedValue({ data: [logRow('a', 's2'), logRow('b', 's1'), logRow('c', '')], meta: { total: 3 } })
    const w = render({ logCount: 3 })
    await flushPromises()
    expect(w.find('[data-test="span-related-span-logs"]').exists()).toBe(false)
    expect(w.get('[data-test="span-related-logs"]').text()).toBe('3 logs in this trace')
  })

  it('no logs in the trace: no request', async () => {
    render({ logCount: 0 })
    await flushPromises()
    expect(getTraceLogs).not.toHaveBeenCalled()
  })
})
