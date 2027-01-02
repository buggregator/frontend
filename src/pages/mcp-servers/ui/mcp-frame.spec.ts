import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mcpFindingsMock } from '@/entities/mcp/mocks'
import { RouteName } from '@/shared/types'
import McpFrame from './mcp-frame.vue'
import { asked, handlers, json, openPage, publish, serve, setWide } from './testing'

vi.mock('@/shared/lib/io/centrifuge', async () => (await import('./testing')).centrifugeMock)

const Page = defineComponent({ render: () => h(McpFrame, { current: RouteName.McpCalls }) })
let answer: () => unknown
const open = async () => {
  const { page } = await openPage(Page, '/mcp-servers')
  return { page, tab: () => page.get('[data-test="mcp-tab-mcp-problems"]').text() }
}

beforeEach(() => {
  setActivePinia(createPinia())
  setWide(true)
  answer = () => mcpFindingsMock
  serve((path) => (path === 'problems' ? answer() : null))
})
afterEach(() => {
  vi.unstubAllGlobals()
  handlers.clear()
  document.body.innerHTML = ''
})

it('the number of problems that are not hidden stands on the tab, and is read again not with every call', async () => {
  const { page, tab } = await open()
  expect(tab()).toMatch(/Problems\s*9/)
  answer = () => ({ ...mcpFindingsMock, data: mcpFindingsMock.data.slice(0, 2) })
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  publish('mcp.changed', { project: 'default' })
  publish('mcp.changed', { project: 'default' })
  vi.advanceTimersByTime(4900)
  expect(asked).toHaveLength(1)
  vi.advanceTimersByTime(100)
  vi.useRealTimers()
  await flushPromises()
  expect(asked).toHaveLength(2)
  expect(tab()).toMatch(/Problems\s*2/)
  page.unmount()
})

it('not known: the last number stays, and nothing breaks', async () => {
  ;(await open()).page.unmount()
  answer = () => json({ error: 'database is locked' }, 500)
  const { page, tab } = await open()
  expect(tab()).toMatch(/Problems\s*9/)
  page.unmount()
})

it('an answer that lands after the page was left does not change the number', async () => {
  ;(await open()).page.unmount()
  let land = (_: unknown) => {}
  answer = () => new Promise((resolve) => (land = resolve))
  const left = await open()
  left.page.unmount()
  land({ ...mcpFindingsMock, data: [] })
  await flushPromises()
  answer = () => json({ error: 'database is locked' }, 500)
  const { page, tab } = await open()
  expect(tab()).toMatch(/Problems\s*9/)
  page.unmount()
})
