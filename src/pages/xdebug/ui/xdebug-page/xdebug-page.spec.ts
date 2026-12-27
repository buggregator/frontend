import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSetupStack } from '@/widgets/ui/setup-guide/use-setup-prefs'
import XdebugPage from './xdebug-page.vue'

let last: ReturnType<typeof mount> | null = null
const openPage = async (mode: string, addr = '127.0.0.1:9003', sessions: object[] = []) => {
  const config = { enabled: true, addr, ide_addr: '127.0.0.1:9004', mode, allow_eval: false }
  const answer = (url: string) => {
    if (url.endsWith('/api/xdebug')) return config
    return url.endsWith('/sessions') ? sessions : []
  }
  vi.stubGlobal('fetch', vi.fn((url: string) =>
    Promise.resolve(new Response(JSON.stringify(answer(String(url))), {
      headers: { 'content-type': 'application/json' }
    }))
  ))
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div/>' } }]
  })
  const w = mount(XdebugPage, { global: { plugins: [router] } })
  last = w
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
  return w
}
const open = async (mode: string, addr?: string) =>
  (await openPage(mode, addr)).get('[data-test=xdebug-waiting]').text()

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

  it('shows php.ini even when Docker Compose was chosen in another setup guide', async () => {
    useSetupStack().setStack('docker-compose')
    const text = await open('auto')
    useSetupStack().setStack('')
    expect(text).toContain('xdebug.client_port=9003')
  })

  it('the settings name the port the debugger listens on', async () => {
    const text = await open('auto', '0.0.0.0:9010')
    expect(text).toContain('on port 9010')
    expect(text).toContain('xdebug.client_port=9010')
  })

  it('proxy: no empty card', async () => {
    await open('proxy')
    expect(last!.find('.xdebug-waiting__card').exists()).toBe(false)
  })
})

describe('XdebugPage: a session that ended', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  })
  afterEach(() => vi.unstubAllGlobals())

  const callout = async (closed_reason: string) => {
    const session = {
      id: '3', state: 'detached', driver: 'here', ide_connected: false, agent_calls: 0, closed_reason,
      closed_at: new Date().toISOString()
    }
    return (await openPage('standalone', undefined, [session])).get('.xdebug-page__callout')
  }

  it('released from here: no warning', async () => {
    const box = await callout('detached')
    expect(box.text()).toContain('Released. The script runs on to the end')
    expect(box.classes()).toContain('xdebug-page__callout--done')
  })

  it('released by the idle guard: a warning', async () => {
    expect((await callout('idle_detached')).classes()).not.toContain('xdebug-page__callout--done')
  })
})
