import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useMenu } from './use-menu'

afterEach(() => vi.unstubAllGlobals())

it('calls to MCP servers are no events: «All events» does not count them, «MCP» does', async () => {
  setActivePinia(createPinia())
  const kinds = [{ project: 'default', kind: 'sentry', count: 2 }, { project: 'default', kind: 'mcp', count: 157 }]
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    new Response(JSON.stringify({ data: String(url).includes('/api/kinds') ? kinds : [] }), { headers: { 'content-type': 'application/json' } })
  ))
  let menu!: ReturnType<typeof useMenu>
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<i/>' } }] })
  const Menu = defineComponent({
    setup() {
      menu = useMenu()
      return () => h('i')
    }
  })
  const wrapper = mount(Menu, { global: { plugins: [router] } })
  await flushPromises()
  expect(menu.total('home')).toBe(2)
  expect(menu.total('mcp')).toBe(157)
  wrapper.unmount()
})
