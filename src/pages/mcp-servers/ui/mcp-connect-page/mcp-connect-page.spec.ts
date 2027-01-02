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
    routes: ['mcp-calls', 'mcp-timeline', 'mcp-server-list', 'mcp-tools', 'mcp-problems', 'mcp-connect'].map((name) => ({ path: `/${name}`, name, component: { template: '<i/>' } }))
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
  expect(page.findAll('.diff-lines__line--now')[0].text()).toContain('"url": "https://bugs.example.com/mcp/shop"')
  expect(page.text()).toContain('Calls have come.')
})

it('a program goes through mcp-tap; promises nothing that is not built', async () => {
  const page = await open({ ...mcpStatusMock, last_call_at: null })
  expect(page.text()).toContain('mcp-tap')
  expect(page.text()).not.toMatch(/attach|soon/i)
  expect(page.text()).toContain('Waiting for the first call.')
})

it('does not promise that the key in the address of a server is not stored', async () => {
  const page = await open(mcpStatusMock)
  const row = page.findAll('li').find((li) => li.text().includes('The address of a server you add by hand'))
  expect(row?.text()).toContain('Stored whole, a key in it included')
  expect(row?.text()).toContain('stored')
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
