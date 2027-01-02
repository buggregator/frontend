import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref, type Component } from 'vue'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import { LayoutSidebar } from '@/widgets/ui/layout-sidebar'
import { entryOfRoute, isEntryActive, MENU_ENTRIES, PAGES_WITHOUT_ENTRY, type MenuEntry } from '@/widgets/ui/menu'
import { ShellCalm } from '@/widgets/ui/shell-calm'
import { DeskRoot } from '@/widgets/ui/shell-desk'
import { eventLink } from '@/shared/lib/event-link'
import { useSettingsStore } from '@/shared/stores'
import { EventTypes, RouteName, type EventId } from '@/shared/types'
import { routes } from './routes'

vi.mock('@/shared/lib/use-events', () => ({
  useEvents: () => ({ events: { getAll: vi.fn() }, getItemsCount: ref(() => 0) })
}))
vi.mock('@/entities/xdebug/lib', () => ({ useXdebugEnabled: () => ref(true) }))

// The real addresses, without the pages and their guards.
const Page = { template: '<div/>' }
const bare = (list: readonly unknown[]): RouteRecordRaw[] =>
  (list as RouteRecordRaw[]).map(({ path, name, redirect, children }) =>
    redirect
      ? { path, redirect }
      : ({ path, name, component: Page, children: bare(children ?? []) } as RouteRecordRaw)
  )

const linksOf = async (menu: Component) => {
  const router = createRouter({ history: createMemoryHistory(), routes: bare(routes) })
  await router.push('/')
  const wrapper = mount(menu, {
    props: { title: 'Page' },
    global: { plugins: [router], stubs: { ShellOverlays: true } }
  })
  await flushPromises()
  const pages = wrapper.findAll('a[href^="/"]').map((a) => router.resolve(a.attributes('href')!))
  wrapper.unmount()
  return pages
}

// Routes named by an event type.
const TYPED = [RouteName.EventList, RouteName.EventPage]

// Every page is one click from the menu, or belongs to one that is (#12476).
describe('the menu reaches every page', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    setActivePinia(createPinia())
    useSettingsStore().availableEvents = [
      'sentry', 'ray', 'var-dump', 'inspector', 'monolog', 'smtp', 'sms', 'csp',
      'html', 'broadcast', 'http-dump', 'profiler', 'xdebug-trace', 'genai', 'mcp-debug', 'mqtt', 'plugin'
    ]
  })
  afterEach(() => vi.unstubAllGlobals())

  it('every route has an entry in the registry, or is known to have none', () => {
    const lost = Object.values(RouteName).filter(
      (name) => !entryOfRoute({ name, params: TYPED.includes(name) ? { type: 'smtp' } : {} })
    )
    expect(lost.sort()).toEqual([...PAGES_WITHOUT_ENTRY].sort())
  })

  it.each([
    ['Calm', ShellCalm, 'a', []],
    // The tabs over the list: Logs, Dumps and Profiles are one word each.
    ['Desk', DeskRoot, 'a', ['var-dump', 'html', 'monolog', 'xdebug-trace']],
    // Today's menu opens these by the tabs of a page it links to: Sentry's
    // own; in B also the sources of Dumps and Logs; in C «Observability».
    ['today, Navigation A', LayoutSidebar, 'a', ['metrics', 'crons']],
    ['today, Navigation B', LayoutSidebar, 'b', ['crons', 'var-dump', 'monolog']],
    ['today, Navigation C', LayoutSidebar, 'c', ['logs', 'metrics', 'crons']]
  ] as const)('%s: every entry has a link, or a tab', async (_, menu, variant, byTab) => {
    useSettingsStore().navVariant = variant
    const pages = await linksOf(menu)
    const missing = Object.values<MenuEntry>(MENU_ENTRIES)
      .filter((entry) => !pages.some((page) => isEntryActive(entry, page)))
      .map((entry) => entry.id)
    expect(missing).toEqual(byTab)
  })

  // Beside an event stands a list, not a page made for the whole width (#15241).
  it.each(Object.values(EventTypes))('Desk: an event «%s» opened by its address has a list beside it', async (type) => {
    window.history.replaceState(null, '')
    const router = createRouter({ history: createMemoryHistory(), routes: bare(routes) })
    await router.push(router.resolve(eventLink({ type, uuid: 'x' as EventId })).path)
    const wrapper = mount(DeskRoot, { global: { plugins: [router], stubs: { ShellOverlays: true } } })
    await flushPromises()
    const beside = window.history.state?.deskList
    wrapper.unmount()
    // No page of one event: its address leads to a page of the whole width.
    if (type === EventTypes.Broadcast) return expect(beside).toBeUndefined()
    const { name } = router.resolve(beside)
    expect([RouteName.Home, RouteName.EventList, RouteName.McpEvents, RouteName.SentryExceptions]).toContain(name)
  })
})
