import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { brokenPluginMock, failedPluginMock, pluginFileMock } from '@/entities/plugin/mocks'
import { useEventsStore } from '@/shared/stores'
import PluginsPage from './plugins-page.vue'

const SOURCE = 'return {\n  parse = function(req)\n    local a = req.body.annotations.summary\n  end,\n}\n'
const VERSION = { id: 'v1', at: '2026-12-28T10:00:00Z' }

type Call = { path: string; method: string; body: Record<string, unknown> | null }
let calls: Call[]
let listing: Record<string, unknown>
let refuse: Record<string, [number, string]>

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const serve = () =>
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const { pathname, search } = new URL(url, 'http://localhost')
    const method = init?.method ?? 'GET'
    const key = `${method} ${pathname}`
    calls.push({ path: pathname + search, method, body: init?.body ? JSON.parse(String(init.body)) : null })
    if (refuse[key]) return json({ error: refuse[key][1] }, refuse[key][0])
    if (key === 'GET /api/plugins') return json(listing)
    if (method === 'DELETE') return new Response(null, { status: 204 })
    const plugins = listing.plugins as (typeof pluginFileMock)[]
    const one = plugins?.find((p) => pathname.startsWith(`/api/plugins/${p.name}`))
    if (pathname.endsWith('/off')) return json({ ...one, state: 'off' })
    if (one) return json({ ...one, source: search ? '-- old text' : SOURCE, versions: [VERSION] })
    if (key === 'POST /api/plugins') return json(plugins[0])
    return json({ data: [], meta: {} })
  }))

const open = async (query = '') => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/plugins', component: PluginsPage }, { path: '/:p(.*)*', name: 'event-page', component: { template: '<div/>' } }]
  })
  await router.push(`/plugins${query}`)
  const page = mount(PluginsPage, { attachTo: document.body, global: { plugins: [router], stubs: { EventCardMapper: true } } })
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
  return { page, router }
}

describe('PluginsPage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    calls = []
    refuse = {}
    listing = { enabled: true, dir: '/plugins', api: 1, plugins: [failedPluginMock, brokenPluginMock, pluginFileMock] }
    serve()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('a failed plugin: how many requests, why in the words of the data, what to do; Lua is under closed details', async () => {
    const { page } = await open('?plugin=grafana')
    expect(page.get('[data-test="plugin-row-grafana"]').text()).toContain('Failed 3 times')
    const trouble = page.get('[data-test="plugin-trouble"]')
    expect(trouble.text()).toContain('The plugin works, but 3 of 44 requests did not become a card. They are kept under HTTP.')
    expect(trouble.text()).toContain('On the last one the plugin looked for «annotations.summary» and found no «annotations».')
    expect(trouble.findAll('.app-button').map((b) => b.text())).toEqual(['Copy for your AI agent', 'Open the request'])
    const details = trouble.get('details')
    expect(details.attributes('open')).toBeUndefined()
    expect(details.text()).toContain('grafana.lua:3:')
    expect(details.get('.plugin-excerpt').text()).toContain('annotations.summary')
    expect(page.get('[data-test="plugin-open-request"]').attributes('href')).toContain(failedPluginMock.last_error!.event)
  })

  it.each([
    [{ taken: 18, failed: 1 }, 'The plugin works, but 1 of 19 requests did not become a card. It is kept under HTTP. On this request the plugin looked for'],
    [{ taken: 0, failed: 1 }, 'The only request since Buggregator started did not become a card. It is kept under HTTP. On this request'],
    [{ taken: 0, failed: 2 }, 'None of the 2 requests since Buggregator started became a card. They are kept under HTTP. On the last one'],
    [{ taken: 5, failed: 0 }, 'The plugin failed on a request.'],
    [{ state: 'stopped', error: 'stopped after 5 failures in a row, the last: ran longer than 500ms' }, 'Stopped after five failures in a row. The plugin took too long.'],
    [{ last_error: { ...failedPluginMock.last_error, message: 'grafana.lua:3: boom' } }, 'grafana.lua:3: boom.']
  ])('the box says it for %o', async (over, words) => {
    listing.plugins = [{ ...failedPluginMock, ...over }]
    const { page } = await open('?plugin=grafana')
    const box = page.get('[data-test="plugin-trouble"]').text().replace(/\s+/g, ' ')
    expect(box.slice(0, box.indexOf('Details'))).toContain(words)
  })

  it('a file that does not load names its line and has no request to open', async () => {
    const { page } = await open('?plugin=invoices')
    expect(page.get('[data-test="plugin-trouble"]').text()).toContain('a mistake in its text at line 4')
    expect(page.find('[data-test="plugin-open-request"]').exists()).toBe(false)
  })

  it('a working one has no note; the row opens another and the address keeps it', async () => {
    const { page, router } = await open('?plugin=grafana')
    await page.get('[data-test="plugin-row-stripe"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.plugin).toBe('stripe')
    expect(page.find('[data-test="plugin-trouble"]').exists()).toBe(false)
  })

  it('off at once; a refusal is told and the switch stays', async () => {
    const { page } = await open('?plugin=stripe')
    refuse['POST /api/plugins/stripe/off'] = [403, 'the plugins folder /plugins cannot be written']
    await page.get('[data-test="plugin-switch"] input, input[data-test="plugin-switch"]').setValue(false)
    await flushPromises()
    expect(page.get('[role="alert"]').text()).toContain('cannot be written')
    expect(page.get('[data-test="plugin-row-stripe"]').text()).toContain('Works')
    refuse = {}
    await page.get('[data-test="plugin-switch"] input, input[data-test="plugin-switch"]').setValue(false)
    await flushPromises()
    expect(page.get('[data-test="plugin-row-stripe"]').text()).toContain('Off')
  })

  it('deletes only after a yes', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { page } = await open('?plugin=stripe')
    await page.get('[data-test="plugin-delete"]').trigger('click')
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
    confirm.mockReturnValue(true)
    await page.get('[data-test="plugin-delete"]').trigger('click')
    await flushPromises()
    expect(calls.find((c) => c.method === 'DELETE')?.path).toBe('/api/plugins/stripe')
    expect(page.find('[data-test="plugin-row-stripe"]').exists()).toBe(false)
  })

  it('an earlier version is shown, then saved over the file', async () => {
    const { page } = await open('?plugin=stripe')
    await page.findAll('button').find((b) => b.text() === 'Show')!.trigger('click')
    await flushPromises()
    await page.get('[data-test="plugin-restore"]').trigger('click')
    await flushPromises()
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ name: 'stripe', source: '-- old text', overwrite: true })
  })

  it('a name that is gone says so', async () => {
    const { page } = await open('?plugin=nope')
    expect(page.get('[data-test="plugin-gone"]').text()).toContain('«nope»')
  })

  it.each([
    ['off', { enabled: false, dir: '', plugins: [] }, 'plugins-off'],
    ['folder', { enabled: true, dir: '/plugins', error: 'permission denied', plugins: [] }, 'plugins-folder-error'],
    ['empty', { enabled: true, dir: '/plugins', plugins: [] }, 'plugins-empty']
  ])('%s has a screen of its own', async (_, over, test) => {
    listing = over
    const { page } = await open()
    expect(page.find(`[data-test="${test}"]`).exists()).toBe(true)
  })

  it('«No JSON is caught» only when the list of events is here', async () => {
    listing = { enabled: true, dir: '/plugins', plugins: [] }
    const { page } = await open()
    const store = useEventsStore()
    store.setListState('loading')
    await flushPromises()
    expect(page.text()).not.toContain('No JSON is caught yet')
    store.setListState('ready')
    await flushPromises()
    expect(page.text()).toContain('No JSON is caught yet')
  })

  it('says when plugins do not outlive the container, and only when the server knows', async () => {
    const { page } = await open()
    expect(page.find('[data-test="plugins-not-kept"]').exists()).toBe(false)
    page.unmount()
    listing.kept = false
    const again = await open()
    expect(again.page.get('[data-test="plugins-not-kept"]').text()).toContain('PLUGINS_DIR=/plugins')
  })
})
