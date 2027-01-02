import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import {
  failedCall, goodCall, longCall, mcpCall, mcpDetail, mcpDetailMock, mcpGuessMock, mcpInsideMock, mcpNothingInside, mcpRun, mcpRunsMock, mcpServiceMock, mcpStatusMock, runningCall
} from '@/entities/mcp/mocks'
import type { McpCall, McpCallDetail, McpInside, McpRun, McpStatus } from '@/entities/mcp/types'
import McpCallsPage from './mcp-calls-page.vue'

type Handler = (ctx: unknown) => void
const handlers = new Map<Handler, string>()
vi.mock('@/shared/lib/io/centrifuge', () => ({
  useCentrifuge: () => ({
    centrifuge: {
      on: (name: string, h: Handler) => handlers.set(h, name),
      removeListener: (_: string, h: Handler) => handlers.delete(h)
    }
  })
}))
const publish = (event: string, data: unknown) =>
  handlers.forEach((name, h) => name === 'publication' && h({ data: { event, data } }))

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }))

let status: McpStatus
let runs: McpRun[]
let detailOf: (id: string) => McpCallDetail | null
let inside: McpInside
let isWide = true
const asked: string[] = []
// Answers of the runs that wait for the test.
let gate: Promise<void> | null = null

const serve = async (input: string, init?: RequestInit) => {
  const url = new URL(input, 'http://localhost')
  asked.push(`${init?.method ?? 'GET'} ${url.pathname.replace('/api/mcp/', '')}${url.search}`)
  const path = url.pathname.replace('/api/mcp/', '')
  if (path === 'status') return json(status)
  if (path === 'runs') {
    const now = runs
    await gate
    return json({ data: now, meta: { next: null, has_more: false } })
  }
  if (path === 'calls') return json({ data: url.searchParams.get('service') ? mcpServiceMock : [], meta: {} })
  if (path.endsWith('/inside')) return json(inside)
  const found = detailOf(decodeURIComponent(path.split('/')[1]))
  return found ? json(found) : json({ error: 'not found' }, 404)
}

const open = async (path = '/mcp-servers') => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/mcp-servers', name: 'mcp-calls', component: McpCallsPage },
      { path: '/mcp-servers/problems', name: 'mcp-problems', component: { template: '<i/>' } },
      { path: '/mcp-servers/tools', name: 'mcp-tools', component: { template: '<i/>' } },
      { path: '/mcp-servers/connect', name: 'mcp-connect', component: { template: '<i/>' } },
      { path: '/mcp-servers/timeline', name: 'mcp-timeline', component: { template: '<i/>' } },
      { path: '/mcp-servers/servers', name: 'mcp-server-list', component: { template: '<i/>' } },
      { path: '/sentry/exceptions/:id', name: 'sentry-exception-detail', component: { template: '<i/>' } },
      { path: '/:type/:id', name: 'event-page', component: { template: '<i/>' } }
    ]
  })
  await router.push(path)
  const page = mount(McpCallsPage, { attachTo: document.body, global: { plugins: [router] } })
  await vi.dynamicImportSettled()
  await flushPromises()
  return { page, router }
}

describe('McpCallsPage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    status = mcpStatusMock
    runs = mcpRunsMock
    detailOf = mcpDetailMock
    inside = mcpNothingInside
    isWide = true
    gate = null
    asked.length = 0
    vi.stubGlobal('fetch', vi.fn(serve))
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('min-width: 1024px') && isWide, addEventListener: vi.fn(), removeEventListener: vi.fn()
    }))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    handlers.clear()
    document.body.innerHTML = ''
  })

  it('runs with their calls; «grouped by time» stands only where it was a guess', async () => {
    const { page } = await open()
    const heads = page.findAll('.run-calls__head').map((h) => h.text())
    expect(heads).toHaveLength(4)
    expect(heads.map((h) => h.includes('grouped by time'))).toEqual([true, false, true, true])
    expect(page.text()).toContain('sales_report × 12')
    page.unmount()
  })

  it('wide: the newest call is open; a new one on top does not take its place', async () => {
    const { page } = await open()
    expect(page.get('.call-detail h2').text()).toBe('sales_report')
    const call = mcpCall({ id: 'fresh', name: 'fresh_tool', run_id: 'run-fresh', started_at: '2026-12-30T19:00:00.000Z' })
    publish('mcp.call', { call, run: { ...mcpRun({ id: 'run-fresh', calls: [call] }), calls: undefined } })
    await flushPromises()
    expect(page.findAll('[data-call]')[0].text()).toContain('fresh_tool')
    expect(page.get('.call-detail h2').text()).toBe('sales_report')
    page.unmount()
  })

  it('a phone shows the list first; an open call has a way back, and the focus follows', async () => {
    isWide = false
    const { page, router } = await open()
    expect(page.get('.rules-page__panes').attributes('data-show')).toBe('rules')
    expect(page.find('.call-detail').exists()).toBe(false)
    await router.push('/mcp-servers?call=call-pay')
    await flushPromises()
    expect(page.get('.rules-page__panes').attributes('data-show')).toBe('right')
    expect(document.activeElement).toBe(page.get('.list-panes__right').element)
    await page.get('[data-test="list-back"]').trigger('click')
    await flushPromises()
    expect((document.activeElement as HTMLElement).dataset.call).toBe('call-pay')
    page.unmount()
  })

  it('a phone: back from a call inside a fold, the focus is on its row', async () => {
    isWide = false
    const { page } = await open('/mcp-servers?call=call-report-11')
    await page.get('[data-test="list-back"]').trigger('click')
    await flushPromises()
    expect((document.activeElement as HTMLElement).dataset.call).toBe('call-report-11')
    page.unmount()
  })

  it('a running call ends on screen, in the list and beside it', async () => {
    const { page } = await open()
    expect(page.get('[data-call="call-running"]').text()).toContain('Running, 3 of 6')
    expect(page.get('.call-steps').text()).toContain('3 of 6, week 3')
    expect(page.get('[data-test="mcp-log"]').text()).toContain('Reading orders of 2026-03')
    const done: McpCall = { ...runningCall, state: 'ok', duration_ms: 9007, bytes_out: 40, progress: null, answer_start: '{"orders":75}' }
    detailOf = () => mcpDetail(done)
    publish('mcp.call', { call: done, run: { ...mcpRunsMock[0], duration_ms: 9007 } })
    await flushPromises()
    expect(page.get('[data-call="call-running"]').text()).toContain('OK')
    expect(page.get('.call-detail').text()).toContain('orders')
    page.unmount()
  })

  // Else a call would stay «Running» until the next reading.
  it('an answer read before the call ended does not bring «Running» back', async () => {
    const { page } = await open()
    let release = () => {}
    gate = new Promise((resolve) => (release = resolve))
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    publish('mcp.changed', { project: 'default' })
    vi.advanceTimersByTime(1000)
    vi.useRealTimers()
    await flushPromises()
    publish('mcp.call', { call: { ...runningCall, state: 'ok', duration_ms: 9007 }, run: mcpRunsMock[0] })
    release()
    await flushPromises()
    expect(page.get('[data-call="call-running"]').text()).toContain('OK')
    page.unmount()
  })

  it('filters go to the server and into the address', async () => {
    const { page, router } = await open()
    asked.length = 0
    await page.get('[data-test="mcp-state-failed"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.state).toBe('failed')
    expect(asked).toContain('GET runs?state=failed&limit=20')
    page.unmount()
  })

  it('nothing matches: says so and shows all again', async () => {
    runs = []
    const { page, router } = await open('/mcp-servers?q=zzz')
    expect(page.text()).toContain('Nothing matches')
    runs = mcpRunsMock
    await page.findAll('button').find((b) => b.text() === 'Show all calls')!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({})
    expect(page.findAll('.run-calls')).toHaveLength(4)
    page.unmount()
  })

  it('no call ever: one panel with the way to connect, and the first call takes its place', async () => {
    status = { ...mcpStatusMock, calls: 0, last_call_at: null }
    runs = []
    const { page } = await open()
    expect(page.get('[data-test="mcp-empty"] a').attributes('href')).toBe('/mcp-servers/connect')
    expect(page.find('.run-calls').exists()).toBe(false)
    status = mcpStatusMock
    runs = mcpRunsMock
    publish('mcp.call', { call: runningCall, run: mcpRunsMock[0] })
    await flushPromises()
    expect(page.find('[data-test="mcp-empty"]').exists()).toBe(false)
    expect(page.findAll('.run-calls')).toHaveLength(4)
    page.unmount()
  })

  it('switched off and an older server: each says what to do', async () => {
    status = { enabled: false } as McpStatus
    const off = await open()
    expect(off.page.text()).toContain('The MCP debugger is switched off')
    off.page.unmount()
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('<html></html>', { headers: { 'content-type': 'text/html' } }))))
    const old = await open()
    expect(old.page.text()).toContain('This server has no MCP debugger')
    old.page.unmount()
  })

  it('service messages are read when they are opened', async () => {
    const { page } = await open()
    expect(asked.some((url) => url.includes('service'))).toBe(false)
    await page.get('[data-test="mcp-service"]').trigger('click')
    await flushPromises()
    expect(page.get('[data-call="svc-listen"]').text()).toContain('Listening')
    page.unmount()
  })

  it('a deleted call has no «Try again»', async () => {
    const { page } = await open('/mcp-servers?call=gone')
    expect(page.get('.list-panes__right').text()).toContain('No such call')
    expect(page.get('.list-panes__right').text()).not.toContain('Try again')
    page.unmount()
  })

  it('a failed call names the try that worked; a long answer how much is shown', async () => {
    const { page, router } = await open(`/mcp-servers?call=${failedCall.id}`)
    const detail = () => page.get('.call-detail').text()
    expect(detail()).toContain('The tool itself said no.')
    expect(detail()).toContain('status: PAID')
    expect(page.get('.call-detail__link').attributes('href')).toContain(`call=${goodCall.id}`)
    await router.push(`/mcp-servers?call=${longCall.id}`)
    await flushPromises()
    expect(detail()).toContain('Longer than the limit of Claude Code.')
    expect(detail()).toMatch(/Shown is the start, 64\.0 KB of/)
    expect(page.find('[data-test="mcp-answer-download"]').exists()).toBe(true)
    page.unmount()
  })

  it('contents not kept: sizes only, no empty arguments', async () => {
    const call = { ...goodCall, content: false, args_start: null, answer_start: null }
    detailOf = () => mcpDetail(call)
    const { page } = await open(`/mcp-servers?call=${call.id}`)
    expect(page.get('[data-test="mcp-no-content"]').text()).toContain('564 B went out, 781 B came back.')
    expect(page.get('.call-detail').text()).not.toContain('Arguments')
    page.unmount()
  })

  it('inside the server: exact and guessed are told apart in words', async () => {
    inside = mcpInsideMock
    const exact = await open('/mcp-servers?call=call-pay')
    const card = () => exact.page.get('[data-test="mcp-inside"]')
    expect(card().text()).toContain('Bank answered 404 for order 77')
    expect(card().get('.plain-tag').text()).toBe('exact')
    expect(card().find('[data-test="mcp-guess"]').exists()).toBe(false)
    expect(card().get('[data-test="mcp-to-timeline"]').attributes('href')).toBe('/mcp-servers/timeline?run=run-pay&call=call-pay')
    exact.page.unmount()

    inside = mcpGuessMock
    const { page } = await open('/mcp-servers?call=call-pay')
    expect(page.get('[data-test="mcp-inside"] .plain-tag').text()).toBe('looks related')
    expect(page.get('[data-test="mcp-guess"]').text()).toContain('1 other call')
    page.unmount()
  })

  it('inside the server: what comes after the call shows up by itself', async () => {
    const { page } = await open('/mcp-servers?call=call-pay')
    expect(page.get('[data-test="mcp-inside"]').text()).toContain('Nothing came from this server')
    inside = mcpInsideMock
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    publish('event.received', { type: 'sentry', project: 'default' })
    vi.advanceTimersByTime(1000)
    vi.useRealTimers()
    await flushPromises()
    expect(page.get('[data-test="mcp-inside"]').text()).toContain('Bank answered 404')
    page.unmount()
  })
})
