import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { pluginFileMock } from '@/entities/plugin/mocks'
import { useSettingsStore } from '@/shared/stores'
import type { ServerEvent } from '@/shared/types'
import MakeCard from './make-card.vue'

const event = (payload: object = {}, headers: object = {}) =>
  ({
    uuid: 'e1', timestamp: 1, type: 'http-dump',
    payload: { request: { method: 'POST', uri: '/webhooks/orders', body: '{"event":"paid"}', headers }, ...payload }
  }) as unknown as ServerEvent<unknown>

const CARD = { taken: true, why: '', card: { title: 'paid', labels: [], blocks: [] }, error: '', warnings: [], duration_ms: 1 }
let plugins: (typeof pluginFileMock)[]
let takers: string[]
let lists: number
let holdTry: Promise<void> | null
let saves: { overwrite: boolean; name: string }[]

const render = async (of = event(), query = '') => {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div/>' } }] })
  await router.push(`/http-dump/e1${query}`)
  const wrapper = mount(MakeCard, { props: { event: of }, attachTo: document.body, global: { plugins: [router] } })
  await settle()
  return { wrapper, router }
}
const settle = async () => {
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
}

describe('MakeCard', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useSettingsStore().availableEvents = ['http-dump', 'plugin']
    plugins = []
    saves = []
    takers = ['orders']
    lists = 0
    holdTry = null
    // happy-dom and jsdom have no modal dialogs.
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true }
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : null
      if (url.endsWith('/try')) {
        if (!('source' in body)) await holdTry
        // A saved file is tried by its name alone.
        const isTaken = 'source' in body || takers.includes(body.name)
        return new Response(JSON.stringify(isTaken ? CARD : { ...CARD, taken: false, why: 'path', card: null }))
      }
      if (init?.method === 'POST') {
        saves.push(body)
        if (plugins.some((p) => p.name === body.name) && !body.overwrite) {
          return new Response('{"error":"a plugin of this name exists"}', { status: 409 })
        }
        return new Response(JSON.stringify({ ...pluginFileMock, name: body.name }))
      }
      lists++
      return new Response(JSON.stringify({ enabled: true, dir: '/plugins', api: 1, plugins }))
    }))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('only where a plugin could take the request', async () => {
    expect((await render()).wrapper.find('[data-test="http-make-card"]').exists()).toBe(true)
    expect((await render(event({ proxy: true }))).wrapper.find('button').exists()).toBe(false)
    expect((await render(event({ plugin_error: { plugin: 'x', message: 'y' } }))).wrapper.find('button').exists()).toBe(false)
    useSettingsStore().availableEvents = ['http-dump']
    expect((await render()).wrapper.find('button').exists()).toBe(false)
  })

  it('from the address: opens once, a reload does not open it again', async () => {
    const { wrapper, router } = await render(event(), '?make=card')
    expect(wrapper.find('.plugin-make__how').exists()).toBe(true)
    expect(router.currentRoute.value.query.make).toBeUndefined()
  })

  it('the agent’s file shows up by itself', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    plugins = [pluginFileMock]
    const { wrapper } = await render(event(), '?make=card')
    expect(wrapper.text()).toContain('e1 (POST /webhooks/orders)')
    plugins = [pluginFileMock, { ...pluginFileMock, name: 'orders' }]
    vi.advanceTimersByTime(2000)
    await settle()
    expect(wrapper.get('[data-test="plugin-saved"]').text()).toContain('«orders» is saved and works')
  })

  it('a file for other requests does not end the wait', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const { wrapper } = await render(event(), '?make=card')
    plugins = [{ ...pluginFileMock, name: 'unrelated' }]
    vi.advanceTimersByTime(2000)
    await settle()
    expect(wrapper.find('[data-test="plugin-saved"]').exists()).toBe(false)
    plugins = [{ ...pluginFileMock, name: 'orders' }, ...plugins]
    vi.advanceTimersByTime(2000)
    await settle()
    expect(wrapper.get('[data-test="plugin-saved"]').text()).toContain('«orders»')
  })

  it('closed while the agent works: silent, and knows the file when opened again', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const { wrapper } = await render(event(), '?make=card')
    wrapper.get('dialog').element.dispatchEvent(new Event('close'))
    const asked = lists
    plugins = [{ ...pluginFileMock, name: 'orders' }]
    vi.advanceTimersByTime(6000)
    await settle()
    expect(lists).toBe(asked)
    await wrapper.get('[data-test="http-make-card"]').trigger('click')
    await settle()
    expect(wrapper.get('[data-test="plugin-saved"]').text()).toContain('«orders»')
  })

  it('«By hand» pressed while the agent’s file is tried: the file is found back on the agent’s tab', async () => {
    let answer = () => {}
    holdTry = new Promise((resolve) => { answer = resolve })
    plugins = [{ ...pluginFileMock, name: 'orders' }]
    const { wrapper } = await render(event(), '?make=card')
    await wrapper.get('[data-test="plugin-how-hand"]').trigger('click')
    answer()
    await settle()
    expect(wrapper.find('[data-test="plugin-saved"]').exists()).toBe(false)
    await wrapper.get('[data-test="plugin-how-agent"]').trigger('click')
    await settle()
    expect(wrapper.get('[data-test="plugin-saved"]').text()).toContain('«orders»')
  })

  it('by hand: a name that is taken is replaced only after a second yes', async () => {
    plugins = [{ ...pluginFileMock, name: 'mine' }]
    const { wrapper } = await render(event(), '?make=card')
    await wrapper.get('[data-test="plugin-how-hand"]').trigger('click')
    await settle()
    expect(wrapper.get('[data-test="plugin-verdict"]').text()).toBe('Makes a card')
    await wrapper.get('input').setValue('Bad Name')
    await wrapper.get('[data-test="plugin-save"]').trigger('click')
    expect(saves).toEqual([])
    await wrapper.get('input').setValue('mine')
    await wrapper.get('[data-test="plugin-save"]').trigger('click')
    await settle()
    await wrapper.get('[data-test="plugin-name-taken"] button').trigger('click')
    await settle()
    expect(saves.map((s) => s.overwrite)).toEqual([false, true])
    expect(wrapper.find('[data-test="plugin-saved"]').exists()).toBe(true)
  })

  it('a sender that names the type itself: says why no card will come', async () => {
    const { wrapper } = await render(event({}, { 'X-Buggregator-Event': ['http-dump'] }), '?make=card')
    await wrapper.get('[data-test="plugin-how-hand"]').trigger('click')
    await settle()
    await wrapper.get('[data-test="plugin-save"]').trigger('click')
    await settle()
    expect(wrapper.get('[data-test="plugin-saved"]').text()).toContain('names its type itself')
  })
})
