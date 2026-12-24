import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'
import { normalizeXdebugTraceEvent } from '../../lib/normalize-xdebug-trace-event'
import { xdebugTraceMock } from '../../mocks'
import XdebugTracePage from './xdebug-trace-page.vue'

const requests = { getTree: vi.fn(), search: vi.fn(), getSummary: vi.fn() }
vi.mock('../../lib/use-xdebug-trace-requests', () => ({ useXdebugTraceRequests: () => requests }))

const path = [{ nr: 1, func: 'main', offset: 1 }]
const call = (offset: number, incl: number, more = {}) => ({
  nr: offset, func: 'execute', file: '/app/a.php', line: 7, level: 2, start: 0, incl, self: incl, memory: 0, offset, user: false, children: 0, done: true, path, ...more
})
const all = [...Array.from({ length: 300 }, (_, i) => call(i + 2, i === 250 ? 0.9 : 0.0001))]
const page = (from = 0) => {
  const rest = all.filter((c) => c.offset >= from)
  return Promise.resolve({ nodes: rest.slice(0, 200), next: rest[200]?.offset ?? null, truncated: false })
}

beforeEach(() => {
  setActivePinia(createPinia())
  Element.prototype.scrollIntoView = vi.fn()
  requests.search.mockImplementation((_id: string, _q: string, from?: number) => page(from))
  requests.getTree.mockImplementation((_id: string, q: { parent?: number, from?: number }) =>
    q.parent === undefined ? Promise.resolve({ nodes: [call(1, 1, { func: 'main', level: 1, children: 300 })], next: null, truncated: false }) : page(q.from))
})

it('opens the longest call of the function when it is past the first 200 matches', async () => {
  const summary = { calls: 301, user_calls: 1, max_depth: 2, duration: 1, peak_memory: 1, truncated: false, main: 'a.php',
    top: [{ func: 'execute', user: false, count: 300, self: 0.93, incl: 0.93 }], slowest: [call(1, 1, { func: 'main', level: 1 }), all[250]] }
  const event = { ...xdebugTraceMock, payload: { ...(xdebugTraceMock as { payload: object }).payload, summary } }
  const w = mount(XdebugTracePage, { props: { event: normalizeXdebugTraceEvent(event as never) }, attachTo: document.body })
  await flushPromises()
  await w.get('[data-test="trace-wait"] button').trigger('click')
  await flushPromises()
  expect(w.get('.trace-row--hit').attributes('data-offset')).toBe('252')
  w.unmount()
})
