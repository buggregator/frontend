import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mcpDetailMock, mcpModelTimelineMock, mcpRunsMock, mcpStatusMock, mcpTimelineMock } from '@/entities/mcp/mocks'
import type { McpTimeline } from '@/entities/mcp/types'
import { asked, handlers, json, openPage, publish, serve, setWide } from '../testing'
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

  it('the first run that comes into an empty list opens by itself, a newer one does not take its place', async () => {
    let runs: typeof mcpRunsMock = []
    serve((path) => {
      if (path === 'status') return mcpStatusMock
      if (path === 'runs') return { data: runs, meta: {} }
      const id = path.split('/')[1]
      return path.startsWith('runs/') ? mcpTimelineMock(id) : mcpDetailMock(id)
    })
    const { page } = await openPage(McpTimelinePage, '/mcp-servers/timeline')
    const comes = async (list: typeof mcpRunsMock) => {
      runs = list
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      publish('mcp.changed', { project: 'default' })
      vi.advanceTimersByTime(1000)
      vi.useRealTimers()
      await flushPromises()
    }
    const openRun = () => page.get('[aria-current="true"]').attributes('data-run')
    await comes([mcpRunsMock[1]])
    expect(openRun()).toBe('run-pay')
    await comes([mcpRunsMock[0], mcpRunsMock[1]])
    expect(openRun()).toBe('run-pay')
    // Cleared, while another project still has calls: the next one opens again.
    await comes([])
    await comes([mcpRunsMock[0]])
    expect(openRun()).toBe('run-now')
    page.unmount()
  })

  it('a row whose call cannot be read says so, and is read again', async () => {
    let isBroken = true
    serve((path) => {
      if (path === 'status') return mcpStatusMock
      if (path === 'runs') return { data: mcpRunsMock, meta: {} }
      const id = path.split('/')[1]
      if (path.startsWith('runs/')) return mcpTimelineMock(id)
      return isBroken ? json({ error: 'database is locked' }, 500) : mcpDetailMock(id)
    })
    const { page } = await openPage(McpTimelinePage, PAY)
    await page.get('[data-row="call:call-PAID"]').trigger('click')
    await flushPromises()
    const opened = () => page.get('.run-timeline__open')
    expect(opened().text()).not.toContain('Loading the call')
    expect(opened().text()).toContain('Could not load the call')
    isBroken = false
    await opened().get('[data-test="timeline-call-retry"]').trigger('click')
    await flushPromises()
    expect(opened().text()).toContain('"status"')
    page.unmount()
  })

  it('a row whose call was deleted says that, with nothing to try', async () => {
    serve((path) => {
      if (path === 'status') return mcpStatusMock
      if (path === 'runs') return { data: mcpRunsMock, meta: {} }
      return path.startsWith('runs/') ? mcpTimelineMock(path.split('/')[1]) : null
    })
    const { page } = await openPage(McpTimelinePage, PAY)
    await page.get('[data-row="call:call-PAID"]').trigger('click')
    await flushPromises()
    expect(page.get('.run-timeline__open').text()).toContain('The call is gone')
    expect(page.find('[data-test="timeline-call-retry"]').exists()).toBe(false)
    page.unmount()
  })

  describe('with the model', () => {
    it('its answers stand between the calls and say what they asked for', async () => {
      timelineOf = () => mcpModelTimelineMock()
      const { page } = await openPage(McpTimelinePage, PAY)
      const row = (id: string) => page.get(`[data-row="${id}"]`).text()
      expect(page.findAll('[data-row]').map((el) => el.attributes('data-row'))).toEqual([
        'model:m1', 'call:call-PAID', 'model:m2', 'call:call-pay', 'in:ev-bank', 'in:ev-error', 'model:m3', 'model:m4'
      ])
      expect(row('model:m2')).toContain('answer 2, asked for pay_order')
      expect(row('call:call-pay')).toContain('asked for in answer 2')
      // A request that failed is no answer, and takes no number.
      expect(row('model:m3')).toContain('no answer')
      expect(row('model:m3')).toContain('529')
      expect(row('model:m4')).toContain('answer 3')
      expect(page.find('.run-timeline__asked--guess').exists()).toBe(false)
      expect(page.find('[data-test="mcp-no-model"]').exists()).toBe(false)
      expect(page.get('[data-test="mcp-timeline-chat"]').attributes('href')).toBe('/llm-calls/chat/m1')
      page.unmount()
    })

    it('a guess says so on both rows and in the opened call', async () => {
      timelineOf = () => mcpModelTimelineMock('guess')
      const { page } = await openPage(McpTimelinePage, PAY)
      expect(page.get('[data-row="model:m2"]').text()).toContain('looks like it asked for pay_order')
      expect(page.get('[data-row="call:call-pay"] .run-timeline__asked--guess').text()).toBe('looks asked for in answer 2')
      await page.get('[data-row="call:call-pay"]').trigger('click')
      await flushPromises()
      expect(page.get('[data-test="timeline-asker"]').text()).toContain('Looks asked for in answer 2')
      page.unmount()
    })

    it('from a call to its answer and back, also when the call was alone on the scale', async () => {
      timelineOf = () => mcpModelTimelineMock()
      const { page, router } = await openPage(McpTimelinePage, `${PAY}&call=call-pay`)
      expect(page.find('[data-row="model:m2"]').exists()).toBe(false)
      await page.get('[data-row="call:call-pay"]').trigger('click')
      await flushPromises()
      await page.get('[data-test="timeline-to-answer"]').trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.query).toEqual({ run: 'run-pay' })
      const opened = page.get('.run-timeline__open')
      expect(opened.text()).toContain('21,900 tokens')
      expect(opened.get('[data-test="timeline-to-talk"]').attributes('href')).toBe('/llm-calls/chat/m2?call=m2')
      expect((document.activeElement as HTMLElement).dataset.row).toBe('model:m2')
      await opened.get('[data-test="timeline-to-call"]').trigger('click')
      await flushPromises()
      expect((document.activeElement as HTMLElement).dataset.row).toBe('call:call-pay')
      page.unmount()
    })

    it.each([
      ['not_seen', 'did not pass Buggregator, or were deleted', true],
      ['no_id', 'These calls do not say which answer', false],
      ['off', 'switched off', false],
      [undefined, 'Requests to the model are not on the line', false]
    ] as const)('without the model it says why and what to do: %s', async (why, text, isHelped) => {
      timelineOf = (id) => ({ ...mcpTimelineMock(id)!, model_why_not: why })
      const { page } = await openPage(McpTimelinePage, PAY)
      const note = page.get('[data-test="mcp-no-model"]')
      expect(note.text()).toContain(text)
      expect(note.find('a').exists()).toBe(isHelped)
      expect(page.findAll('[data-row]')).toHaveLength(4)
      page.unmount()
    })

    const comes = async (event: string) => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      publish(event, { project: 'default' })
      vi.advanceTimersByTime(1000)
      vi.useRealTimers()
      await flushPromises()
    }

    it('an answer that is stored later comes onto the line', async () => {
      const { page } = await openPage(McpTimelinePage, PAY)
      timelineOf = () => mcpModelTimelineMock()
      await comes('genai.stored')
      expect(page.findAll('[data-row]')).toHaveLength(8)
      page.unmount()
    })

    it('the calls moved to the run of their question: the page goes with them, the one call stays alone', async () => {
      const { page, router } = await openPage(McpTimelinePage, `${PAY}&call=call-pay`)
      timelineOf = (id) => (id === 'run-pay' ? null : mcpModelTimelineMock())
      serve((path) => {
        if (path === 'status') return mcpStatusMock
        if (path === 'runs') return { data: mcpRunsMock, meta: {} }
        const id = path.split('/')[1]
        if (path.startsWith('runs/')) return timelineOf(id)
        const detail = mcpDetailMock(id)
        return detail && { ...detail, call: { ...detail.call, run_id: 'run-question' } }
      })
      await comes('mcp.changed')
      expect(router.currentRoute.value.query).toEqual({ run: 'run-question', call: 'call-pay' })
      expect(page.findAll('[data-row]')).toHaveLength(3)
      page.unmount()
    })

    it('the newest run, which nobody picked, is cleared: the next one opens', async () => {
      const { page } = await openPage(McpTimelinePage, '/mcp-servers/timeline')
      const left = mcpRunsMock.slice(1)
      serve((path) => {
        if (path === 'status') return mcpStatusMock
        if (path === 'runs') return { data: left, meta: {} }
        const id = path.split('/')[1]
        return path.startsWith('runs/') && id !== 'run-now' ? mcpTimelineMock(id) : null
      })
      await comes('mcp.changed')
      expect(page.get('[aria-current="true"]').attributes('data-run')).toBe('run-pay')
      expect(page.findAll('[data-row]')).toHaveLength(4)
      page.unmount()
    })

    it('runs that were gone before they were read are passed over, each once', async () => {
      const gone = ['run-now', 'run-pay']
      timelineOf = (id) => (gone.includes(id) ? null : mcpTimelineMock(id))
      const { page } = await openPage(McpTimelinePage, '/mcp-servers/timeline')
      await flushPromises()
      expect(page.get('[aria-current="true"]').attributes('data-run')).toBe('run-script')
      expect(asked.filter((one) => gone.some((id) => one.includes(`/${id}/`)))).toHaveLength(2)
      page.unmount()
    })
  })
})
