import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import XdebugPage from './xdebug-page.vue'

const open = async (mode: string) => {
  const config = { enabled: true, addr: '127.0.0.1:9003', ide_addr: '127.0.0.1:9004', mode, allow_eval: false }
  vi.stubGlobal('fetch', vi.fn((url: string) =>
    Promise.resolve(new Response(JSON.stringify(String(url).endsWith('/api/xdebug') ? config : []), {
      headers: { 'content-type': 'application/json' }
    }))
  ))
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div/>' } }]
  })
  const w = mount(XdebugPage, { global: { plugins: [router] } })
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
  return w.get('[data-test=xdebug-waiting]').text()
}

describe('XdebugPage: no session yet', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('auto: the IDE has its own port', async () => {
    expect(await open('auto')).toContain('your IDE drives when it listens on port 9004')
  })

  it('gives the settings for php.ini with the port of this server', async () => {
    const text = await open('auto')
    expect(text).toContain('No script is stopped')
    expect(text).toContain('xdebug.client_port=9003')
  })

  it('proxy: no breakpoints from here', async () => {
    const text = await open('proxy')
    expect(text).toContain('Mode Proxy')
    expect(text).not.toContain('Set a breakpoint here')
  })

  it('standalone never calls the IDE: the guide does not ask for one', async () => {
    const text = await open('standalone')
    expect(text).toContain('Mode Standalone')
    expect(text).not.toContain('your IDE')
  })
})
