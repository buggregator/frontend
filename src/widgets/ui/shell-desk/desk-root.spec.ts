import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { createMemoryHistory, createRouter, useRoute, useRouter, type Router } from 'vue-router'
import { setShell, usePageSide, usePane, usePaneTitle } from '@/shared/lib/shell'
import { menuTargets, shortcutsIn } from '@/shared/lib/shortcuts'
import { useEventsStore, useSettingsStore } from '@/shared/stores'
import { EventTypes, RouteName } from '@/shared/types'
import { PageSide } from '@/shared/ui'
import { useStreamPrefs } from '../event-stream'
import { PageFrame } from '../page-frame'
import DeskEmpty from './desk-empty.vue'
import DeskRoot from './desk-root.vue'
import ShellDesk from './shell-desk.vue'

vi.mock('@/shared/lib/use-events', () => ({
  useEvents: () => ({
    events: { getAll: vi.fn(), items: ref([]) },
    getItemsCount: ref(() => 0)
  })
}))
vi.mock('@/entities/xdebug/lib', () => ({ useXdebugEnabled: () => ref(false) }))

const mounted = vi.fn()
const requeried = vi.fn()
const offers = ref(['a', 'b', 'c'])
const canBeWide = ref(false)
const { wide } = useStreamPrefs()

const ListPage = defineComponent({
  components: { PageFrame },
  setup() {
    const route = useRoute()
    const router = useRouter()
    const pane = usePane()!
    usePaneTitle(computed(() => `List ${route.path}`))
    const open = (id: string) => router.push(`/smtp/${id}`)
    // A real list loads again when its filters change.
    watch(() => route.query, requeried)
    onMounted(() => {
      mounted()
      pane.list.value = {
        offers: offers.value.map((id) => ({ id, to: `/smtp/${id}` })),
        isLoading: false,
        canBeWide: canBeWide.value,
        marked: () => '/smtp/c',
        step: (by) => open(offers.value[offers.value.indexOf(pane.openId.value!) + by])
      }
    })
    onBeforeUnmount(() => (pane.list.value = undefined))
    return { route, router, pane, open }
  },
  template: `<PageFrame title="Mail">
    <p class="open">{{ pane.openId.value }}</p><p class="q">{{ route.query.q }}</p>
    <button class="filter" @click="router.replace({ query: { q: 'x' } })" />
    <button v-for="id in ['a', 'b', 'c']" :id="id" :key="id" class="row" @click="open(id)" />
  </PageFrame>`
})
const EventPage = defineComponent({
  components: { PageFrame },
  setup() {
    const route = useRoute()
    const pane = usePane()!
    usePaneTitle(computed(() => `Event ${route.params.id}`))
    // Some pages put their own view into the address as they open.
    // A part of the request «b» of the list.
    watch(() => route.params.id, (id) => id === 'part' && pane.belong!(['part'], 'b'), { immediate: true })
    if (route.params.id === 'writes') useRouter().replace({ query: { view: 'request' } })
    return { route, pane }
  },
  template: `<PageFrame :title="'Mail ' + route.params.id">
    <p class="event" :data-picked="pane.isPicked.value" @click.stop>{{ route.params.id }}</p>
  </PageFrame>`
})
// A list that says nothing of itself: its rows are links.
const LinksPage = {
  components: { PageFrame },
  template: `<PageFrame title="Queues">
    <RouterLink v-for="id in ['1', '2']" :id="'link' + id" :key="id" :to="'/sentry/queues/' + id">{{ id }}</RouterLink>
  </PageFrame>`
}
const Rules = { components: { PageFrame }, template: '<PageFrame title="Rules" />' }
const Plain = { components: { PageFrame }, template: '<PageFrame title="Settings"><p class="plain" /></PageFrame>' }

// A page of the whole width that has a list of its own.
const RulesPage = {
  components: { PageFrame, PageSide },
  setup: () => ({ side: usePageSide('list') }),
  template: `<PageFrame title="Rules"><p class="rules" :data-beside="side.isOn.value" />
    <PageSide><p class="names" /></PageSide></PageFrame>`
}

const OWN: string[] = [RouteName.MockServer, RouteName.Home, RouteName.Login, RouteName.Settings, RouteName.EventList, RouteName.EventPage, RouteName.SentryQueues, RouteName.SentryQueueJob, RouteName.MqttConnections]
const routes = [
  // The menu links to all of them.
  ...Object.values(RouteName)
    .filter((name) => !OWN.includes(name))
    .map((name) => ({ path: `/page/of/${name}`, name, component: name === RouteName.SmtpRules ? Rules : Plain })),
  { path: '/', name: RouteName.Home, component: ListPage },
  { path: '/login', name: RouteName.Login, component: { template: '<p class="login" />' } },
  { path: '/sentry/queues', name: RouteName.SentryQueues, component: LinksPage },
  { path: '/sentry/queues/:id', name: RouteName.SentryQueueJob, component: EventPage },
  { path: '/settings', name: RouteName.Settings, component: Plain },
  { path: '/mock-server', name: RouteName.MockServer, component: RulesPage },
  { path: '/mqtt', name: RouteName.MqttConnections, component: RulesPage },
  { path: '/:type', name: RouteName.EventList, component: ListPage },
  { path: '/:type/:id', name: RouteName.EventPage, component: () => Promise.resolve(EventPage) }
]

let router: Router
let page: VueWrapper
const open = async (path: string) => {
  router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  page = mount(DeskRoot, {
    attachTo: document.body,
    global: { plugins: [router], stubs: { ShellOverlays: true } }
  })
  await flushPromises()
}
const press = async (key: string) => {
  ;(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  await flushPromises()
}
const isPhone = ref(false)
const isNarrow = ref(false)

describe('Desk', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('min-width: 1024px') ? !isNarrow.value : isPhone.value && query.includes('700px'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    }))
    window.history.replaceState(null, '')
    HTMLElement.prototype.scrollIntoView = vi.fn()
    isPhone.value = isNarrow.value = false
    offers.value = ['a', 'b', 'c']
    canBeWide.value = wide.value = false
    mounted.mockClear()
    requeried.mockClear()
    setActivePinia(createPinia())
    useSettingsStore().availableEvents = [EventTypes.Smtp, EventTypes.Sentry]
    setShell({ component: ShellDesk, root: DeskRoot })
  })
  afterEach(() => {
    page.unmount()
    setShell(null)
    vi.unstubAllGlobals()
  })

  it('shows the first of the list beside it; the address and the tab are the list’s', async () => {
    await open('/smtp')
    expect(page.find('.event').text()).toBe('a')
    expect(page.find('.open').text()).toBe('a')
    expect(router.currentRoute.value.path).toBe('/smtp')
    expect(document.title).toBe('List /smtp')
  })

  it('keeps the list while events are opened from it', async () => {
    await open('/')
    await page.find('#b').trigger('click')
    await flushPromises()
    expect(page.find('.event').text()).toBe('b')
    expect(document.title).toBe('Event b')
    await press('j')
    expect(router.currentRoute.value.path).toBe('/smtp/c')
    expect(mounted).toHaveBeenCalledTimes(1)
    // It is the stream, not the mail, that the menu marks.
    expect(page.find('.desk-word[aria-current]').text()).toBe('Stream')
  })

  it('an event opened by a link has the list of its section', async () => {
    await open('/smtp/b')
    expect(page.find('.event').text()).toBe('b')
    expect(page.find('.desk-word[aria-current]').text()).toBe('Mail')
  })

  // #12641: from a trace to its error, the list of traces lost its row.
  it('an event whose type has a page of the whole width stands beside the stream', async () => {
    await open('/mqtt/a')
    expect(page.find('.rules').exists()).toBe(false)
    expect(page.findAll('.row')).toHaveLength(3)
    expect(page.get('.event').text()).toBe('a')
    expect(window.history.state.deskList).toBe('/')
  })

  it('an address kept from before that is no list gives way to the stream', async () => {
    window.history.replaceState({ deskList: '/mqtt' }, '')
    await open('/smtp/a')
    expect(page.find('.rules').exists()).toBe(false)
    expect(window.history.state.deskList).toBe('/')
  })

  it('the row of a request stays marked while a part of it is open, and is what a deleted part leaves', async () => {
    await open('/smtp/b')
    await router.push('/smtp/part')
    await flushPromises()
    expect(page.find('.event').text()).toBe('part')
    expect(page.find('.open').text()).toBe('b')
    useEventsStore().removeByIds(['part'] as never)
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/smtp/b')
    await router.push('/smtp/part')
    await flushPromises()
    await press('j')
    expect(router.currentRoute.value.path).toBe('/smtp/c')
  })

  it('a filter of the list leaves the event open', async () => {
    await open('/smtp/b')
    await page.find('.filter').trigger('click')
    await flushPromises()
    expect(page.find('.q').text()).toBe('x')
    expect(router.currentRoute.value.fullPath).toBe('/smtp/b')
    expect(window.history.state.deskList).toBe('/smtp?q=x')
  })

  it('an event shown by itself is picked once the person acts in it', async () => {
    await open('/smtp')
    const picked = () => page.find('.event').attributes('data-picked')
    expect(picked()).toBe('false')
    await page.find('.event').trigger('click')
    expect(picked()).toBe('true')
    // The address stays the list's; the next one shown by itself is not picked.
    expect(router.currentRoute.value.path).toBe('/smtp')
    await router.push('/settings')
    await flushPromises()
    offers.value = ['b', 'c']
    await router.push('/sentry')
    await flushPromises()
    expect(page.find('.event').text()).toBe('b')
    expect(picked()).toBe('false')
    await page.find('#b').trigger('click')
    await flushPromises()
    expect(picked()).toBe('true')
  })

  it('Enter goes into the event, Esc back to its row', async () => {
    await open('/smtp')
    await press('Enter')
    expect(router.currentRoute.value.path).toBe('/smtp/a')
    expect(document.activeElement?.id).toBe('main-content')
    await press('ArrowDown')
    expect(router.currentRoute.value.path).toBe('/smtp/a')
    await press('Escape')
    expect(document.activeElement?.id).toBe('a')
  })

  it('Esc from a part the list does not have goes to the row it was opened from', async () => {
    await open('/smtp/b')
    await router.push('/smtp/elsewhere')
    await flushPromises()
    page.find<HTMLElement>('#main-content').element.focus()
    await press('Escape')
    expect(document.activeElement?.id).toBe('b')
  })

  it('goes through a list of links the same way', async () => {
    await open('/sentry/queues')
    expect(page.find('.desk-empty').exists()).toBe(true)
    await press('j')
    await press('j')
    expect(router.currentRoute.value.path).toBe('/sentry/queues/2')
    await press('Enter')
    expect(document.activeElement?.id).toBe('main-content')
    await press('Escape')
    expect(document.activeElement?.id).toBe('link2')
  })

  it('after a page of the whole width a link brings the list of its section', async () => {
    await open('/')
    await router.push('/settings')
    // A new entry of the browser's history, which the memory router does not make.
    window.history.replaceState(null, '')
    await router.push('/smtp/b')
    await flushPromises()
    expect(page.find('.desk-word[aria-current]').text()).toBe('Mail')
  })

  it('a deleted event gives its place to the next one of the list', async () => {
    const store = useEventsStore()
    store.events = ['a', 'b', 'c'].map((uuid) => ({ uuid, type: 'smtp' })) as never
    await open('/')
    await page.find('#b').trigger('click')
    await flushPromises()
    store.removeByIds(['a'] as never)
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/smtp/b')
    store.removeByIds(['b'] as never)
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/smtp/c')
    expect(page.find('.desk-word[aria-current]').text()).toBe('Stream')
    store.removeByIds(['c'] as never)
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/')
  })

  // #12641: the next one stayed open.
  it('«Undo» opens what came back, unless the person has left the list', async () => {
    const store = useEventsStore()
    store.events = ['a', 'b', 'c'].map((uuid) => ({ uuid, type: 'smtp' })) as never
    await open('/smtp')
    await page.find('#b').trigger('click')
    await flushPromises()
    const first = store.beginDelete(['b'] as never)
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/smtp/c')
    const second = store.beginDelete(['c'] as never)
    await flushPromises()
    store.undoClear(second)
    store.undoClear(first)
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/smtp/b')

    // Another row was deleted: the open one stays.
    store.undoClear(store.beginDelete(['a'] as never))
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/smtp/b')

    const last = store.beginDelete(['b'] as never)
    await router.push('/settings')
    await flushPromises()
    store.undoClear(last)
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/settings')
  })

  it('«Undo» opens an older event of the kind, not among the newest of all', async () => {
    const store = useEventsStore()
    store.openKind(EventTypes.Smtp)
    store.events = [{ uuid: 'a', type: 'smtp' }] as never
    store.kind!.extra = ['b', 'c'].map((uuid) => ({ uuid, type: 'smtp' })) as never
    await open('/smtp')
    await page.find('#b').trigger('click')
    await flushPromises()
    const clear = store.beginDelete(['b'] as never)
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/smtp/c')
    store.undoClear(clear)
    await flushPromises()
    expect(store.has('b' as never)).toBe(true)
    expect(router.currentRoute.value.path).toBe('/smtp/b')
  })

  it('the way back to the list changes nothing in it', async () => {
    await open('/')
    await page.find('#b').trigger('click')
    await flushPromises()
    await router.push('/')
    await flushPromises()
    expect(requeried).not.toHaveBeenCalled()
    await router.push('/?q=y')
    await flushPromises()
    expect(page.find('.q').text()).toBe('y')
    expect(requeried).toHaveBeenCalledTimes(1)
  })

  it('an event opened by a link has its row in sight', async () => {
    const seen: string[] = []
    HTMLElement.prototype.scrollIntoView = function () {
      seen.push(this.id)
    }
    await open('/sentry/queues/2')
    expect(seen).toEqual(['link2'])
  })

  it('gives a list with nothing to open the whole width', async () => {
    offers.value = []
    await open('/smtp')
    expect(page.find('.desk__list--alone').exists()).toBe(true)
    expect(page.find('#main-content').exists()).toBe(false)
  })

  it('W gives the list the whole width, an opened event stands beside it again', async () => {
    canBeWide.value = true
    await open('/smtp/b')
    page.find<HTMLElement>('#main-content').element.focus()
    await press('w')
    expect(router.currentRoute.value.path).toBe('/smtp')
    expect(page.find('.desk__list--alone').exists()).toBe(true)
    expect(page.find('.event').exists()).toBe(false)
    expect(document.activeElement?.id).toBe('b')
    await page.find('#a').trigger('click')
    await flushPromises()
    expect(page.find('.desk__list--alone').exists()).toBe(false)
    expect(page.find('.event').text()).toBe('a')
    // Closed, it is wide as before; W ends that with the marked row open.
    await router.push('/smtp')
    await flushPromises()
    expect(page.find('.event').exists()).toBe(false)
    await page.find('[data-test="desk-wide"]').trigger('click')
    await flushPromises()
    expect(wide.value).toBe(false)
    expect(page.find('.event').text()).toBe('c')
    expect(mounted).toHaveBeenCalledTimes(1)
  })

  it('W opens the marked row, also when the first page writes its view into the address', async () => {
    canBeWide.value = wide.value = true
    offers.value = ['writes', 'b', 'c']
    await open('/smtp')
    await press('w')
    await flushPromises()
    expect(page.find('.event').text()).toBe('c')
    expect(router.currentRoute.value.path).toBe('/smtp/c')
  })

  it('only a stream can be wide', async () => {
    wide.value = true
    await open('/smtp')
    await press('w')
    expect(page.find('.desk__list--alone').exists()).toBe(false)
    expect(page.find('[data-test="desk-wide"]').exists()).toBe(false)
  })

  it('the digits go by the words of the line, and the list of keys says the same', async () => {
    await open('/')
    const words = page.findAll('.desk-word[data-word]').map((word) => word.text())
    const keys = shortcutsIn('everywhere').filter(({ keys: [key] }) => /^[1-9]$/.test(key))
    expect(keys.map(({ label }) => label)).toEqual(words.slice(1, 10))
    page.unmount()
    expect(menuTargets.value).toBeNull()
    await open('/')
  })

  it('other pages have the whole width, sign-in has no menu', async () => {
    await open('/settings')
    expect(page.find('.plain').exists()).toBe(true)
    expect(page.find('.desk__list').exists()).toBe(false)
    await router.push('/login')
    await flushPromises()
    expect(page.find('.login').exists()).toBe(true)
    expect(page.find('.desk-top').exists()).toBe(false)
  })

  it('a page of the whole width has its own list at the left, the next page has none of it', async () => {
    await open('/mock-server')
    expect(page.find('.rules').attributes('data-beside')).toBe('true')
    expect(page.find('#desk-list.desk-side .names').exists()).toBe(true)
    expect(page.find('.desk-sheet .names').exists()).toBe(false)
    await router.push('/settings')
    await flushPromises()
    expect(page.find('.names').exists()).toBe(false)
    expect(page.find('#desk-list').isVisible()).toBe(false)
    await router.push('/mock-server')
    await flushPromises()
    expect(page.find('#desk-list .names').exists()).toBe(true)
  })

  it('in a narrow window the list stays in the page', async () => {
    isNarrow.value = true
    await open('/mock-server')
    expect(page.find('#desk-list').exists()).toBe(false)
    expect(page.find('.desk-sheet .names').exists()).toBe(true)
  })

  it('on a phone a page says its name once: the line over it does', async () => {
    isPhone.value = true
    await open('/settings')
    expect(page.get('[data-test="desk-words"]').text()).toBe('Settings')
    expect(page.get('.desk-sheet__title').classes()).toContain('sr-only')
    isPhone.value = false
    await flushPromises()
    expect(page.get('.desk-sheet__title').classes()).not.toContain('sr-only')
  })

  it('on a phone the tab that is open says the name of its page', async () => {
    isPhone.value = true
    await open(`/page/of/${RouteName.SmtpRules}`)
    expect(page.get('.desk-tabs [aria-current]').text()).toBe('Rules')
    expect(page.get('.desk-sheet__title').classes()).toContain('sr-only')
  })

  it('on a phone shows one at a time, with a way back', async () => {
    isPhone.value = true
    await open('/smtp')
    expect(page.find('.event').exists()).toBe(false)
    await page.find('#b').trigger('click')
    await flushPromises()
    expect(page.find('.desk__list').attributes('inert')).toBeDefined()
    await page.find('[data-test="desk-back"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/smtp')
    expect(document.activeElement?.id).toBe('b')
    expect(mounted).toHaveBeenCalledTimes(1)
  })

  it('the right side is an empty sheet while the list loads, and says so only after', async () => {
    const side = mount(DeskEmpty, { props: { isLoading: true } })
    expect(side.classes()).toContain('desk-sheet')
    expect(side.text()).toBe('')
    await side.setProps({ isLoading: false })
    expect(side.text()).toContain('Nothing is open')
  })
})
