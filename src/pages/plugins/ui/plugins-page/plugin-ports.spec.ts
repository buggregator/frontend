import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { closedPortMock, failedPortMock, pluginFileMock, portPluginMock } from '@/entities/plugin/mocks'
import { useEventsStore } from '@/shared/stores'
import PluginsPage from './plugins-page.vue'

const SOURCE = 'return {\n  listen = { port = 5140, message = "line" },\n}\n'
const FAILED = failedPortMock.last_error!.event

type Body = Record<string, unknown>
let listing: Record<string, unknown>
let tried: Body[]
let answer: object

const json = (body: unknown) => new Response(JSON.stringify(body))
const message = (over: object = {}) => ({
  bytes: btoa('<b>hi</b>'), card: { title: '<b>hi</b>', labels: [], blocks: [] }, reply: btoa('OK\n'), error: '', warnings: [], close: false, ...over
})
const result = (over: object = {}) => ({ taken: true, why: '', card: null, error: '', warnings: [], duration_ms: 1, ...over })

const settle = async () => {
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
}
const open = async (query = '') => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/plugins', component: PluginsPage }, { path: '/:p(.*)*', name: 'event-page', component: { template: '<div/>' } }]
  })
  await router.push(`/plugins${query}`)
  const page = mount(PluginsPage, { attachTo: document.body, global: { plugins: [router], stubs: { EventCardMapper: true } } })
  await settle()
  return { page, router }
}
type Page = Awaited<ReturnType<typeof open>>['page']
const wait = async (ms: number) => { vi.advanceTimersByTime(ms); await settle() }

beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true }
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] })
  setActivePinia(createPinia())
  tried = []
  answer = result({ messages: [message()] })
  listing = { enabled: true, dir: '/plugins', api: 1, container: false, plugins: [portPluginMock] }
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const { pathname } = new URL(url, 'http://localhost')
    const body = init?.body ? JSON.parse(String(init.body)) : null
    if (pathname === '/api/plugins/try') {
      tried.push(body)
      return json(answer)
    }
    const plugins = listing.plugins as (typeof portPluginMock)[]
    if (pathname === '/api/plugins') {
      if (init?.method !== 'POST') return json(listing)
      const saved = { ...portPluginMock, name: body.name }
      listing = { ...listing, plugins: [...plugins, saved] }
      return json(saved)
    }
    const one = plugins.find((p) => pathname === `/api/plugins/${p.name}`)
    return json(one ? { ...one, source: SOURCE, versions: [] } : { data: [], meta: {} })
  }))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('a plugin with a port', () => {
  it('shows its port and connections; the word on Docker only in a container', async () => {
    const { page } = await open()
    const text = page.get('.plugin-detail').text()
    expect(text).toContain('5140, open')
    expect(text).toMatch(/Connected now\s*2/)
    expect(text).not.toContain('Takes requests')
    expect(page.find('[data-test="plugin-publish"]').exists()).toBe(false)
    page.unmount()
    listing.container = true
    expect((await open()).page.get('[data-test="plugin-publish"]').text()).toContain('-p 5140:5140')
  })

  it('not open: who has the port, and the agent is asked for another one', async () => {
    listing.plugins = [closedPortMock]
    const { page } = await open()
    const box = page.get('[data-test="plugin-trouble"]').text()
    expect(box).toContain('Port 5140 is not open, so nothing reaches the plugin.')
    expect(box).toContain('The plugin «logs» has port 5140 already.')
    expect(page.find('[data-test="plugin-make-it-work"]').exists()).toBe(false)
  })

  it('failed: the words of messages, and «Make it work» tries that message', async () => {
    listing.plugins = [failedPortMock]
    const { page } = await open()
    const box = page.get('[data-test="plugin-trouble"]')
    expect(box.text()).toContain('could not read 1 of 5 messages. It is kept under Cards')
    expect(box.text()).toContain('The plugin says: not an RFC 5424 message.')
    expect(page.get('[data-test="plugin-open-request"]').attributes('href')).toBe(`/plugin/${FAILED}`)
    await page.get('[data-test="plugin-make-it-work"]').trigger('click')
    await settle()
    expect(tried).toEqual([{ name: 'syslog', source: SOURCE, event: FAILED }])
  })

  it.each(['paused', 'stopped'] as const)('takes requests too, %s: where both are kept', async (state) => {
    listing.plugins = [{ ...failedPortMock, state, takes: { method: 'POST' } }]
    const { page } = await open()
    expect(page.get('[data-test="plugin-trouble"]').text()).toContain(
      'its messages are kept under Cards, not read, and its requests under HTTP'
    )
  })

  it('takes requests too, its port is taken: the requests still come', async () => {
    listing.plugins = [{ ...closedPortMock, takes: { method: 'POST' } }]
    const { page } = await open()
    expect(page.get('[data-test="plugin-trouble"]').text()).toContain(
      'Port 5140 is not open, so no messages reach the plugin. Its requests still do.'
    )
  })

  it('takes requests too: both are shown, and a request it failed on opens under HTTP', async () => {
    const takes = { method: 'POST', path: '/reports/{name}', format: 'any' as const }
    listing.plugins = [
      { ...failedPortMock, takes, last_error: { ...failedPortMock.last_error!, via: 'http' as const } }
    ]
    const { page } = await open()
    const text = page.get('.plugin-detail').text()
    expect(text).toContain('5140, open')
    expect(text).toContain('POST /reports/{name}')
    expect(text).toContain('with JSON or XML')
    expect(page.get('[data-test="plugin-trouble"]').text()).toContain(
      'could not read 1 of 5 messages and requests. The last one is kept under HTTP.'
    )
    expect(page.get('[data-test="plugin-open-request"]').attributes('href')).toBe(
      `/http-dump/${FAILED}`
    )
  })

  it('from the page of a message: «Edit» opens on it, once', async () => {
    const { page, router } = await open('?plugin=syslog&try=e9')
    expect(tried[0]).toMatchObject({ event: 'e9' })
    expect(router.currentRoute.value.query).toEqual({ plugin: 'syslog' })
    expect(page.find('.plugin-edit__agent').exists()).toBe(true)
  })

  it('a plugin of requests keeps its «Edit»', async () => {
    listing.plugins = [pluginFileMock]
    const { page } = await open()
    vi.mocked(fetch).mockImplementationOnce(async () => json({ ...pluginFileMock, source: 'return {}', versions: [] }))
    await page.get('[data-test="plugin-edit"]').trigger('click')
    await settle()
    expect(page.find('.plugin-editor').exists()).toBe(true)
  })
})

describe('the try-out of a port', () => {
  const edit = async (): Promise<Page> => {
    const { page } = await open()
    await page.get('[data-test="plugin-edit"]').trigger('click')
    await settle()
    return page
  }

  it('typed bytes: card and reply of each message, markup stays text', async () => {
    const page = await edit()
    await page.get('textarea[data-test="wire-input"]').setValue('PING\nPING')
    await page.get('[data-test="wire-input-crlf"] input, input[data-test="wire-input-crlf"]').setValue(true)
    answer = result({ messages: [message(), message({ card: null, reply: undefined })], rest: 'AQI=', error: 'the client closed the connection in the middle of a message' })
    await wait(400)
    expect(tried.at(-1)).toMatchObject({ text: 'PING\r\nPING' })
    const [first, second] = page.findAll('[data-test="plugin-message-tried"]')
    expect(first.text()).toContain('<b>hi</b>')
    expect(first.find('b').exists()).toBe(false)
    expect(first.get('[data-test="plugin-reply"]').text()).toContain('OK')
    expect(second.text()).toContain('No card for this message.')
    expect(second.text()).toContain('The sender gets no answer.')
    expect(page.get('[data-test="plugin-try-error"]').text()).toContain('The rest could not be read.')
    expect(page.get('[data-test="plugin-rest"]').text()).toContain('01 02')
    expect(page.get('[data-test="plugin-verdict"]').text()).toBe('Does not read it')
  })

  it('hex goes as hex; a message that failed says why', async () => {
    const page = await edit()
    await page.get('[data-test="wire-input-hex"]').trigger('click')
    await page.get('textarea[data-test="wire-input"]').setValue('00 04')
    answer = result({ messages: [message({ card: null, error: 'syslog.lua:2: too short' })] })
    await wait(400)
    expect(tried.at(-1)).toMatchObject({ hex: '00 04' })
    expect(page.get('[data-test="plugin-message-error"]').text()).toContain('The plugin says: too short.')
  })
})

describe('a new plugin with a port', () => {
  const start = async () => {
    const { page } = await open()
    await page.get('[data-test="plugin-new-port"]').trigger('click')
    await settle()
    return page
  }

  it('an older server has no such button; the empty page has it', async () => {
    delete listing.container
    const { page } = await open()
    expect(page.find('[data-test="plugin-new-port"]').exists()).toBe(false)
    page.unmount()
    Object.assign(listing, { container: false, plugins: [] })
    expect((await open()).page.find('[data-test="plugin-new-port"]').exists()).toBe(true)
  })

  it('the agent first: the sentence has the port and the sender', async () => {
    listing.container = true
    const page = await start()
    await page.get('input[data-test="plugin-sender-field"]').setValue('a GPS tracker, see docs/gps.md.')
    const text = page.get('[data-test="plugin-port-dialog"]').text()
    expect(text).toContain('a TCP port of its own, 4010')
    expect(text).toContain('The messages come from this: a GPS tracker, see docs/gps.md.')
    expect(text).toContain('tell me how to publish the port')
    await page.get('input[data-test="plugin-port-field"]').setValue('5140')
    expect(page.get('[data-test="plugin-port-dialog"]').text()).toContain('The plugin «syslog» has this port.')
  })

  it('the agent’s file shows up by itself, one for requests does not', async () => {
    const page = await start()
    listing = { ...listing, plugins: [portPluginMock, { ...pluginFileMock, name: 'orders' }] }
    await wait(2000)
    expect(page.find('[data-test="plugin-saved"]').exists()).toBe(false)
    listing = { ...listing, plugins: [portPluginMock, { ...portPluginMock, name: 'gps', listen: { ...portPluginMock.listen!, port: 4010 } }] }
    await wait(2000)
    expect(page.get('[data-test="plugin-saved"]').text()).toContain('«gps» is saved and listens on port 4010')
    expect(page.get('[data-test="plugin-saved"]').text()).not.toContain('nc ')
  })

  it('by hand: the starter is tried on a line and saved', async () => {
    const page = await start()
    await page.get('[data-test="plugin-how-hand"]').trigger('click')
    await settle()
    expect(tried[0]).toMatchObject({ text: 'hello\n' })
    expect(String(tried[0].source)).toContain('port = 4010')
    await page.get('[data-test="plugin-save"]').trigger('click')
    await settle()
    expect(page.get('[data-test="plugin-saved"]').text()).toContain('«my-port» is saved')
    expect(page.get('[data-test="plugin-saved"]').text()).toContain("printf 'hello\\n' | nc ")
  })
})

const ev = (id: string, title: string, n: number) => ({ uuid: id, type: 'plugin', project: 'default', timestamp: 1798500000 + n, payload: { plugin: 'syslog', title, labels: [], blocks: [] } }) as never
const push = (...e: never[]) => useEventsStore().addList(e)
const pressed = (page: Page) => page.findAll('.plugin-editor__samples [aria-pressed="true"]').map((b) => b.text())
const edit = async (page: Page) => { await page.get('[data-test="plugin-edit"]').trigger('click'); await settle() }
const newPort = async (page: Page) => { await page.get('[data-test="plugin-new-port"]').trigger('click'); await settle() }
const closeWindow = (page: Page, test: string) => page.get(`[data-test="${test}"]`).element.dispatchEvent(new Event('close'))

describe('while cards keep coming, and after a save', () => {
  it('a message every 300 ms while a person edits: the typed text is tried', async () => {
    push(ev('a', 'one', 1))
    const { page } = await open()
    await edit(page)
    await page.get('.plugin-editor textarea').setValue('-- typed')
    for (let i = 0; i < 20; i++) { push(ev(`m${i}`, `line ${i}`, 10 + i)); await wait(300) }
    expect(tried.some((t) => t.source === '-- typed')).toBe(true)
  })
  it('the picked sample stays when its title comes again', async () => {
    listing.plugins = [failedPortMock]
    push(ev('p1', 'PING', 1), ev('s1', 'SET a', 2))
    const { page } = await open()
    await edit(page)
    await page.findAll('.plugin-editor__samples button').find((b) => b.text() === 'PING')!.trigger('click')
    push(ev('p2', 'PING', 3))
    await wait(1000)
    expect(pressed(page)).toEqual(['PING'])
  })
  it('«Open the plugin» right after the save', async () => {
    const { page } = await open()
    await newPort(page)
    await page.get('[data-test="plugin-how-hand"]').trigger('click'); await settle()
    await page.get('[data-test="plugin-save"]').trigger('click'); await settle()
    await page.get('[data-test="plugin-open-saved"]').trigger('click'); await settle()
    expect(page.find('[data-test="plugin-gone"]').exists()).toBe(false)
  })
  it('«Make it work» opens on the failed message, also when Edit was open before', async () => {
    push(ev('a', 'one', 1))
    const { page } = await open()
    await edit(page)
    closeWindow(page, 'plugin-edit-dialog')
    listing.plugins = [failedPortMock]
    await wait(5000)
    await page.get('[data-test="plugin-make-it-work"]').trigger('click'); await settle()
    expect(pressed(page)).toEqual(['The one it failed on'])
  })
  it('a plugin of requests with «listen =» in its text', async () => {
    listing.plugins = [pluginFileMock]
    const old = vi.mocked(fetch).getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (u, i) => String(u).endsWith('/stripe') ? json({ ...pluginFileMock, source: 'return { takes = {}, parse = function(r)\n local listen = r.body.listen\n end }', versions: [] }) : old(u, i))
    const { page } = await open()
    expect(page.get('.plugin-detail').text()).toContain('Takes requests')
  })
  it('the agent saved while the window was closed', async () => {
    const { page } = await open()
    await newPort(page)
    closeWindow(page, 'plugin-port-dialog')
    listing = { ...listing, plugins: [portPluginMock, { ...portPluginMock, name: 'gps', listen: { ...portPluginMock.listen!, port: 4010 } }] }
    await wait(6000)
    await newPort(page)
    expect(page.get('[data-test="plugin-saved"]').text()).toContain('«gps» is saved')
  })
  it('opened from a message: the focus goes back to «Edit»', async () => {
    const { page } = await open('?plugin=syslog&try=e9')
    closeWindow(page, 'plugin-edit-dialog')
    expect(document.activeElement).toBe(page.get('[data-test="plugin-edit"]').element)
  })
})
