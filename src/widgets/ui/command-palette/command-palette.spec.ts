import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, type Pinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { setShell } from '@/shared/lib/shell'
import { useEventsStore, useSettingsStore } from '@/shared/stores'
import { EventTypes, RouteName } from '@/shared/types'
import CommandPalette from './command-palette.vue'

const memoryStorage = () => {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, String(value)),
    removeItem: (key: string) => void items.delete(key),
    clear: () => items.clear(),
  }
}

// Named, not «the active one»: a late action of the test before makes its own
// Pinia the active one again.
let pinia: Pinia

const setup = async () => {
  const page = { template: '<div/>' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: RouteName.Home, component: page },
      { path: '/settings', name: RouteName.Settings, component: page },
      { path: '/mock-server', name: RouteName.MockServer, component: page },
      { path: '/favorites', name: RouteName.Favorites, component: page },
      { path: '/traces', name: RouteName.Traces, component: page },
      { path: '/logs', name: RouteName.Logs, component: page },
      { path: '/:type', name: RouteName.EventList, component: page },
    ],
  })
  await router.push('/')
  useSettingsStore(pinia).availableEvents = Object.values(EventTypes)
  const wrapper = mount(CommandPalette, { global: { plugins: [router, pinia] }, attachTo: document.body })
  await flushPromises()
  const input = () => document.querySelector<HTMLInputElement>('input[role="combobox"]')!
  const type = async (text: string) => {
    input().value = text
    input().dispatchEvent(new Event('input'))
    await flushPromises()
  }
  const key = async (k: string) => {
    input().dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
    await flushPromises()
  }
  const options = () => Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'))
  const active = () => options().find((o) => o.getAttribute('aria-selected') === 'true')
  return { router, wrapper, input, type, key, options, active }
}

describe('CommandPalette', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{}', { status: 404 }))))
    pinia = createPinia()
    setActivePinia(pinia)
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('is a labelled dialog with the focus in its search box', async () => {
    const { wrapper, input } = await setup()

    expect(document.querySelector('dialog[aria-label="Go to"]')?.getAttribute('aria-modal')).toBe('true')
    expect(document.activeElement).toBe(input())
    expect(input().getAttribute('aria-activedescendant')).toBe(document.querySelector('[role="option"]')?.id)
    wrapper.unmount()
  })

  // The server serves mocks from the http-dump module (#6019).
  it('offers no Mock server page when the server has http-dump off', async () => {
    const { wrapper, type } = await setup()
    useSettingsStore(pinia).availableEvents = ['sentry', 'smtp']

    await type('mock')

    expect(document.querySelector('[data-command="page-mock-server"]')).toBeNull()
    wrapper.unmount()
  })

  it('finds pages and settings, best match first', async () => {
    const { wrapper, type, options } = await setup()

    await type('mock')

    expect(options()[0].dataset.command).toBe('page-mock-server')
    expect(options()[0].querySelector('mark')?.textContent).toBe('Mock')
    wrapper.unmount()
  })

  it('finds an event type by what it is for', async () => {
    const { wrapper, type, options } = await setup()

    await type('smtp')

    expect(options()[0].dataset.command).toBe('page-smtp')
    // Shows why it is there.
    expect(options()[0].querySelector('.palette__item-note')?.textContent).toBe('smtp')
    wrapper.unmount()
  })

  // Distributed traces are found by the words people use, not by «Sentry» (#9237).
  it.each(['otel', 'opentelemetry', 'span', 'trace'])('finds Traces by «%s»', async (word) => {
    const { wrapper, type, options } = await setup()

    await type(word)

    expect(options().map((o) => o.dataset.command)).toContain('page-traces')
    wrapper.unmount()
  })

  it.each(['otel', 'opentelemetry', 'sentry', 'monolog'])('finds the one Logs stream by «%s»', async (word) => {
    const { wrapper, type, options } = await setup()

    await type(word)

    const ids = options().map((o) => o.dataset.command)
    expect(ids).toContain('page-logs')
    expect(ids).not.toContain('page-sentry-logs')
    wrapper.unmount()
  })

  // Traces and Logs have their own pages now (#9320), not Sentry's tabs.
  it.each([
    ['traces', '/traces'],
    ['logs', '/logs'],
  ])('opens «%s» on its own page', async (word, path) => {
    const { router, wrapper, type, key } = await setup()

    await type(word)
    await key('Enter')

    expect(router.currentRoute.value.path).toBe(path)
    wrapper.unmount()
  })

  // Sentry alone (no Monolog) still feeds the Logs stream.
  it('offers Logs when only Sentry sends events', async () => {
    const { wrapper, type, options } = await setup()
    useSettingsStore().availableEvents = [EventTypes.Sentry]

    await type('logs')

    expect(options().map((o) => o.dataset.command)).toContain('page-logs')
    wrapper.unmount()
  })

  it.each([
    ['ray dump', 'page-ray'],
    ['var dumps', 'page-var-dump'],
    ['sentry exceptions', 'page-errors'],
    ['sentry', 'page-errors'],
    ['http dumps', 'page-http-dump']
  ])('the old name «%s» finds %s', async (word, id) => {
    const { wrapper, type } = await setup()
    await type(word)
    expect(document.querySelector(`[data-command="${id}"]`)).not.toBeNull()
    wrapper.unmount()
  })

  it('names Xdebug traces as function traces', async () => {
    const { wrapper, type } = await setup()

    await type('xdebug')

    expect(document.querySelector('[data-command="page-xdebug-trace"]')?.textContent).toContain('Function traces')
    wrapper.unmount()
  })

  it('moves with the arrows and opens with Enter', async () => {
    const { router, wrapper, type, key, active, input } = await setup()

    await type('settings')
    expect(active()?.dataset.command).toBe('page-settings')
    await key('ArrowDown')
    const second = active()!
    expect(input().getAttribute('aria-activedescendant')).toBe(second.id)
    await key('ArrowUp')
    await key('ArrowUp')
    expect(active()).toBe(document.querySelectorAll('[role="option"]')[document.querySelectorAll('[role="option"]').length - 1])
    await key('ArrowDown')

    await key('Enter')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe(RouteName.Settings)
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('takes you to the section of a setting', async () => {
    const { router, wrapper, type, key } = await setup()

    await type('phpstorm')
    await key('Enter')
    await flushPromises()

    expect(router.currentRoute.value.fullPath).toBe('/settings#editor')
    wrapper.unmount()
  })

  it('switches the project and marks the current one', async () => {
    const store = useEventsStore()
    store.projects.available = [
      { key: 'default', name: 'Default' },
      { key: 'shop', name: 'Shop backend' },
    ] as never
    store.setActiveProjectKey('default')
    const spy = vi.spyOn(store, 'setActiveProjectKey')
    const { wrapper, type, key, options } = await setup()

    await type('default')
    expect(options()[0].textContent).toContain('current')
    await type('shop')
    await key('Enter')

    expect(spy).toHaveBeenLastCalledWith('shop')
    wrapper.unmount()
  })

  it('sets the theme from an action', async () => {
    const { wrapper, type, key } = await setup()

    await type('theme: dark')
    await key('Enter')

    expect(useSettingsStore().themeMode).toBe('dark')
    wrapper.unmount()
  })

  it('says when nothing matches', async () => {
    const { wrapper, type, options } = await setup()

    await type('zzz')

    expect(options()).toHaveLength(0)
    expect(document.body.textContent).toContain('Nothing matches «zzz».')
    expect(document.querySelector('[role="status"]')?.textContent?.trim()).toBe('Nothing matches.')
    wrapper.unmount()
  })

  it('names the pages as the menu on screen does, in its order', async () => {
    setShell({ component: { template: '<div/>' }, pageName: (id) => (id === 'smtp' ? 'Mail' : undefined) })
    const { wrapper, options } = await setup()

    const labels = options().map((o) => o.querySelector('.palette__item-label')?.textContent?.trim())
    expect(labels.slice(0, 9)).toEqual(['All events', 'Errors', 'Traces', 'Logs', 'Metrics', 'Crons, queues', 'MQTT', 'Checks', 'Mail'])
    setShell(null)
    wrapper.unmount()
  })

  // The command may open another window: the focus must not be taken back after it.
  it('gives the focus back before the command runs', async () => {
    const opener = document.body.appendChild(document.createElement('button'))
    opener.focus()
    const { router, wrapper, type, key } = await setup()
    let focused: Element | null = null
    vi.spyOn(router, 'push').mockImplementation(async () => void (focused = document.activeElement))

    await type('settings')
    await key('Enter')

    expect(focused).toBe(opener)
    wrapper.unmount()
  })

  it('does not offer a setting the shell in use hides', async () => {
    const { wrapper, type, options } = await setup()
    const labels = () => options().map((o) => o.textContent ?? '').filter((text) => text.includes('Pin header'))
    await type('pin header')
    expect(labels()).toHaveLength(1)

    setShell({ component: { template: '<div/>' }, hiddenSettings: ['pin-header'] })
    await flushPromises()
    expect(labels()).toHaveLength(0)
    setShell(null)
    wrapper.unmount()
  })

  it('closes with Escape', async () => {
    const { wrapper } = await setup()

    // What the browser does on Escape.
    document.querySelector('dialog')!.close()

    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })
})
