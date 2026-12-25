// The keys keep their place: back from an event, and after T (#12616).
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ALL_EVENT_TYPES } from '@/shared/constants'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import LayoutPreviewEvents from './layout-preview-events.vue'

vi.mock('@/shared/lib/use-api-transport', () => ({ useApiTransport: () => new Proxy({}, { get: () => vi.fn(() => Promise.resolve({ data: { code: 200 } })) }) }))
vi.mock('../event-card-mapper', () => ({ EventCardMapper: { template: '<div class="card"/>' } }))
enableAutoUnmount(afterEach)

const page = { template: '<div/>' }
const show = async (state: Record<string, unknown> = {}) => {
  const history = createMemoryHistory()
  Object.assign(history, { state })
  const router = createRouter({ history, routes: [{ path: '/', name: 'home', component: page }, { path: '/:type/:id', name: RouteName.EventPage, component: page }, { path: '/:p(.*)*', component: page }] })
  mount(LayoutPreviewEvents, { props: { type: ALL_EVENT_TYPES, title: '' }, attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const press = async (key: string) => {
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  await flushPromises(); await wait(50)
}
const focused = () => document.activeElement?.id

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {}; Element.prototype.scrollTo = (() => {}) as never
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  setActivePinia(createPinia())
  const s = useEventsStore()
  s.events = ['one', 'two', 'three'].map((uuid) => ({ uuid, type: 'sms', payload: {}, searchable_text: uuid, timestamp: 1000, project: 'default' })) as never
  s.setListState('ready')
})

it('back from an event J goes on from it, not from the top', async () => {
  await show({ back: '/sms/one', forward: '/sms/two?tab=raw' })
  await wait(100)
  expect(focused()).toBe('two')
  await press('j')
  expect(focused()).toBe('three')
})

it('a list opened by itself selects nothing', async () => {
  await show({ back: '/smtp' })
  await wait(100)
  expect(focused()).toBeFalsy()
})

it('T moves the card to the top and the focus goes along', async () => {
  await show()
  await press('j'); await press('j')
  expect(focused()).toBe('two')
  await press('t')
  await wait(100)
  expect(useEventsStore().lockedIds).toContain('two')
  expect(focused()).toBe('two')
  expect(document.activeElement?.closest('[data-test="sticky-events"]')).not.toBeNull()
})
