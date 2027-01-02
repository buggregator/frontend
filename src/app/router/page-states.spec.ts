import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { ShellToday } from '@/widgets/ui/shell-today'
import { setShell } from '@/shared/lib/shell'
import { useSettingsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { routes } from './routes'

// One look for every list (#11885): nothing yet is SetupGuide or, where the
// setup help is a click away, StatusPanel; a failed load is StatusPanel, a
// running one is the skeleton. The real pages run here against a server
// that answers nothing, an error or an empty list.
const GUIDE = '.setup-guide'
const PANEL = '.status-panel'
const FAILED = '.status-panel--error'
const SKELETON = '.skeleton, .metrics-page__skeletons'

// Every list: its address and what it shows with nothing stored.
const LISTS: Partial<Record<RouteName, { path: string; empty: string }>> = {
  [RouteName.EventList]: { path: '/monolog', empty: PANEL },
  [RouteName.McpEvents]: { path: '/mcp-servers/events', empty: PANEL },
  [RouteName.Favorites]: { path: '/favorites', empty: PANEL },
  [RouteName.Broadcast]: { path: '/broadcast', empty: GUIDE },
  [RouteName.Logs]: { path: '/logs', empty: GUIDE },
  [RouteName.Traces]: { path: '/traces', empty: GUIDE },
  [RouteName.LlmCalls]: { path: '/llm-calls', empty: GUIDE },
  [RouteName.McpCalls]: { path: '/mcp-servers', empty: PANEL },
  [RouteName.McpTimeline]: { path: '/mcp-servers/timeline', empty: PANEL },
  [RouteName.McpServers]: { path: '/mcp-servers/servers', empty: PANEL },
  [RouteName.McpTools]: { path: '/mcp-servers/tools', empty: PANEL },
  [RouteName.McpProblems]: { path: '/mcp-servers/problems', empty: PANEL },
  [RouteName.MqttConnections]: { path: '/mqtt', empty: PANEL },
  [RouteName.MqttTopics]: { path: '/mqtt/topics', empty: PANEL },
  [RouteName.Metrics]: { path: '/metrics', empty: GUIDE },
  [RouteName.MockServer]: { path: '/mock-server', empty: '.mock-start--page' },
  [RouteName.Xdebug]: { path: '/xdebug', empty: GUIDE },
  [RouteName.ProxyRules]: { path: '/http-dump/rules', empty: GUIDE },
  [RouteName.SmtpRules]: { path: '/smtp/rules', empty: PANEL },
  [RouteName.Plugins]: { path: '/plugins', empty: PANEL },
  [RouteName.Checks]: { path: '/checks', empty: '.checks-start' },
  [RouteName.Audit]: { path: '/audit', empty: PANEL },
  [RouteName.SentryExceptions]: { path: '/sentry/exceptions', empty: PANEL },
  [RouteName.SentryTraces]: { path: '/sentry/traces', empty: GUIDE },
  [RouteName.SentryLogs]: { path: '/sentry/logs', empty: GUIDE },
  [RouteName.SentryMetrics]: { path: '/sentry/metrics', empty: GUIDE },
  [RouteName.SentryFeedback]: { path: '/sentry/feedback', empty: GUIDE },
  [RouteName.SentryCrons]: { path: '/sentry/crons', empty: GUIDE },
  [RouteName.SentryQueues]: { path: '/sentry/queues', empty: GUIDE }
}

// Not a list: one item, a form, or the home with its channel cards.
const NOT_LISTS = [
  RouteName.Login, RouteName.Settings, RouteName.Home, RouteName.EventPage, RouteName.McpEvent, RouteName.ProfilerCompare,
  RouteName.NotFound, RouteName.SentryExceptionDetail, RouteName.SentryTraceDetail,
  RouteName.SentryCronJob, RouteName.SentryQueueJob, RouteName.LlmChat, RouteName.McpConnect, RouteName.MqttConnect
]

type Answer = 'none' | 'error' | 'empty'
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

// Features that are off answer in their own shape; the rest is an empty list.
const emptyBody = (path: string) => {
  if (path === '/api/plugins') return { enabled: true, dir: '/plugins', api: 1, plugins: [] }
  if (path === '/api/plugin-series') return { series: [] }
  if (path === '/api/mqtt/status') return { enabled: true, way: 'none', listening: false, why_not: 'off', address: { port: null }, upstream: null, clients: 0 }
  if (path === '/api/xdebug') return { enabled: false, sessions: [] }
  return { data: [], meta: { total: 0 }, total: 0, facets: {}, rules: [], items: [], buckets: [] }
}
const serve = (answer: Answer) =>
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    const { pathname } = new URL(String(url), 'http://localhost')
    if (pathname === '/api/settings') return Promise.resolve(json({}))
    if (answer === 'none') return new Promise(() => {})
    if (answer === 'error') return Promise.resolve(json({ message: 'db' }, 500))
    if (pathname === '/api/metrics') return Promise.resolve(json({ message: 'off' }, 404))
    return Promise.resolve(json(emptyBody(pathname)))
  }))

const open = async (path: string) => {
  const settings = useSettingsStore()
  settings.isFetched = true
  // The audit log is a page only with sign-in on; no other middleware here.
  const router = createRouter({
    history: createMemoryHistory(),
    routes: routes.map((r) => ({ ...r, meta: {} })) as never
  })
  await router.push(path)
  const page = mount(RouterView, {
    attachTo: document.body,
    global: { plugins: [router], stubs: { LayoutSidebar: true } }
  })
  for (let i = 0; i < 6; i++) {
    await vi.dynamicImportSettled()
    await flushPromises()
  }
  return page
}

describe('the state of every list page', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    setShell({ component: ShellToday })
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  })
  afterEach(() => {
    setShell(null)
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('knows every page: a new one names its states here', () => {
    expect([...Object.keys(LISTS), ...NOT_LISTS].sort()).toEqual([...Object.values(RouteName)].sort())
  })

  describe.each(Object.entries(LISTS))('%s', (_, { path, empty }) => {
    it('nothing yet', async () => {
      serve('empty')
      const page = await open(path)
      expect(page.find(empty).exists(), page.text().slice(0, 400)).toBe(true)
      expect(page.find(FAILED).exists()).toBe(false)
      page.unmount()
    })

    it('a failed load: only the error, with «Try again»', async () => {
      serve('error')
      const page = await open(path)
      expect(page.find(FAILED).exists(), page.text().slice(0, 400)).toBe(true)
      expect(page.get(FAILED).text()).toContain('Try again')
      expect(page.find(GUIDE).exists()).toBe(false)
      page.unmount()
    })

    it('loading: the skeleton, never the word', async () => {
      serve('none')
      const page = await open(path)
      expect(page.find(SKELETON).exists(), page.text().slice(0, 400)).toBe(true)
      expect(page.text()).not.toMatch(/Loading(…|\.\.\.)/)
      expect(page.find(GUIDE).exists()).toBe(false)
      page.unmount()
    })
  })

  it.each(['/404', '/a/b/c'])('%s: «No such page» inside the usual layout', async (path) => {
    serve('empty')
    const page = await open(path)
    expect(page.get(PANEL).text()).toContain('No such page')
    expect(page.find('layout-sidebar-stub').exists()).toBe(true)
    page.unmount()
  })
})
