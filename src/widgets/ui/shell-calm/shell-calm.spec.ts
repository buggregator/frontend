import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useLookStore, useSettingsStore } from '@/shared/stores'
import { LocalStorageKeys, RouteName } from '@/shared/types'
import { useSidebarDrawer } from '../layout-sidebar'
import ShellCalm from './shell-calm.vue'

vi.mock('@/shared/lib/use-events', () => ({
  useEvents: () => ({ events: { getAll: vi.fn() }, getItemsCount: ref(() => 0) })
}))
vi.mock('@/entities/xdebug/lib', () => ({ useXdebugEnabled: () => ref(true) }))
vi.mock('@/entities/sentry/lib', () => ({
  useKindCounts: () => ({ counts: ref({ errors: 3, traces: 2, logs: 1 }), stored: ref(null) })
}))

const items = new Map<string, string>()
const memoryStorage = {
  getItem: (key: string) => items.get(key) ?? null,
  setItem: (key: string, value: string) => void items.set(key, String(value)),
  removeItem: (key: string) => void items.delete(key),
  clear: () => items.clear()
}
const media = (phone: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: phone && query.includes('max-width'),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }))

const page = { template: '<div/>' }
const routes = [
  { path: '/', name: RouteName.Home, component: page },
  { path: '/sentry/event/:id', name: RouteName.SentryExceptionDetail, component: page },
  ...Object.values(RouteName)
    .filter((name) => ![RouteName.Home, RouteName.EventList, RouteName.SentryExceptionDetail].includes(name))
    .map((name) => ({ path: `/${name}`, name, component: page })),
  { path: '/:type', name: RouteName.EventList, component: page }
]

const mounted: Array<{ unmount: () => void }> = []
const open = async (path = '/', attrs = {}) => {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  const wrapper = mount(ShellCalm, {
    props: { title: 'Page' },
    attrs,
    slots: { default: '<p class="content">content</p>' },
    global: { plugins: [router], stubs: { ShellOverlays: true } },
    attachTo: document.body
  })
  mounted.push(wrapper)
  await flushPromises()
  return { wrapper, router }
}

describe('ShellCalm', () => {
  it('says once that the look is new, and leads back to the old one', async () => {
    const look = useLookStore()
    const { wrapper } = await open()
    expect(wrapper.find('[data-test=look-note]').exists()).toBe(false)

    // Calm without a choice: as it is once the default changes.
    look.look = 'a'
    await vi.dynamicImportSettled()
    await flushPromises()
    const [back, keep] = wrapper.get('[data-test=look-note]').findAll('button')
    await keep.trigger('click')
    expect(look.look).toBe('a')
    expect(wrapper.find('[data-test=look-note]').exists()).toBe(false)

    look.isChosen = false
    await flushPromises()
    await wrapper.get('[data-test=look-note]').get('button').trigger('click')
    expect(back.text()).toBe('Back to the classic look')
    expect(look.look).toBe('today')
    expect(items.get('look')).toBe('today')
  })

  beforeEach(() => {
    items.clear()
    vi.stubGlobal('localStorage', memoryStorage)
    media(false)
    setActivePinia(createPinia())
    useSettingsStore().availableEvents = [
      'sentry', 'ray', 'var-dump', 'inspector', 'monolog', 'smtp', 'sms', 'csp',
      'html', 'broadcast', 'http-dump', 'profiler', 'xdebug-trace', 'genai'
    ]
  })
  afterEach(() => {
    mounted.splice(0).forEach((w) => w.unmount())
    useSidebarDrawer().close()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  // `.settings-page { display: block }` once pushed the whole page below the menu.
  it('keeps the class of the page off the box that lays out the menu and the page', async () => {
    const { wrapper } = await open('/settings', { class: 'settings-page' })
    expect(wrapper.element.classList.contains('settings-page')).toBe(true)
    expect(wrapper.get('.calm').classes()).toEqual(['calm'])
    expect(wrapper.get('main .content').text()).toBe('content')
  })

  it('marks the entry of the page on screen, also on a page below it', async () => {
    const { wrapper } = await open('/sentry/event/1')
    expect(wrapper.findAll('[aria-current="page"]').map((a) => a.attributes('data-test'))).toContain('calm-errors')
  })

  it('folds into the strip and remembers it', async () => {
    const { wrapper } = await open()
    await wrapper.get('[data-test="calm-fold"]').trigger('click')
    expect(wrapper.find('.calm-menu--folded').exists()).toBe(true)
    expect(items.get(LocalStorageKeys.SidebarCollapsed)).toBe('true')
    expect(wrapper.get('[data-test="calm-fold"]').attributes('aria-label')).toBe('Keep the menu open')
  })

  it('the strip under the mouse stays open on the next page, until the mouse is seen elsewhere', async () => {
    const pointer = (type: string, pointerType: string) =>
      Object.assign(new Event(type, { bubbles: type !== 'pointerenter' }), { pointerType })
    const held = (w: Awaited<ReturnType<typeof open>>['wrapper']) => w.find('.calm-menu--held').exists()

    const first = (await open()).wrapper
    first.get('.calm-menu').element.dispatchEvent(pointer('pointerenter', 'touch'))
    expect(held((await open()).wrapper)).toBe(false)

    first.get('.calm-menu').element.dispatchEvent(pointer('pointerenter', 'mouse'))
    const next = (await open()).wrapper
    expect(held(next)).toBe(true)
    next.get('main').element.dispatchEvent(pointer('pointermove', 'mouse'))
    await nextTick()
    expect(held(next)).toBe(false)
    expect(held((await open()).wrapper)).toBe(false)
  })

  it('skip link moves the focus to the page', async () => {
    const { wrapper } = await open()
    await wrapper.get('.calm__skip').trigger('click')
    expect(document.activeElement).toBe(wrapper.get('main').element)
  })

  it('phone: the burger opens the menu and takes the focus in, Esc gives it back', async () => {
    media(true)
    const { wrapper } = await open()
    const burger = wrapper.get<HTMLElement>('[data-test="sidebar-burger"]')
    burger.element.focus()
    await burger.trigger('click')
    await flushPromises()
    expect(wrapper.find('.calm-menu--drawer').exists()).toBe(true)
    expect(wrapper.get('.calm-menu').element.contains(document.activeElement)).toBe(true)
    expect(wrapper.get('.calm__column').attributes('inert')).toBeDefined()

    await wrapper.get('.calm-menu').trigger('keydown', { key: 'Escape' })
    await nextTick()
    await flushPromises()
    expect(wrapper.find('.calm-menu--drawer').exists()).toBe(false)
    expect(document.activeElement).toBe(burger.element)
  })

  it('phone: going to a page closes the menu', async () => {
    media(true)
    const { wrapper, router } = await open()
    await wrapper.get('[data-test="sidebar-burger"]').trigger('click')
    await router.push('/logs')
    await flushPromises()
    expect(wrapper.find('.calm-menu--drawer').exists()).toBe(false)
  })
})
