import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import SpanDetails from '../trace-waterfall/span-details.vue'
import TraceSpanRelated from './trace-span-related.vue'

// #9243: a span opened from the call graph shows what else the trace has about it.
const render = (props: Partial<InstanceType<typeof TraceSpanRelated>['$props']> = {}) =>
  mount(TraceSpanRelated, {
    props: { spanId: 's2', errors: [], logCount: 0, isRoot: false, ...props },
    global: { stubs: { RouterLink: RouterLinkStub } },
  })

const error = (id: string, spanId?: string) => ({ id, exception_type: `E${id}`, received_at: '', span_id: spanId })

describe('TraceSpanRelated (#9243)', () => {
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

  it('logs lead to the trace\'s logs', async () => {
    const w = render({ logCount: 1 })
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
