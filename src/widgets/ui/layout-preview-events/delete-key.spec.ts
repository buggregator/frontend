// The key X with the real store: cards and the stream of Desk (review of #531).
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref, shallowRef } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ALL_EVENT_TYPES } from '@/shared/constants'
import { providePane } from '@/shared/lib/shell'
import { toastOffers } from '@/shared/lib/toast'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import EventStream from '../event-stream/event-stream.vue'
import LayoutPreviewEvents from './layout-preview-events.vue'

const del = vi.fn((_: string[]) => Promise.resolve({ data: { code: 200 } } as unknown))
vi.mock('@/shared/lib/use-api-transport', () => ({ useApiTransport: () => new Proxy({}, { get: (_, k) => k === 'deleteEventsList' ? del : vi.fn(() => Promise.resolve(k === 'getServerTime' ? 2000 : true)) }) }))
vi.mock('../event-card-mapper', () => ({ EventCardMapper: { template: '<div class="card"/>' } }))
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', name: 'home', component: { template: '<div/>' } }, { path: '/:type/:id', name: RouteName.EventPage, component: { template: '<div/>' } }, { path: '/:p(.*)*', component: { template: '<div/>' } }] })
enableAutoUnmount(afterEach)
const ev = (uuid: string, text = uuid) => ({ uuid, type: 'sms', payload: { message: text, from: text, to: 'x' }, searchable_text: text, timestamp: 1000, project: 'default' })
const press = (key: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
beforeEach(() => {
  sessionStorage.clear()
  Element.prototype.scrollIntoView = () => {}; Element.prototype.scrollTo = (() => {}) as never
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('off'))))
  setActivePinia(createPinia()); del.mockClear()
})
const openId = ref<string | undefined>()
const show = async (C: unknown, withPane = false) => {
  const w = mount(defineComponent({ setup() {
    if (withPane) providePane({ name: 'list', openId: computed(() => openId.value), isAddressed: computed(() => false), width: ref(400), isPicked: computed(() => true), isBeside: computed(() => true), list: shallowRef(), ownsKey: () => true })
    return () => h('div', [h('input', { id: 'search' }), h(C as never, { type: ALL_EVENT_TYPES, title: '' })])
  } }), { attachTo: document.body, global: { plugins: [router] } })
  await wait(200); await flushPromises(); return w
}
for (const [name, C] of [['cards', LayoutPreviewEvents], ['stream', EventStream]] as const) {
  it(`${name}: X on a favorite, later a search hides it, the person goes on typing`, async () => {
    const s = useEventsStore(); s.events = ['one', 'two', 'three', 'four'].map((u) => ev(u)) as never; s.lockedIds = ['two']; s.setListState('ready')
    await show(C)
    press('j'); press('j'); press('x'); await wait(600)
    const field = document.getElementById('search')!; field.focus()
    s.searchQuery = 'r' // three, four
    await wait(800)
    press('x'); await flushPromises()
    expect(s.events).toHaveLength(4)
  })
}
it('desk: the open favorite is hidden by a search, X again', async () => {
  const s = useEventsStore(); s.events = ['one', 'two', 'three', 'four'].map((u) => ev(u)) as never; s.lockedIds = ['two']; s.setListState('ready')
  openId.value = 'two'
  await show(EventStream, true)
  press('x'); await wait(600)
  s.searchQuery = 'r'; await wait(800)
  press('x'); await flushPromises()
  expect(s.events).toHaveLength(4)
})
it('X twice at once takes one event, a third X the next one', async () => {
  const s = useEventsStore(); s.events = ['one', 'two', 'three'].map((u) => ev(u)) as never; s.setListState('ready')
  const ids = () => s.events.map(({ uuid }) => uuid)
  await show(LayoutPreviewEvents)
  press('j'); press('j'); press('x'); press('x'); await flushPromises()
  expect(ids()).toEqual(['one', 'three'])
  await wait(600)
  press('x'); await flushPromises()
  expect(ids()).toEqual(['one'])
  // One «Undo» for both: nothing is on its way yet.
  expect(del).not.toHaveBeenCalled()
  expect(toastOffers.value.map(({ message }) => message)).toEqual(['2 events deleted'])
})
