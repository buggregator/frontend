import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useServerUpdateStore } from '@/entities/server-update/lib'
import { availableStatus, downloadingStatus } from '@/entities/server-update/mocks'
import { ALL_PROJECTS, useConnectionStore, useEventsStore, useSettingsStore } from '@/shared/stores'
import type { ServerEvent } from '@/shared/types'
import ChannelPanel from './channel-panel.vue'

vi.mock('@/entities/xdebug/lib', () => ({ useXdebugEnabled: () => ref(false) }))

// Traces and Sentry/OTel logs from the server's counts (#9237).
const stored = ref<{ traces: number; logs: number } | null>(null)
vi.mock('@/entities/sentry/lib', () => ({ useKindCounts: () => ({ stored }) }))

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    '/mock-server',
    '/xdebug',
    '/settings',
    '/sentry/exceptions',
    '/sentry/traces',
    '/sentry/logs',
    '/:type'
  ].map((path) => ({
    path,
    name:
      { '/:type': 'event-list', '/sentry/traces': 'sentry-traces', '/sentry/logs': 'sentry-logs' }[path] ??
      path.slice(1),
    component: { template: '<div />' }
  }))
})

const event = (uuid: string, type = 'sentry') =>
  ({ uuid, type, project: 'shop', timestamp: 1, payload: {} }) as unknown as ServerEvent<unknown>

// The transport sets the connection status when it starts: set ours after.
const render = async (connected = true) => {
  const wrapper = mount(ChannelPanel, { global: { plugins: [router] }, attachTo: document.body })
  if (connected) useConnectionStore().addWSConnection()
  else useConnectionStore().removeWSConnection()
  await flushPromises()
  return wrapper
}

describe('ChannelPanel', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const settings = useSettingsStore()
    settings.availableEvents = ['sentry', 'profiler', 'inspector', 'ray', 'http-dump', 'var-dump', 'smtp', 'sms', 'monolog']
    settings.ports = { http: 8000, smtp: 1025, monolog: 9913, var_dumper: 9912, proxy: 8080 }
    useEventsStore().setAvailableProjects([{ key: 'shop', name: 'Shop backend', is_default: false }])
    useEventsStore().setActiveProjectKey('shop')
    document.body.innerHTML = ''
    stored.value = null
  })

  it('traces and logs without a feed event: says what arrived, not «Nothing»', async () => {
    stored.value = { traces: 4, logs: 1 }
    const wrapper = await render()
    expect(wrapper.text()).not.toContain('Point your app at it')
    expect(wrapper.get('[data-test="channel-panel-stored"]').text()).toBe(
      'No events in the feed yet, but 4 traces and 1 log arrived in Shop backend.'
    )
    expect(wrapper.get('[data-test="channel-panel-open-traces"]').attributes('href')).toBe('/sentry/traces')
    expect(wrapper.get('[data-test="channel-panel-open-logs"]').attributes('href')).toBe('/sentry/logs')
    expect(wrapper.get('[data-test="channel-sentry"] [data-test="channel-count"]').text()).toBe('4 traces, 1 log')
    wrapper.unmount()
  })

  it('names all projects when they are what is counted', async () => {
    useEventsStore().setActiveProjectKey(ALL_PROJECTS)
    stored.value = { traces: 4, logs: 0 }
    const wrapper = await render()
    expect(wrapper.get('[data-test="channel-panel-stored"]').text()).toContain('4 traces arrived in all projects.')
    wrapper.unmount()
  })

  it('only traces: no logs link', async () => {
    stored.value = { traces: 1, logs: 0 }
    const wrapper = await render()
    expect(wrapper.get('[data-test="channel-panel-stored"]').text()).toContain('but 1 trace arrived')
    expect(wrapper.find('[data-test="channel-panel-open-logs"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('names the project and counts the listening channels', async () => {
    const wrapper = await render()
    expect(wrapper.text()).toContain('project Shop backend (shop)')
    // 9 event channels + proxy + mock server listen; Xdebug is off.
    expect(wrapper.get('#channel-panel-all h2').text()).toBe('Listening on 11 channels')
    expect(wrapper.get('h1').text()).toBe('Waiting for the first event')
    expect(wrapper.get('[data-test="channel-xdebug"] [data-test="channel-status"]').text()).toBe('Off on this server')
    expect(wrapper.get('[data-test="channel-xdebug"]').text()).toContain('Turn it on with XDEBUG_PROXY_ENABLED')
    wrapper.unmount()
  })

  it('leaves out a section hidden in Settings › Menu', async () => {
    useSettingsStore().hiddenMenuItems = ['sms']
    const wrapper = await render()
    expect(wrapper.find('[data-test="channel-sms"]').exists()).toBe(false)
    expect(wrapper.get('#channel-panel-all h2').text()).toBe('Listening on 10 channels')
    wrapper.unmount()
  })

  it('fills counts in as events come, says it once, and offers the list', async () => {
    const wrapper = await render()
    expect(wrapper.get('[data-test="channel-sentry"] [data-test="channel-count"]').text()).toBe('0 events')
    expect(wrapper.find('[data-test="channel-panel-open-list"]').exists()).toBe(false)

    useEventsStore().addList([event('a')])
    await flushPromises()

    const sentry = wrapper.get('[data-test="channel-sentry"]')
    expect(sentry.get('[data-test="channel-count"]').text()).toBe('1 event · just now')
    expect(sentry.classes()).toContain('channel-card--events')
    expect(wrapper.get('[data-test="channel-panel-news"]').text()).toBe('1 new Sentry event')
    expect(wrapper.text()).toContain('1 event so far.')

    await wrapper.get('[data-test="channel-panel-open-list"]').trigger('click')
    expect(wrapper.emitted('open-list')).toHaveLength(1)
    wrapper.unmount()
  })

  it('the focus goes from the test button to the one that takes its place', async () => {
    const wrapper = await render()
    ;(wrapper.get('[data-test="channel-panel-test-event"]').element as HTMLElement).focus()

    useEventsStore().addList([event('a')])
    await flushPromises()

    expect(document.activeElement).toBe(wrapper.get('[data-test="channel-panel-open-list"]').element)
    wrapper.unmount()
  })

  it('one ready block for an app: errors first, the others a tab away', async () => {
    const wrapper = await render()
    expect(wrapper.get('[role="tabpanel"]').text()).toContain('SENTRY_LARAVEL_DSN=http://sentry@')
    await wrapper.findAll('[role="tab"]')[1].trigger('click')
    expect(wrapper.get('[role="tabpanel"]').text()).toContain('MAIL_PORT=1025')
    wrapper.unmount()
  })

  it('all setup guides stay folded until asked for', async () => {
    const wrapper = await render()
    const all = wrapper.get('[data-test="channel-panel-all"]')
    expect(all.attributes('aria-expanded')).toBe('false')
    expect(wrapper.get('#channel-panel-all').isVisible()).toBe(false)
    await all.trigger('click')
    expect(all.attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('#channel-panel-all').isVisible()).toBe(true)
    wrapper.unmount()
  })

  it('sends a test event to the project on screen, once per click', async () => {
    const post = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(new Response('{}')))
    vi.stubGlobal('fetch', post)
    const wrapper = await render()
    await wrapper.get('[data-test="channel-panel-test-event"]').trigger('click')
    await flushPromises()
    const sent = post.mock.calls.filter(([, init]) => init?.method === 'POST')
    expect(sent).toHaveLength(1)
    expect(sent[0][0]).toMatch(/\/api\/shop\/store\/$/)
    expect(JSON.parse(String(sent[0][1]?.body)).event_id).toMatch(/^[0-9a-f]{32}$/)
    vi.unstubAllGlobals()
    wrapper.unmount()
  })

  it('offline: every card «Not connected», a waiting title', async () => {
    const wrapper = await render(false)
    expect(wrapper.find('[data-test="channel-panel-offline"]').exists()).toBe(true)
    expect(wrapper.get('h1').text()).toBe('Waiting for the server')
    const states = wrapper.findAll('[data-test="channel-status"]').map((s) => s.text())
    expect(new Set(states)).toEqual(new Set(['Not connected']))
    wrapper.unmount()
  })

  it('links a card to its page and opens its setup help from the book button', async () => {
    const wrapper = await render()
    const smtp = wrapper.get('[data-test="channel-smtp"]')
    expect(smtp.get('a').attributes('href')).toBe('/smtp')
    expect(smtp.text()).toContain('smtp://localhost:1025')
    expect(wrapper.get('[data-test="channel-http-proxy"]').find('a').exists()).toBe(false)

    const help = smtp.get('[data-test="channel-help"]')
    expect(help.attributes('aria-label')).toBe('How to connect Mail')
    await help.trigger('click')
    await vi.waitFor(() => expect(document.body.querySelector('dialog[open]')).not.toBeNull())
    wrapper.unmount()
  })

  it('shows the update pill above the title while the server updates, not otherwise', async () => {
    // The pill is a lazy chunk: load it first, so a busy full run does not
    // outlast waitFor's second.
    await import('../update-progress')
    useServerUpdateStore().setStatus(availableStatus)
    const wrapper = await render()
    expect(wrapper.find('[data-test="update-pill"]').exists()).toBe(false)

    useServerUpdateStore().setStatus(downloadingStatus)
    await vi.waitFor(() => expect(wrapper.find('.channel-panel__start [data-test="update-pill"]').exists()).toBe(true))
    useServerUpdateStore().stop()
    wrapper.unmount()
  })

  it('says how Xdebug traces arrive in a few words', async () => {
    useSettingsStore().availableEvents.push('xdebug-trace')
    const wrapper = await render()
    expect(wrapper.get('[data-test="channel-xdebug-trace"]').text()).toContain('header X-Buggregator-Event: xdebug-trace')
    wrapper.unmount()
  })

  // A long host is cut in the middle: the port and path, which differ from
  // card to card, always show; Copy takes the address whole.
  it('keeps the end of the address apart and copies all of it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    const wrapper = await render()
    const smtp = wrapper.get('[data-test="channel-smtp"]')
    expect(smtp.get('.channel-card__address-start').text()).toBe('smtp://localhost')
    expect(smtp.get('.channel-card__address-tail').text()).toBe(':1025')
    const copy = smtp.get('[aria-label="Copy the address for Mail"]')
    await copy.trigger('click')
    await flushPromises()
    expect(writeText).toHaveBeenCalledWith('smtp://localhost:1025')
    expect(copy.attributes('aria-label')).toBe('Copied')
    vi.unstubAllGlobals()
    wrapper.unmount()
  })
  it('offers to connect an agent after the first step of the app', async () => {
    useSettingsStore().mcp = { state: 'on', path: '/mcp', auth: 'none', read_only: false }
    const wrapper = await render()
    await vi.dynamicImportSettled()
    await flushPromises()

    const agent = wrapper.get('[data-test="connect-agent"]').element
    const first = wrapper.get('[data-test="channel-panel-test-event"]').element
    expect(first.compareDocumentPosition(agent)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    // Straight under the page's h1: no heading level is skipped.
    expect(agent.querySelector('h2')?.textContent?.trim()).toBe('Connect an agent')
    wrapper.unmount()
  })
})
