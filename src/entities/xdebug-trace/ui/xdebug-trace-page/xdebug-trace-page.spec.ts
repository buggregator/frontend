import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { normalizeXdebugTraceEvent } from '../../lib/normalize-xdebug-trace-event'
import { xdebugTraceMock } from '../../mocks'
import XdebugTracePage from './xdebug-trace-page.vue'

const requests = { getTree: vi.fn(), search: vi.fn(), getSummary: vi.fn() }
vi.mock('../../lib/use-xdebug-trace-requests', () => ({ useXdebugTraceRequests: () => requests }))

const call = (func: string, offset: number, incl: number, more = {}) => ({
  nr: offset, func, file: '/app/src/Mailer.php', line: 7, level: 2, start: 0, incl, self: incl, memory: 0, offset, user: true, children: 0, done: true, ...more
})
const summary = {
  calls: 3, user_calls: 2, max_depth: 2, duration: 1, peak_memory: 1, truncated: false, main: 'a.php',
  top: [{ func: 'fgets', user: false, count: 2, self: 0.93, incl: 0.93 }], slowest: []
}

const open = async (payload = {}) => {
  const event = { ...xdebugTraceMock, payload: { ...(xdebugTraceMock as { payload: object }).payload, ...payload } }
  const page = mount(XdebugTracePage, { props: { event: normalizeXdebugTraceEvent(event as never) }, attachTo: document.body })
  await flushPromises()
  return page
}

describe('XdebugTracePage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    Element.prototype.scrollIntoView = vi.fn()
    requests.getTree.mockReset().mockResolvedValue({ nodes: [call('main', 1, 1, { children: 1, level: 1 })], next: null, truncated: false })
    requests.search.mockReset()
    requests.getSummary.mockReset().mockResolvedValue({ summary })
  })

  it('keeps the call tree while the other tab is open (#6737 A)', async () => {
    const w = await open()
    const tabs = w.findAll('[role="tab"]')
    expect(tabs.map((t) => t.text())).toEqual(['Call tree', 'Slowest and most called'])
    await tabs[1].trigger('click')
    expect(w.get('[aria-selected="true"]').text()).toBe('Slowest and most called')
    expect(w.find('.trace-tree').exists()).toBe(true)
    w.unmount()
  })

  it('asks for the summary only when the event came without it', async () => {
    ;(await open({ summary })).unmount()
    expect(requests.getSummary).not.toHaveBeenCalled()
    const w = await open()
    expect(requests.getSummary).toHaveBeenCalledTimes(1)
    expect(w.text()).toContain('2 yours')
    w.unmount()
  })

  it('unfolds the way to the longest call of the function that took the time', async () => {
    const path = [{ nr: 1, func: 'main', offset: 1 }]
    const [short, long] = [call('fgets', 5, 0.1, { path }), call('fgets', 9, 0.8, { path })]
    requests.search.mockResolvedValue({ nodes: [short, long, call('my_fgets', 11, 0.9, { path })], next: null, truncated: false })
    const w = await open()
    expect(w.get('[data-test="trace-wait"]').text()).toContain('93% of the time is one function: fgets, 2 calls.')

    requests.getTree.mockResolvedValue({ nodes: [short, long], next: null, truncated: false })
    await w.get('[data-test="trace-wait"] button').trigger('click')
    await flushPromises()
    expect(w.get('.trace-row--hit').attributes('data-offset')).toBe('9')
    expect((w.get('.trace-search input').element as HTMLInputElement).value).toBe('')

    // Again, after the reader has moved away: back to the same row.
    const button = w.get('[data-test="trace-wait"] button')
    ;(button.element as HTMLElement).focus()
    await button.trigger('click')
    await flushPromises()
    expect(document.activeElement?.getAttribute('data-offset')).toBe('9')
    w.unmount()
  })

  it('says when that function could not be found', async () => {
    requests.search.mockRejectedValue(new Error('offline'))
    const w = await open()
    await w.get('[data-test="trace-wait"] button').trigger('click')
    await flushPromises()
    expect(w.get('[data-test="trace-wait"]').text()).toContain('Could not find it')
    w.unmount()
  })

  it('says that the trace is cut, and tries the summary again', async () => {
    requests.getSummary.mockRejectedValueOnce(new Error('offline'))
    const w = await open({ truncated: true })
    expect(w.get('[data-test="trace-cut"]').text()).toContain('no exit')
    await w.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(w.text()).toContain('Functions by own time')
    w.unmount()
  })
})
