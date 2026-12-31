import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mcpStatusMock } from '@/entities/mcp/mocks'
import McpConnectPage from './mcp-connect-page.vue'

const open = async (status: object) => {
  vi.stubGlobal('fetch', vi.fn(() =>
    Promise.resolve(new Response(JSON.stringify(status), { headers: { 'content-type': 'application/json' } }))
  ))
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['mcp-calls', 'mcp-connect'].map((name) => ({ path: `/${name}`, name, component: { template: '<i/>' } }))
  })
  const page = mount(McpConnectPage, { global: { plugins: [router] } })
  await vi.dynamicImportSettled()
  await flushPromises()
  return page
}
beforeEach(() => {
  setActivePinia(createPinia())
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
})
afterEach(() => vi.unstubAllGlobals())

it('the new address is the one this server names', async () => {
  const page = await open({ ...mcpStatusMock, base_url: 'https://bugs.example.com/mcp/' })
  expect(page.get('.settings-diff__line--now').text()).toContain('"url": "https://bugs.example.com/mcp/shop"')
  expect(page.text()).toContain('Calls have come.')
})

it('promises nothing that is not built: no command, no other way', async () => {
  const page = await open({ ...mcpStatusMock, last_call_at: null })
  expect(page.text()).not.toMatch(/stdio|mcp-tap|attach|soon/i)
  expect(page.text()).toContain('Waiting for the first call.')
})

it('says when contents are not kept', async () => {
  const page = await open({ ...mcpStatusMock, content: 'names' })
  expect(page.get('[data-test="mcp-content"]').text()).toBe('not kept')
})

it('switched off: says so, and nothing about contents or a first call', async () => {
  const page = await open({ enabled: false })
  expect(page.text()).toContain('The MCP debugger is switched off')
  expect(page.find('[data-test="mcp-content"]').exists()).toBe(false)
  expect(page.text()).not.toContain('Waiting for the first call.')
})
