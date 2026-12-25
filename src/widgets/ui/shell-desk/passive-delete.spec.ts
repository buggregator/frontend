import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import { defineComponent, ref, watch } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { setShell, usePane } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import DeskRoot from './desk-root.vue'
import ShellDesk from './shell-desk.vue'

vi.mock('@/shared/lib/use-events', () => ({
  useEvents: () => ({ events: { getAll: vi.fn(), items: ref([]) }, getItemsCount: ref(() => 0) })
}))
vi.mock('@/entities/xdebug/lib', () => ({ useXdebugEnabled: () => ref(false) }))

const ids = ref(['a', 'b', 'c'])
const List = defineComponent({
  setup() {
    const pane = usePane()!
    watch(ids, (v) => (pane.list.value = { offers: v.map((id) => ({ id, to: `/smtp/${id}` })), isLoading: false, step: vi.fn() }), { immediate: true })
    return { pane }
  },
  template: '<p class="open">{{ pane.openId.value }}</p>'
})
const Page = { template: '<p />' }

it('an event shown by itself and deleted gives its place to the next one, not to the newest', async () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
  vi.stubGlobal('matchMedia', (media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  setActivePinia(createPinia())
  setShell({ component: ShellDesk, root: DeskRoot })
  const own: string[] = [RouteName.EventList, RouteName.EventPage]
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      ...Object.values(RouteName).filter((name) => !own.includes(name)).map((name) => ({ path: `/page/of/${name}`, name, component: Page })),
      { path: '/:type', name: RouteName.EventList, component: List },
      { path: '/:type/:id', name: RouteName.EventPage, component: Page }
    ]
  })
  await router.push('/smtp')
  const page = mount(DeskRoot, { global: { plugins: [router], stubs: { ShellOverlays: true } } })
  await flushPromises()
  expect(page.find('.open').text()).toBe('a')
  ids.value = ['new2', 'new1', 'a', 'b', 'c']
  await flushPromises()
  expect(page.find('.open').text()).toBe('a')
  ids.value = ['new2', 'new1', 'b', 'c']
  await flushPromises()
  expect(page.find('.open').text()).toBe('b')

  // «Undo»: it is shown again, the address stays the list's.
  const store = useEventsStore()
  store.events = ['b', 'c'].map((uuid) => ({ uuid, type: 'smtp' })) as never
  const gone = store.beginDelete(['b'] as never)
  ids.value = ['c']
  await flushPromises()
  expect(page.find('.open').text()).toBe('c')
  store.undoClear(gone)
  ids.value = ['b', 'c']
  await flushPromises()
  expect(page.find('.open').text()).toBe('b')
  expect(router.currentRoute.value.path).toBe('/smtp')
  page.unmount()
})
