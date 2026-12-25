import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import { defineComponent, ref, watch } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { setShell, usePane } from '@/shared/lib/shell'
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
    watch(ids, (v) => (pane.list.value = { offers: v.map((id) => ({ id, to: id === 'b' ? '/slow/b' : `/smtp/${id}` })), isLoading: false, step: vi.fn() }), { immediate: true })
    return { pane }
  },
  template: '<p class="open">{{ pane.openId.value }}</p>'
})
const Page = { template: '<p />' }
let open: () => void = () => {}
let fail: () => void = () => {}
const Slow = () => new Promise<typeof Page>((r, no) => {
  open = () => r(Page)
  fail = () => no(new Error('no network'))
})

// The list with its first event beside it.
const start = async () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
  vi.stubGlobal('matchMedia', (media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  setActivePinia(createPinia())
  setShell({ component: ShellDesk, root: DeskRoot })
  const own: string[] = [RouteName.EventList, RouteName.EventPage, RouteName.SentryExceptionDetail]
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      ...Object.values(RouteName).filter((name) => !own.includes(name)).map((name) => ({ path: `/page/of/${name}`, name, component: Page })),
      { path: '/slow/:id', name: RouteName.SentryExceptionDetail, component: Slow },
      { path: '/:type', name: RouteName.EventList, component: List },
      { path: '/:type/:id', name: RouteName.EventPage, component: Page }
    ]
  })
  ids.value = ['a', 'b', 'c']
  await router.push('/smtp')
  const page = mount(DeskRoot, { global: { plugins: [router], stubs: { ShellOverlays: true } } })
  await flushPromises()
  expect(page.find('.open').text()).toBe('a')
  return page
}

it.each([
  ['a new event does not take its place', ['new3', 'new2', 'new1', 'b', 'c'], 'b'],
  ['deleted too, it gives its place to the one after it', ['new2', 'new1', 'c'], 'c']
])('the page of the next one still loads: %s', async (_, then, shown) => {
  const page = await start()
  ids.value = ['new2', 'new1', 'a', 'b', 'c']
  await flushPromises()
  expect(page.find('.open').text()).toBe('a')
  ids.value = ['new2', 'new1', 'b', 'c']
  await flushPromises()
  ids.value = then
  await flushPromises()
  open()
  await flushPromises()
  expect(page.find('.open').text()).toBe(shown)
  page.unmount()
})

it('a page that did not load is tried again with the next change of the list', async () => {
  const page = await start()
  ids.value = ['b', 'c']
  await flushPromises()
  fail()
  await flushPromises()
  expect(page.find('.open').text()).toBe('')
  ids.value = ['new1', 'b', 'c']
  await flushPromises()
  expect(page.find('.open').text()).toBe('new1')
  page.unmount()
})
