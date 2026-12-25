import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { defineComponent, ref, watch } from 'vue'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { setShell, usePane, type PaneList } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import DeskRoot from './desk-root.vue'
import ShellDesk from './shell-desk.vue'

vi.mock('@/shared/lib/use-events', () => ({
  useEvents: () => ({ events: { getAll: vi.fn(), items: ref([]) }, getItemsCount: ref(() => 0) })
}))
vi.mock('@/entities/xdebug/lib', () => ({ useXdebugEnabled: () => ref(false) }))

// Rows of equal errors: each leads to its newest one.
const offer = (group: string, id: string, count: number) => ({ id, to: `/smtp/${id}`, group, count })
const rows = ref<PaneList['offers']>([])
const List = defineComponent({
  setup() {
    const pane = usePane()!
    watch(rows, (offers) => (pane.list.value = { offers, isLoading: false, step: vi.fn() }), { immediate: true })
    return { pane }
  },
  template: '<p class="open">{{ pane.openId.value }}</p>'
})
const Page = { template: '<p />' }

let router: Router
let page: VueWrapper
const open = async (path: string) => {
  await router.push(path)
  page = mount(DeskRoot, { global: { plugins: [router], stubs: { ShellOverlays: true } } })
  await flushPromises()
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
  vi.stubGlobal('matchMedia', (media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  setActivePinia(createPinia())
  setShell({ component: ShellDesk, root: DeskRoot })
  rows.value = [offer('f1', 'a3', 3), offer('f2', 'b1', 1), offer('f3', 'c1', 1)]
  const own: string[] = [RouteName.EventList, RouteName.EventPage]
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      ...Object.values(RouteName).filter((name) => !own.includes(name)).map((name) => ({ path: `/page/of/${name}`, name, component: Page })),
      { path: '/:type', name: RouteName.EventList, component: List },
      { path: '/:type/:id', name: RouteName.EventPage, component: Page }
    ]
  })
})
afterEach(() => {
  page.unmount()
  setShell(null)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('one of several equal errors deleted: the next of the same row opens, once the list knows it', async () => {
  await open('/smtp/a3')
  useEventsStore().dropByIds(['a3'] as never)
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/smtp/a3')
  rows.value = [offer('f2', 'b1', 1), offer('f1', 'a2', 2), offer('f3', 'c1', 1)]
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/smtp/a2')
})

it('the same when it was shown by itself', async () => {
  await open('/smtp')
  expect(page.find('.open').text()).toBe('a3')
  rows.value = [offer('f2', 'b1', 1), offer('f1', 'a2', 2)]
  await flushPromises()
  expect(page.find('.open').text()).toBe('a2')
})

it('the only one of its row, or one with «Undo» on offer: the next row opens at once', async () => {
  await open('/smtp/b1')
  useEventsStore().dropByIds(['b1'] as never)
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/smtp/c1')
  // b1 is gone for good, though the list still names it.
  await router.push('/smtp/a3')
  await flushPromises()
  useEventsStore().beginDelete(['a3'] as never)
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/smtp/c1')
})

it('the list does not come: the next row opens; another one opened meanwhile stays', async () => {
  await open('/smtp/a3')
  vi.useFakeTimers()
  useEventsStore().dropByIds(['a3'] as never)
  await vi.advanceTimersByTimeAsync(6000)
  expect(router.currentRoute.value.path).toBe('/smtp/b1')
  await router.push('/smtp/a3')
  await vi.advanceTimersByTimeAsync(0)
  useEventsStore().dropByIds(['a3'] as never)
  await router.push('/smtp/c1')
  await vi.advanceTimersByTimeAsync(6000)
  expect(router.currentRoute.value.path).toBe('/smtp/c1')
})

it('cleared by type, here or elsewhere: a group whose error the browser has not loaded went too', async () => {
  const store = useEventsStore()
  const own = () => (store.events = [{ uuid: 'b1', type: 'sentry', timestamp: 1, payload: {} }] as never)
  own()
  await open('/smtp/b1')
  store.dropCleared(undefined, { until: 5, type: 'sentry', keep_pinned: true })
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/smtp')
  own()
  await router.push('/smtp/b1')
  store.beginClear('sentry' as never)
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/smtp')
})

it('the newest two of a group deleted at once: never the one that went too', async () => {
  await open('/smtp/a3')
  useEventsStore().dropByIds(['a3', 'a4'] as never)
  rows.value = [offer('f1', 'a4', 4), offer('f2', 'b1', 1)]
  await flushPromises()
  // The server tells it on the channel of every project.
  useEventsStore().dropByIds(['a3', 'a4'] as never)
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/smtp/a3')
  rows.value = [offer('f1', 'a2', 2), offer('f2', 'b1', 1)]
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/smtp/a2')
})

it('cleared elsewhere with a newer equal error in the list: that one went too', async () => {
  const store = useEventsStore()
  const event = (uuid: string) => ({ uuid, type: 'sentry', timestamp: 1, payload: {} })
  store.events = [event('a4'), event('a3')] as never
  await open('/smtp/a3')
  store.dropCleared(undefined, { until: 5, type: 'sentry', keep_pinned: true })
  // Nothing holds the row to the open one any more: it leads to its newest.
  rows.value = [offer('f1', 'a4', 4)]
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/smtp/a3')
  rows.value = []
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/smtp')
})
