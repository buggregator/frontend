import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { PluginFile } from '@/entities/plugin'
import { pluginFileMock, readyPluginsMock } from '@/entities/plugin/mocks'
import PluginsPage from './plugins-page.vue'

let plugins: PluginFile[]
let posts: unknown[]
let examples: () => Response
let refusal: [number, string] | null

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const open = async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/plugins', component: PluginsPage }, { path: '/:p(.*)*', name: 'event-page', component: { template: '<div/>' } }]
  })
  await router.push('/plugins')
  const page = mount(PluginsPage, { attachTo: document.body, global: { plugins: [router], stubs: { EventCardMapper: true } } })
  await settle()
  return { page, router }
}
const settle = async () => {
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
}

beforeEach(() => {
  setActivePinia(createPinia())
  plugins = []
  posts = []
  refusal = null
  examples = () => json({ examples: readyPluginsMock })
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const { pathname } = new URL(url, 'http://localhost')
    if (pathname === '/api/plugin-examples') return examples()
    if (pathname === '/api/plugins' && init?.method === 'POST') {
      const body = JSON.parse(String(init.body))
      posts.push(body)
      if (refusal) return json({ error: refusal[1] }, refusal[0])
      const added = { ...pluginFileMock, name: body.example, taken: 0, last_taken_at: null }
      plugins = [...plugins, added]
      return json(added)
    }
    if (pathname === '/api/plugins') return json({ enabled: true, dir: '/plugins', plugins })
    const one = plugins.find((p) => pathname === `/api/plugins/${p.name}`)
    const source = readyPluginsMock.find((r) => r.name === one?.name)?.source ?? 'return {}'
    return json(one ? { ...one, source, versions: [] } : { data: [], meta: {} })
  }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('ready plugins', () => {
  it('no plugins yet: one press turns one on, opens it with what to do next, and takes the focus there', async () => {
    const { page, router } = await open()
    expect(page.get('[data-test="plugins-empty"]').text()).toContain('Turn on a ready one')
    await page.get('[data-test="ready-add-reports"]').trigger('click')
    await settle()
    expect(posts).toEqual([{ example: 'reports' }])
    expect(router.currentRoute.value.query.plugin).toBe('reports')
    expect(document.activeElement?.textContent?.trim()).toBe('reports')
    const next = page.get('[data-test="plugin-next"]')
    expect(next.findAll('[data-test="plugin-command"]').map((c) => c.get('code').text())).toEqual([
      `curl --data-binary @junit.xml ${window.location.origin}/reports/shop`,
      `vendor/bin/phpunit --log-junit socket://${window.location.hostname}:4010`
    ])
    expect(page.find('[data-test="ready-add-reports"]').exists()).toBe(false)
    expect(page.find('[data-test="ready-add-stripe"]').exists()).toBe(true)
  })

  it('beside plugins of the folder: only those that are not there, off ones count as there', async () => {
    plugins = [{ ...pluginFileMock, name: 'stripe', state: 'off' }]
    const { page } = await open()
    expect(page.findAll('[data-test^="ready-add-"]').map((b) => b.attributes('data-test'))).toEqual(['ready-add-reports'])
    plugins = []
  })

  it('without a command in its text, the address of this server is said', async () => {
    const { page } = await open()
    await page.get('[data-test="ready-add-stripe"]').trigger('click')
    await settle()
    expect(page.get('[data-test="plugin-next"] [data-test="plugin-address"] code').text()).toBe(window.location.origin)
  })

  it.each([
    ['/webhooks/other', false],
    ['/hooks/{name}', true],
    ['/orders/{order-id}', true]
  ])('the address has the path the plugin takes: %s', async (path, isOpen) => {
    plugins = [{ ...pluginFileMock, name: 'mine', takes: { method: 'POST', path }, taken: 0 }]
    const { page } = await open()
    const next = page.get('[data-test="plugin-next"]')
    expect(next.get('[data-test="plugin-address"] code').text()).toBe(window.location.origin + path)
    expect(next.text().includes('yours to choose')).toBe(isOpen)
  })

  it('left while it is being turned on: the next page keeps its address', async () => {
    const { page, router } = await open()
    page.get('[data-test="ready-add-reports"]').trigger('click')
    page.unmount()
    await router.push('/sentry')
    await settle()
    expect(router.currentRoute.value.fullPath).toBe('/sentry')
  })

  it('after the first card the commands stay, below', async () => {
    plugins = [{ ...pluginFileMock, name: 'reports', taken: 2 }]
    const { page } = await open()
    expect(page.find('[data-test="plugin-next"]').exists()).toBe(false)
    expect(page.get('[data-test="plugin-how-to"]').text()).toContain('phpunit')
  })

  it('a refusal is told, and the button works again', async () => {
    refusal = [403, 'the plugins folder /plugins cannot be written']
    const { page } = await open()
    await page.get('[data-test="ready-add-reports"]').trigger('click')
    await settle()
    expect(page.get('[role="alert"]').text()).toContain('cannot be written')
    refusal = null
    await page.get('[data-test="ready-add-reports"]').trigger('click')
    await settle()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.find('[data-test="plugin-row-reports"]').exists()).toBe(true)
  })

  it('an older server: no list, the link to the files instead', async () => {
    examples = () => new Response('<html></html>')
    const { page } = await open()
    expect(page.find('[data-test="ready-plugins"]').exists()).toBe(false)
    expect(page.get('[data-test="plugins-empty"] a[target="_blank"]').attributes('href')).toContain('examples/plugins')
  })
})
