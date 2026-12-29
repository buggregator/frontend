import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { brokenPluginMock, failedPluginMock, pluginFileMock } from '@/entities/plugin/mocks'
import PluginsPage from './plugins-page.vue'

const SOURCE = 'return {\n  parse = function(req)\n    local a = req.body.annotations.summary\n  end,\n}\n'
const VERSION = { id: 'v1', at: '2026-12-28T10:00:00Z' }

type Call = { path: string; method: string; body: Record<string, unknown> | null }
let calls: Call[]
let source = SOURCE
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
    if (one) return json({ ...one, source: search ? '-- old text' : source, versions: [VERSION] })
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

describe('what is typed in «Edit» stays', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true }
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    setActivePinia(createPinia())
    calls = []
    source = SOURCE
    refuse = {}
    listing = { enabled: true, dir: '/plugins', api: 1, plugins: [failedPluginMock, brokenPluginMock, pluginFileMock] }
    serve()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  const settle = async () => { await flushPromises(); await vi.dynamicImportSettled(); await flushPromises() }
  const typeIn = async (query: string) => {
    const { page } = await open(query)
    await page.get('[data-test="plugin-edit"]').trigger('click')
    await settle()
    await page.get('.plugin-editor textarea').setValue('-- typed')
    return page
  }
  const typed = (page: Awaited<ReturnType<typeof typeIn>>) =>
    page.findAll('.plugin-editor textarea').map((t) => (t.element as HTMLTextAreaElement).value)

  it('an agent saves the plugin that is being edited', async () => {
    const page = await typeIn('?plugin=stripe')
    listing = { ...listing, plugins: [{ ...pluginFileMock, modified_at: '2027-01-01T00:00:00Z' }] }
    vi.advanceTimersByTime(5000)
    await settle()
    expect(typed(page)).toEqual(['-- typed'])
  })

  it('and the window says that the file has changed; the new text is one press away', async () => {
    const page = await typeIn('?plugin=stripe')
    source = '-- of the agent'
    listing = { ...listing, plugins: [{ ...pluginFileMock, modified_at: '2027-01-01T00:00:00Z' }] }
    vi.advanceTimersByTime(5000)
    await settle()
    expect(typed(page)).toEqual(['-- typed'])
    await page.get('[data-test="plugin-changed"] button').trigger('click')
    expect(typed(page)).toEqual(['-- of the agent'])
    expect(page.find('[data-test="plugin-changed"]').exists()).toBe(false)
  })

  it('nothing picked, a new plugin comes first in the list', async () => {
    listing = { ...listing, plugins: [pluginFileMock] }
    const page = await typeIn('')
    listing = { ...listing, plugins: [{ ...pluginFileMock, name: 'a-new' }, pluginFileMock] }
    vi.advanceTimersByTime(5000)
    await settle()
    expect(page.get('h2:not(#plugins-title)').text()).toBe('stripe')
    expect(typed(page)).toEqual(['-- typed'])
  })
})
