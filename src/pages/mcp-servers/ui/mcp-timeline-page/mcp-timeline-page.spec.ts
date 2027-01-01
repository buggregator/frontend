import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mcpDetailMock, mcpRunsMock, mcpStatusMock, mcpTimelineMock } from '@/entities/mcp/mocks'
import type { McpTimeline } from '@/entities/mcp/types'
import { asked, handlers, openPage, publish, serve, setWide } from '../testing'
import McpTimelinePage from './mcp-timeline-page.vue'

vi.mock('@/shared/lib/io/centrifuge', async () => (await import('../testing')).centrifugeMock)

let timelineOf: (id: string) => McpTimeline | null
const PAY = '/mcp-servers/timeline?run=run-pay'

describe('McpTimelinePage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    timelineOf = mcpTimelineMock
    setWide(true)
    serve((path) => {
      if (path === 'status') return mcpStatusMock
      // As the server: no calls with `calls=0`.
      if (path === 'runs') return { data: mcpRunsMock.map(({ calls: _, calls_more: __, ...run }) => run), meta: {} }
      const id = decodeURIComponent(path.split('/')[1])
      return path.startsWith('runs/') ? timelineOf(id) : mcpDetailMock(id)
    })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    handlers.clear()
    document.body.innerHTML = ''
  })

  it('asks for the runs without their calls and opens the newest', async () => {
    const { page } = await openPage(McpTimelinePage, '/mcp-servers/timeline')
    expect(asked).toContain('GET runs?calls=0&limit=20')
    expect(page.findAll('[data-run]')).toHaveLength(4)
    expect(page.get('[aria-current="true"]').attributes('data-run')).toBe('run-now')
    page.unmount()
  })

  it('what the agent got beside what happened inside; an exact tie says nothing of a guess', async () => {
    const { page } = await openPage(McpTimelinePage, PAY)
    const pair = page.get('[data-test="mcp-pair"]').text()
    expect(pair).toContain('Payment failed')
    expect(pair).toContain('Error: Bank answered 404 for order 77')
    expect(page.find('[data-test="mcp-timeline-guess"]').exists()).toBe(false)
    expect(page.find('.run-timeline__item--guess').exists()).toBe(false)
    page.unmount()
  })

  it('a guess is told in words, on its rows and above them', async () => {
    timelineOf = (id) => mcpTimelineMock(id, 'time')
    const { page } = await openPage(McpTimelinePage, PAY)
    expect(page.get('[data-test="mcp-timeline-guess"]').text()).toContain('guess by time')
    expect(page.get('[data-row="in:ev-error"]').text()).toContain('looks related')
    await page.get('[data-row="call:call-PAID"]').trigger('click')
    await page.get('[data-test="mcp-scale-call"]').trigger('click')
    await flushPromises()
    // Nothing of it is a guess: that call alone.
    expect(page.find('[data-test="mcp-timeline-guess"]').exists()).toBe(false)
    page.unmount()
  })

  it('only the call: in the address, and back', async () => {
    const { page, router } = await openPage(McpTimelinePage, PAY)
    await page.get('[data-test="mcp-scale-call"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ run: 'run-pay', call: 'call-pay' })
    expect(page.findAll('[data-row]')).toHaveLength(3)
    await page.get('[data-test="mcp-scale-run"]').trigger('click')
    await flushPromises()
    expect(page.findAll('[data-row]')).toHaveLength(4)
    page.unmount()
  })

  it('an opened row: a call with its arguments and the way to it, an error with the way to it', async () => {
    const { page } = await openPage(McpTimelinePage, PAY)
    await page.get('[data-row="call:call-PAID"]').trigger('click')
    await flushPromises()
    const opened = () => page.get('.run-timeline__open')
    expect(opened().text()).toContain('"status"')
    expect(opened().get('a').attributes('href')).toBe('/mcp-servers?call=call-PAID')
    await page.get('[data-row="in:ev-error"]').trigger('click')
    expect(opened().text()).toContain('the same trace id')
    expect(opened().get('a').attributes('href')).toBe('/sentry/exceptions/ev-error')
    page.unmount()
  })

  it('what the server sends after the call comes onto the line', async () => {
    timelineOf = (id) => ({ ...mcpTimelineMock(id)!, rows: mcpTimelineMock(id)!.rows.slice(0, 2) })
    const { page } = await openPage(McpTimelinePage, PAY)
    expect(page.findAll('[data-row]')).toHaveLength(2)
    timelineOf = mcpTimelineMock
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    publish('event.received', { type: 'sentry', project: 'default' })
    vi.advanceTimersByTime(1000)
    vi.useRealTimers()
    await flushPromises()
    expect(page.findAll('[data-row]')).toHaveLength(4)
    page.unmount()
  })
})
