import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { RouteName } from '@/shared/types'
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
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
  })

  it('a failed trace says how much failed; the route is set apart', () => {
    const row = mountTable([trace({ failed_spans: 2 })]).get('[data-test="trace-row"]')

    expect(row.get('[data-test="trace-row-failed"]').text()).toBe('2 failed')
    expect(row.get('.trace-table__method').text()).toBe('POST')
    expect(row.get('.trace-table__route').text()).toBe('/checkout')
    expect(row.get('.trace-table__services').text()).toBe('checkout-api, inventory-svc')
    expect(row.get('.trace-table__spans').text()).toBe('3 spans')
    expect(row.get('.trace-table__duration-value').text()).toBe('1.8 s')
  })

  it('no failed span, but errors: it says errors', () => {
    const label = (n: number) => mountTable([trace({ error_count: n })]).get('[data-test="trace-row-failed"]').text()
    expect(label(3)).toBe('3 errors')
    expect(label(1)).toBe('1 error')
  })

  it('a failed trace without a count of errors shows its status', () => {
    const row = mountTable([trace({ error_count: 0, status: 'deadline_exceeded' })])
    expect(row.get('[data-test="trace-row-failed"]').text()).toBe('deadline_exceeded')
  })

  it('a trace that went well has no label', () => {
    const row = mountTable([trace({ status: 'ok', span_count: 1, error_count: 0 })])
    expect(row.find('[data-test="trace-row-failed"]').exists()).toBe(false)
    expect(row.get('.trace-table__spans').text()).toBe('1 span')
  })

  it('the time of today is a clock, of another day has the date', () => {
    const times = mountTable([trace(), trace({ trace_id: 't2', received_at: '2020-02-03T04:05:06' })])
      .findAll('time')
      .map((t) => t.text())
    expect(times[0]).toMatch(/^\d\d:\d\d:\d\d$/)
    expect(times[1]).toBe('03.02 04:05:06')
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

  // Menu variant C (#9246): beside the trace panel, rows are picked, not opened.
  describe('selectable', () => {
    const mountPick = (traces: SentryTrace[], selectedId: string | null = null) =>
      mount(TraceTable, {
        props: { traces, selectable: true, selectedId },
        // A link with an href, so it takes the focus as in the app.
        global: { stubs: { RouterLink: { props: ['to'], template: '<a href="#trace"><slot /></a>' } } },
        attachTo: document.body
      })
    const three = [trace({ trace_id: 'a' }), trace({ trace_id: 'b' }), trace({ trace_id: 'c' })]

    it('a click picks the row; a Ctrl-click is left to the link', async () => {
      const wrapper = mountPick(three)
      const rows = wrapper.findAll('[data-test="trace-row"]')

      await rows[1].trigger('click', { button: 0 })
      expect(wrapper.emitted('select')?.[0]).toEqual([three[1]])

      await rows[2].trigger('click', { button: 0, ctrlKey: true })
      expect(wrapper.emitted('select')).toHaveLength(1)
      wrapper.unmount()
    })

    it('with the real router a pick does not leave the page', async () => {
      const page = { template: '<div />' }
      const router = createRouter({
        history: createMemoryHistory(),
        routes: [
          { path: '/traces', name: RouteName.Traces, component: page },
          { path: '/traces/:traceId', name: RouteName.SentryTraceDetail, component: page }
        ]
      })
      await router.push('/traces')
      const wrapper = mount(TraceTable, { props: { traces: three, selectable: true }, global: { plugins: [router] } })

      await wrapper.findAll('[data-test="trace-row"]')[0].trigger('click', { button: 0 })
      await flushPromises()
      expect(router.currentRoute.value.path).toBe('/traces')
      expect(wrapper.emitted('select')).toHaveLength(1)
    })

    it('marks the picked row for the eye and the screen reader', () => {
      const rows = mountPick(three, 'b').findAll('[data-test="trace-row"]')
      expect(rows[1].classes()).toContain('trace-table__row--selected')
      expect(rows[1].attributes('aria-current')).toBe('true')
      expect(rows[0].attributes('aria-current')).toBeUndefined()
    })

    it('↓ and ↑ move the pick and the focus, and stop at the ends', async () => {
      const wrapper = mountPick(three, 'a')
      const rows = wrapper.findAll('[data-test="trace-row"]')
      ;(rows[0].element as HTMLElement).focus()

      await rows[0].trigger('keydown', { key: 'ArrowDown' })
      expect(wrapper.emitted('select')?.at(-1)).toEqual([three[1]])
      expect(document.activeElement).toBe(rows[1].element)

      await rows[1].trigger('keydown', { key: 'ArrowUp' })
      await rows[0].trigger('keydown', { key: 'ArrowUp' })
      expect(wrapper.emitted('select')?.at(-1)).toEqual([three[0]])
      wrapper.unmount()
    })

    it('not selectable: no pick, the row is a plain link', async () => {
      const wrapper = mountTable(three)
      await wrapper.findAll('[data-test="trace-row"]')[0].trigger('click', { button: 0 })
      await wrapper.findAll('[data-test="trace-row"]')[0].trigger('keydown', { key: 'ArrowDown' })
      expect(wrapper.emitted('select')).toBeUndefined()
    })

  })
})
