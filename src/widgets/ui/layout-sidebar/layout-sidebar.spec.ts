import { DOMWrapper, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useServerUpdateStore } from '@/entities/server-update/lib'
import { availableStatus, restartingStatus, upToDateStatus } from '@/entities/server-update/mocks'
import { ALL_PROJECTS, useEventsStore, useProfileStore, useSettingsStore } from '@/shared/stores'
import { LocalStorageKeys, RouteName } from '@/shared/types'
import LayoutSidebar from './layout-sidebar.vue'
import { useSidebarDrawer } from './use-sidebar-drawer'

const totals = ref<Record<string, number>>({})
const fresh = ref<Record<string, number>>({})
vi.mock('@/shared/stores', async (original) => ({
  ...(await original<object>()),
  useKindTotals: () => ({ countOf: (type: string) => totals.value[type] ?? 0 })
}))
vi.mock('@/shared/lib/use-seen-events', () => ({
  useSeenEvents: () => ({ newCount: (type: string) => fresh.value[type] ?? 0 }),
}))
vi.mock('@/entities/xdebug/lib', () => ({ useXdebugEnabled: () => ref(false) }))
const kindCounts = ref<{ errors: number; traces: number; logs: number } | null>(null)
const storedCounts = ref<{ traces: number; logs: number } | null>(null)
vi.mock('@/entities/sentry/lib', () => ({
  useKindCounts: () => ({ counts: kindCounts, stored: storedCounts })
}))

const memoryStorage = () => {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, String(value)),
    removeItem: (key: string) => void items.delete(key),
    clear: () => items.clear(),
  }
}

const page = { template: '<div/>' }
const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', name: RouteName.Home, component: page },
    { path: '/settings', name: RouteName.Settings, component: page },
    { path: '/favorites', name: RouteName.Favorites, component: page },
    { path: '/mock-server', name: RouteName.MockServer, component: page },
    { path: '/xdebug', name: RouteName.Xdebug, component: page },
    { path: '/logs', name: RouteName.Logs, component: page },
    { path: '/llm-calls', name: RouteName.LlmCalls, component: page },
    { path: '/traces', name: RouteName.Traces, component: page },
    { path: '/sentry/exceptions', name: RouteName.SentryExceptions, component: page },
    { path: '/sentry/metrics', name: RouteName.SentryMetrics, component: page },
    { path: '/audit', name: RouteName.Audit, component: page },
    { path: '/login', name: RouteName.Login, component: page },
    { path: '/:type', name: RouteName.EventList, component: page },
  ],
})

// The sidebar's menus live in <body> (#6795): the component is attached to
// the page and the menus are looked up there.
const global = { plugins: [router] }
const mounted: Array<{ unmount: () => void }> = []
const render = () => {
  const wrapper = mount(LayoutSidebar, { global, attachTo: document.body })
  mounted.push(wrapper)
  return wrapper
}
const inPage = () => new DOMWrapper(document.body)
// A menu comes in a chunk of its own when it is opened.
const pressOpen = async (button: { trigger: (event: string) => Promise<void> }) => {
  await button.trigger('click')
  await vi.waitFor(() => inPage().get('[role="menu"]'), { timeout: 4000 })
}

// Nothing of one test is left on the page for the next (the drawer's state
// is app-wide).
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  useSidebarDrawer().close()
})
const settingsLink = (wrapper: ReturnType<typeof render>) => wrapper.get('a[title="Settings"]')

describe('LayoutSidebar: server update', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
    setActivePinia(createPinia())
  })

  afterEach(() => {
    useServerUpdateStore().stop()
    vi.unstubAllGlobals()
  })

  it('puts a dot on Settings when a newer version is available, and says it', () => {
    useServerUpdateStore().setStatus(availableStatus)
    const link = settingsLink(render())

    expect(link.find('[data-test="settings-update-dot"]').exists()).toBe(true)
    expect(link.attributes('aria-label')).toBe('Settings, Buggregator 2.10.0 is available')
    // It lands on Updates.
    expect(link.attributes('href')).toBe('/settings#updates')
  })

  it('has no dot when up to date or on an older server', () => {
    useServerUpdateStore().setStatus(upToDateStatus)
    const link = settingsLink(render())

    expect(link.find('[data-test="settings-update-dot"]').exists()).toBe(false)
    expect(link.attributes('aria-label')).toBe('Settings')
    expect(link.attributes('href')).toBe('/settings')
  })

  it('shows the connection as reconnecting while the server restarts', () => {
    useServerUpdateStore().setStatus(restartingStatus)
    const wrapper = render()

    const control = wrapper.get('[data-test="live-control"]')
    expect(control.attributes('title')).toBe('Reconnecting: the server is restarting')
    expect(control.classes()).toContain('live-control--reconnecting')
  })
})

const projects = [
  { key: 'default', name: 'Default', is_default: true },
  { key: 'shop', name: 'shop-api', is_default: false },
  { key: 'billing', name: 'billing', is_default: false },
]

const narrowScreen = (narrow: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: narrow && query.includes('max-width'),
    addEventListener: () => {},
    removeEventListener: () => {},
  }))

const press = (el: Element, key: string) =>
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))

describe('LayoutSidebar: menu and project switcher', () => {
  beforeEach(async () => {
    vi.stubGlobal('localStorage', memoryStorage())
    narrowScreen(false)
    setActivePinia(createPinia())
    useSettingsStore().availableEvents = ['sentry', 'http-dump', 'smtp']
    await router.push('/')
  })

  afterEach(() => {
    useServerUpdateStore().stop()
    vi.unstubAllGlobals()
  })

  const withProjects = () => {
    const store = useEventsStore()
    store.setAvailableProjects(projects)
    store.setActiveProjectKey('shop')
  }

  it('keeps «All events» in the menu when there are several projects', () => {
    withProjects()
    const wrapper = render()

    expect(wrapper.find('a[aria-label="All events"]').exists()).toBe(true)
  })

  it('names the current project on the switcher', () => {
    withProjects()
    localStorage.setItem(LocalStorageKeys.SidebarCollapsed, 'false')
    const wrapper = render()
    const button = wrapper.get('[data-test="project-switcher"]')

    expect(button.text()).toContain('shop-api')
    expect(button.attributes('aria-label')).toBe('Project: shop-api. Switch project')
  })

  it('opens the project list on the current project, moves with arrows, closes with Esc', async () => {
    withProjects()
    const wrapper = render()
    const button = wrapper.get('[data-test="project-switcher"]')

    await pressOpen(button)
    const menu = inPage().get('[role="menu"][aria-label="Project list"]')
    expect(document.activeElement?.textContent).toContain('shop-api')

    press(document.activeElement!, 'ArrowDown')
    expect(document.activeElement?.textContent).toContain('billing')

    press(menu.element, 'Escape')
    await wrapper.vm.$nextTick()
    expect(inPage().find('[aria-label="Project list"]').exists()).toBe(false)
    expect(document.activeElement).toBe(button.element)
    wrapper.unmount()
  })

  it.each([
    ['/settings', 'Settings'],
    ['/favorites', 'Favorites'],
    ['/mock-server', 'Mock server'],
    ['/', 'Events'],
  ])('marks the current page (%s) in the menu', async (path, title) => {
    await router.push(path)
    const wrapper = render()

    expect(wrapper.get(`a[title="${title}"]`).classes()).toContain('layout-sidebar__link--active')
  })

  it('below 1280 px the expand button opens the menu over the page, and Esc closes it', async () => {
    narrowScreen(true)
    const wrapper = render()
    const aside = wrapper.get('aside')
    expect(aside.classes()).toContain('layout-sidebar--collapsed')

    await wrapper.get('button[aria-label="Expand sidebar"]').trigger('click')
    expect(aside.classes()).toContain('layout-sidebar--overlay')
    expect(aside.classes()).not.toContain('layout-sidebar--collapsed')
    // Opening it does not change the remembered desktop choice.
    expect(localStorage.getItem(LocalStorageKeys.SidebarCollapsed)).toBeNull()

    press(aside.element, 'Escape')
    await wrapper.vm.$nextTick()
    expect(aside.classes()).not.toContain('layout-sidebar--overlay')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Expand sidebar')
    wrapper.unmount()
  })

  it('opens as a drawer from the header burger (phone) and gives the focus back to it on Esc', async () => {
    narrowScreen(true)
    const burger = document.createElement('button')
    burger.setAttribute('aria-label', 'Open menu')
    document.body.appendChild(burger)
    const wrapper = render()
    const aside = wrapper.get('aside')

    burger.focus()
    useSidebarDrawer().open()
    await flushPromises()
    expect(aside.classes()).toContain('layout-sidebar--overlay')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Close menu')

    press(aside.element, 'Escape')
    await flushPromises()
    expect(aside.classes()).not.toContain('layout-sidebar--overlay')
    expect(document.activeElement).toBe(burger)
    burger.remove()
  })

  it('gives the focus back to the opener passed in, even when a tap did not focus it (iOS)', async () => {
    narrowScreen(true)
    const burger = document.createElement('button')
    document.body.appendChild(burger)
    const wrapper = render()
    const aside = wrapper.get('aside')

    useSidebarDrawer().open(burger)
    await flushPromises()
    press(aside.element, 'Escape')
    await flushPromises()
    expect(document.activeElement).toBe(burger)
    burger.remove()
  })

  it('closes the drawer on a tap on the backdrop', async () => {
    narrowScreen(true)
    const wrapper = render()
    useSidebarDrawer().open()
    await flushPromises()

    await inPage().get('[data-test="sidebar-backdrop"]').trigger('click')
    expect(wrapper.get('aside').classes()).not.toContain('layout-sidebar--overlay')
    expect(useSidebarDrawer().isOpen.value).toBe(false)
  })

  it('closes the overlay menu when a page is picked', async () => {
    narrowScreen(true)
    const wrapper = render()
    await wrapper.get('button[aria-label="Expand sidebar"]').trigger('click')

    await router.push('/settings')
    await wrapper.vm.$nextTick()
    expect(wrapper.get('aside').classes()).not.toContain('layout-sidebar--overlay')
  })
})

describe('LayoutSidebar: project list rows', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    narrowScreen(false)
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('ticks the current project and shows the key only when it differs from the name', async () => {
    const store = useEventsStore()
    store.setAvailableProjects([
      { key: 'default', name: 'Default', is_default: true },
      { key: 'shop', name: 'shop-api', is_default: false },
    ])
    store.setActiveProjectKey('shop')
    const wrapper = render()
    await pressOpen(wrapper.get('[data-test="project-switcher"]'))

    const [all, def, shop] = inPage().findAll('[role="menuitemradio"]')
    expect(shop.attributes('aria-current')).toBe('true')
    expect(shop.find('[data-test="project-current"]').exists()).toBe(true)
    expect(def.attributes('aria-current')).toBeUndefined()
    expect(def.find('[data-test="project-current"]').exists()).toBe(false)

    expect(all.find('.project-menu__key').exists()).toBe(false)

    // «default» repeats «Default»: no key. «shop» differs from «shop-api»: shown.
    expect(def.find('.project-menu__key').exists()).toBe(false)
    expect(shop.get('.project-menu__key').text()).toBe('shop')
    wrapper.unmount()
  })

  it('draws each project as the pixel bug of its key, the same bug on the switcher', async () => {
    const store = useEventsStore()
    store.setAvailableProjects(projects)
    store.setActiveProjectKey('shop')
    const wrapper = render()
    // Drawn in two components: only their style marks and classes may differ.
    const drawn = (el: Pick<DOMWrapper<Element>, 'html'>) => el.html().replace(/ (data-v-\w+=""|class="[^"]*")/g, '')
    const switcherBug = drawn(wrapper.get('[data-test="project-switcher"] [data-test="project-avatar"]'))
    await pressOpen(wrapper.get('[data-test="project-switcher"]'))

    const rows = inPage().findAll('[role="menuitemradio"]')
    const bugs = rows.map((row) => drawn(row.get('[data-test="project-avatar"]')))
    expect(bugs[2]).toBe(switcherBug)
    expect(new Set(bugs).size).toBe(4)
    expect(wrapper.html()).not.toContain('linear-gradient')
    wrapper.unmount()
  })
})

describe('LayoutSidebar: all projects', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    sessionStorage.clear()
    narrowScreen(false)
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('starts on every project and offers it first in the list', async () => {
    useEventsStore().setAvailableProjects(projects)
    const wrapper = render()
    const button = wrapper.get('[data-test="project-switcher"]')
    expect(button.attributes('aria-label')).toBe('Project: All projects. Switch project')

    await button.trigger('click')
    const rows = inPage().findAll('[role="menuitemradio"]')
    expect(rows).toHaveLength(4)
    expect(rows[0].text()).toBe('All projects')
    expect(rows[0].attributes('aria-current')).toBe('true')
    wrapper.unmount()
  })

  it('counts new events of the other projects until they are opened', async () => {
    const store = useEventsStore()
    store.setAvailableProjects(projects)
    store.setActiveProjectKey('shop')
    const wrapper = render()
    expect(wrapper.find('[data-test="project-new-dot"]').exists()).toBe(false)

    store.noteReceived({ uuid: 'a', project: 'billing' })
    store.noteReceived({ uuid: 'b', project: 'billing' })
    store.noteReceived({ uuid: 'c', project: 'shop' })
    await wrapper.vm.$nextTick()
    const button = wrapper.get('[data-test="project-switcher"]')
    expect(wrapper.find('[data-test="project-new-dot"]').exists()).toBe(true)
    expect(button.attributes('aria-label')).toContain('new events in other projects')

    await button.trigger('click')
    const counts = inPage().findAll('[data-test="project-new"]')
    expect(counts.map((c) => c.text())).toEqual(['2'])

    store.setActiveProjectKey(ALL_PROJECTS)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-test="project-new-dot"]').exists()).toBe(false)
    wrapper.unmount()
  })
})

describe('LayoutSidebar: groups and «new» badges', () => {
  beforeEach(async () => {
    vi.stubGlobal('localStorage', memoryStorage())
    narrowScreen(false)
    setActivePinia(createPinia())
    useSettingsStore().availableEvents = ['sentry', 'profiler', 'inspector', 'ray', 'http-dump', 'smtp', 'monolog']
    totals.value = { sentry: 5, ray: 2, smtp: 4 }
    fresh.value = { sentry: 3 }
    await router.push('/favorites')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    totals.value = {}
    fresh.value = {}
    storedCounts.value = null
  })

  // #9237: traces and Sentry/OTel logs arrive without a feed event.
  it('Sentry counts its traces and logs too, and is not dimmed for them', () => {
    totals.value = { sentry: 0 }
    fresh.value = {}
    storedCounts.value = { traces: 4, logs: 2 }
    const sentry = expanded().get('a[title="Sentry"]')

    expect(sentry.classes()).not.toContain('layout-sidebar__link--empty')
    expect(sentry.get('.layout-sidebar__count').text()).toBe('6')
    expect(sentry.attributes('aria-label')).toBe('Sentry, 6 events')
  })

  const expanded = () => {
    localStorage.setItem(LocalStorageKeys.SidebarCollapsed, 'false')
    return render()
  }

  it('puts event types in named groups, tools last', () => {
    useSettingsStore().navVariant = 'c'
    const groups = expanded().findAll('[role="group"]')
    const names = groups.map((g) => g.get('.layout-sidebar__group-title').text())

    expect(names).toEqual(['Errors & performance', 'Dumps', 'Mail & logs', 'Tools'])
    expect(groups[0].findAll('a').map((a) => a.attributes('title'))).toEqual(['Sentry', 'Profiler', 'Inspector'])
    expect(groups[3].find('a[title="Mock server"]').exists()).toBe(true)
  })

  // Menu variant C (#9246): one «Observability» entry under «All events»;
  // the Logs page is its tab, not a tool.
  it('variant C: Observability with the sum of errors, traces and logs; no Logs in Tools', () => {
    useSettingsStore().navVariant = 'c'
    kindCounts.value = { errors: 3, traces: 16, logs: 25 }
    const wrapper = expanded()
    const entry = wrapper.get('[data-test="nav-observability"]')

    expect(entry.attributes('href')).toBe('/traces')
    expect(entry.attributes('aria-label')).toBe('Observability, 44')
    expect(wrapper.find('a[title="Logs"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="nav-observe"]').exists()).toBe(false)
  })

  it('variant C: Observability while the server takes Sentry or Monolog', () => {
    useSettingsStore().navVariant = 'c'
    useSettingsStore().availableEvents = ['monolog', 'smtp']
    expect(expanded().find('[data-test="nav-observability"]').exists()).toBe(true)

    useSettingsStore().availableEvents = ['smtp']
    expect(expanded().find('[data-test="nav-observability"]').exists()).toBe(false)
  })

  it('variant C: its tabs light Observability, not Sentry; Sentry pages light Sentry', async () => {
    useSettingsStore().navVariant = 'c'
    const active = (w: ReturnType<typeof expanded>, sel: string) =>
      w.get(sel).classes().includes('layout-sidebar__link--active')

    await router.push('/logs')
    let wrapper = expanded()
    expect(active(wrapper, '[data-test="nav-observability"]')).toBe(true)

    await router.push('/sentry/exceptions?obs=1')
    wrapper = expanded()
    expect(active(wrapper, '[data-test="nav-observability"]')).toBe(true)
    expect(active(wrapper, 'a[title="Sentry"]')).toBe(false)

    await router.push('/sentry/exceptions')
    wrapper = expanded()
    expect(active(wrapper, '[data-test="nav-observability"]')).toBe(false)
    expect(active(wrapper, 'a[title="Sentry"]')).toBe(true)
    await router.push('/')
  })

  // Menu variant A (#9245): «Observe» first, Logs moves there from Tools.
  it('variant A: Observe — Errors, Traces, Logs — with counts, above the SDK groups', () => {
    useSettingsStore().navVariant = 'a'
    kindCounts.value = { errors: 3, traces: 16, logs: 0 }
    const groups = expanded().findAll('[role="group"]')
    const observe = groups[0]

    expect(observe.get('.layout-sidebar__group-title').text()).toBe('Observe')
    expect(observe.findAll('a').map((a) => a.attributes('href'))).toEqual(['/sentry/exceptions', '/traces', '/logs'])
    expect(observe.get('[data-test="nav-observe-traces"]').attributes('aria-label')).toBe('Traces, 16')
    expect(observe.get('[data-test="nav-observe-logs"]').find('.layout-sidebar__count').exists()).toBe(false)
    expect(groups.at(-1)!.find('a[title="Logs"]').exists()).toBe(false)
  })

  it('variant A: Logs turned off in Settings › Menu leaves Observe too', () => {
    useSettingsStore().navVariant = 'a'
    useSettingsStore().hiddenMenuItems = ['logs']
    expect(expanded().find('[data-test="nav-observe-logs"]').exists()).toBe(false)
    expect(expanded().find('[data-test="nav-observe-traces"]').exists()).toBe(true)
  })

  // Menu variant B (#9246): the menu by data kind, the SDK a source filter.
  it('variant B: kinds in «Your app» and «Messages», no SDK groups, no Observe', () => {
    useSettingsStore().navVariant = 'b'
    kindCounts.value = { errors: 3, traces: 16, logs: 0 }
    const wrapper = expanded()
    const titles = wrapper.findAll('[role="group"]').map((g) => g.get('.layout-sidebar__group-title').text())

    expect(titles).toEqual(['Your app', 'Messages', 'Sentry extras', 'Tools'])
    expect(wrapper.find('[data-test="nav-observe"]').exists()).toBe(false)
    expect(wrapper.find('a[title="Ray"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="nav-kind-traces"]').attributes('href')).toBe('/traces')
    expect(wrapper.get('[data-test="nav-kind-traces"]').attributes('aria-label')).toBe('Traces, 16')
    expect(wrapper.get('[data-test="nav-kind-logs"]').classes()).toContain('layout-sidebar__link--empty')
  })

  it('variant B: Errors carries the Sentry «N new»; Mail its count', () => {
    useSettingsStore().navVariant = 'b'
    kindCounts.value = { errors: 3, traces: 16, logs: 0 }
    const wrapper = expanded()

    expect(wrapper.get('[data-test="nav-kind-errors"]').get('[data-test="nav-new"]').text()).toBe('3 new')
    expect(wrapper.get('[data-test="nav-kind-errors"]').attributes('aria-label')).toBe('Errors, 3 new, 3')
  })

  it('variant B: lights Traces on the Traces page', async () => {
    useSettingsStore().navVariant = 'b'
    await router.push('/traces')
    expect(expanded().get('[data-test="nav-kind-traces"]').classes()).toContain('layout-sidebar__link--active')
    await router.push('/')
  })


  // The server serves mocks from the http-dump module (#6019).
  it('has no Mock server link when the server has http-dump off', () => {
    useSettingsStore().availableEvents = ['sentry', 'smtp']
    expect(expanded().find('a[title="Mock server"]').exists()).toBe(false)
  })

  it('shows «N new» and the total, and says both', () => {
    const sentry = expanded().get('a[title="Sentry"]')

    expect(sentry.get('[data-test="nav-new"]').text()).toBe('3 new')
    expect(sentry.get('.layout-sidebar__count').text()).toBe('5')
    expect(sentry.attributes('aria-label')).toBe('Sentry, 3 new, 5 events')
  })

  it('keeps the «new» number in the collapsed menu, without the word', () => {
    const sentry = render().get('a[title="Sentry"]')

    expect(sentry.get('[data-test="nav-new"]').text()).toBe('3')
    expect(sentry.find('.layout-sidebar__dot').exists()).toBe(false)
  })

  it('shows no badge where nothing is new, and dims types without events', () => {
    const wrapper = expanded()

    expect(wrapper.get('a[title="Ray"]').find('[data-test="nav-new"]').exists()).toBe(false)
    expect(wrapper.get('a[title="Profiler"]').classes()).toContain('layout-sidebar__link--empty')
    expect(wrapper.get('a[title="Sentry"]').classes()).not.toContain('layout-sidebar__link--empty')
  })

  it('leaves out entries turned off in Settings › Menu, with their «new» badge and an emptied group', () => {
    useSettingsStore().navVariant = 'c'
    useSettingsStore().hiddenMenuItems = ['sentry', 'profiler', 'inspector', 'mock-server', 'logs']
    const wrapper = expanded()

    expect(wrapper.find('a[title="Sentry"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="nav-new"]').exists()).toBe(false)
    expect(wrapper.find('a[title="Mock server"]').exists()).toBe(false)
    expect(wrapper.findAll('.layout-sidebar__group-title').map((t) => t.text())).toEqual(['Dumps', 'Mail & logs'])
    // The fixed entries stay.
    expect(wrapper.find('a[title="Events"]').exists()).toBe(true)
    expect(wrapper.find('a[title="Favorites"]').exists()).toBe(true)
    expect(wrapper.find('a[title="Settings"]').exists()).toBe(true)
  })

  it('shows «new» even with event counts turned off', () => {
    useSettingsStore().isVisibleEventCounts = false
    const sentry = expanded().get('a[title="Sentry"]')

    expect(sentry.find('[data-test="nav-new"]').exists()).toBe(true)
    expect(sentry.find('.layout-sidebar__count').exists()).toBe(false)
  })
})

describe('LayoutSidebar: logout', () => {
  beforeEach(async () => {
    vi.stubGlobal('localStorage', memoryStorage())
    narrowScreen(false)
    setActivePinia(createPinia())
    await router.push('/settings')
  })

  afterEach(() => vi.unstubAllGlobals())

  it('drops the token and goes to the login page', async () => {
    useSettingsStore().isAuthEnabled = true
    useProfileStore().setProfile({ username: 'ann', email: 'ann@example.test', avatar: 'https://example.test/a.png' })
    const wrapper = render()

    await pressOpen(wrapper.get('[aria-label="User profile menu"]'))
    const logout = inPage().findAll('[role="menuitem"]').find((b) => b.text().includes('Sign out'))!
    await logout.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe(RouteName.Login)
  })

  // #6772: who is signed in, at the top of the menu: name, then email.
  it('names the person and their email at the top of the menu, not as buttons', async () => {
    useSettingsStore().isAuthEnabled = true
    useProfileStore().setProfile({ username: 'Ann Smith', email: 'ann@example.test', avatar: '' })
    const wrapper = render()

    await pressOpen(wrapper.get('[aria-label="User profile menu"]'))
    const who = inPage().get('[data-test="user-menu-who"]')

    expect(who.text()).toContain('Ann Smith')
    expect(who.text()).toContain('ann@example.test')
    expect(who.element.tagName).not.toBe('BUTTON')
    // #6798: a label, not something to click or tab to.
    expect(who.attributes('tabindex')).toBeUndefined()
    expect(who.attributes('role')).toBeUndefined()
    expect(who.find('a, button, [tabindex]').exists()).toBe(false)
    expect(inPage().findAll('[role="menuitem"]').map((i) => i.text())).toEqual(['Sign out'])
  })

  // The focus goes into the menu: the same press would click «Sign out» there.
  it('Enter opens the menu and does nothing else', async () => {
    useSettingsStore().isAuthEnabled = true
    useProfileStore().setProfile({ username: 'ann', email: '', avatar: '' })
    const wrapper = render()

    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    wrapper.get('[aria-label="User profile menu"]').element.dispatchEvent(enter)
    expect(enter.defaultPrevented).toBe(true)
    await vi.waitFor(() => inPage().get('[role="menu"]'), { timeout: 4000 })
    wrapper.unmount()
  })

  it('ends the session on the server before going to the login page', async () => {
    const fetchMock = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(new Response(null, { status: 204 })))
    vi.stubGlobal('fetch', fetchMock)
    useSettingsStore().isAuthEnabled = true
    useProfileStore().setToken('tok')
    useProfileStore().setProfile({ username: 'ann', email: '', avatar: '' })
    const wrapper = render()

    await pressOpen(wrapper.get('[aria-label="User profile menu"]'))
    await inPage().get('[role="menuitem"]').trigger('click')
    await flushPromises()

    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/api/auth/logout'))).toBe(true)
    expect(useProfileStore().token).toBe('')
    expect(router.currentRoute.value.name).toBe(RouteName.Login)
  })

  it('gives admins the audit log in the menu', async () => {
    useSettingsStore().isAuthEnabled = true
    useProfileStore().setToken('tok')
    useProfileStore().setProfile({ username: 'ann', email: '', avatar: '', is_admin: true })
    const wrapper = render()

    await pressOpen(wrapper.get('[aria-label="User profile menu"]'))
    const items = inPage().findAll('[role="menuitem"]')

    expect(items.map((i) => i.text())).toEqual(['Audit log', 'Sign out'])
    expect(items[0].attributes('href')).toBe('/audit')
  })

  it('opens the menu and logs out without a picture: initials stand in', async () => {
    useSettingsStore().isAuthEnabled = true
    useProfileStore().setProfile({ username: 'Ann Smith', email: '', avatar: '' })
    const wrapper = render()

    expect(wrapper.get('[aria-label="User profile menu"] [data-test="user-avatar"]').text()).toBe('AS')
    await pressOpen(wrapper.get('[aria-label="User profile menu"]'))
    expect(inPage().get('[role="menu"]').text()).toContain('Ann Smith')
    const logout = inPage().findAll('[role="menuitem"]').find((b) => b.text().includes('Sign out'))!
    await logout.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe(RouteName.Login)
  })
})

// #6795: the project list opened under the two-row page header.
describe('LayoutSidebar: menus over the page header', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    narrowScreen(false)
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('puts the project list in <body>, on the popover layer', async () => {
    useEventsStore().setAvailableProjects([
      { key: 'default', name: 'Default', is_default: true },
      { key: 'shop', name: 'Shop', is_default: false },
    ] as never)
    const wrapper = render()

    await pressOpen(wrapper.get('[aria-label^="Project:"]'))
    const menu = document.body.querySelector<HTMLElement>(':scope > [role="menu"]')

    expect(menu?.getAttribute('aria-label')).toBe('Project list')
    expect(wrapper.element.contains(menu)).toBe(false)
    wrapper.unmount()
  })
})

// #11708: the page of the server's genai module, in every menu variant.
describe('LayoutSidebar: LLM calls', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
    setActivePinia(createPinia())
  })
  afterEach(() => vi.unstubAllGlobals())

  const links = () => render().findAll('a[href="/llm-calls"]').length

  it.each(['', 'a', 'b', 'c'])('variant «%s»: one link while the server has the module', (variant) => {
    const settings = useSettingsStore()
    settings.navVariant = variant as typeof settings.navVariant
    settings.availableEvents = ['genai'] as typeof settings.availableEvents
    expect(links()).toBe(1)
  })

  it('an older server, or turned off in Settings › Menu: no link', () => {
    const settings = useSettingsStore()
    expect(links()).toBe(0)
    settings.availableEvents = ['genai'] as typeof settings.availableEvents
    settings.hiddenMenuItems = ['llm-calls']
    expect(links()).toBe(0)
  })
})
