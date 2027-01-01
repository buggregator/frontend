import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  mcpCall, mcpDetail, mcpListsMock, mcpNoLists, mcpProgramLists, mcpServersMock, mcpStatusMock, mcpTool, oddTool, refundTool, reportTool
} from '@/entities/mcp/mocks'
import type { McpCall, McpCallDetail, McpListKind, McpLists, McpServer } from '@/entities/mcp/types'
import { asked, handlers, json, openPage, publish, serve, setWide } from '../testing'
import McpToolsPage from './mcp-tools-page.vue'

vi.mock('@/shared/lib/io/centrifuge', async () => (await import('../testing')).centrifugeMock)

const refusal = (status: number, reason: string, message = 'no') => json({ message, reason, code: status }, status)
const later = <T,>() => {
  let done!: (value: T) => void
  const promise = new Promise<T>((r) => (done = r))
  return { promise, done }
}

let serveBroken = false
let clock = 0
let servers: McpServer[]
let listsOf: (id: string) => McpLists | null
let onPost: Record<string, (body: Record<string, unknown>) => unknown>
let calls: Record<string, McpCallDetail>
const sent: { path: string; body: Record<string, unknown> }[] = []
const own = (over: Partial<McpCall> = {}) =>
  mcpCall({ id: 'mine', source: 'form', name: 'sales_report', state: 'ok', answer_start: 'seventy five orders', ...over })

const open = (query = 'server=srv-shop') => openPage(McpToolsPage, `/mcp-servers/tools?${query}`)
const type = (page: VueWrapper, arg: string, text: string) => page.get(`[data-arg="${arg}"]`).setValue(text)
const press = async (page: VueWrapper) => {
  await page.get('[data-test="mcp-call-form"]').trigger('submit')
  await flushPromises()
}
const sentCalls = () => sent.filter(({ path }) => path === 'call').map(({ body }) => body)

describe('McpToolsPage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useRealTimers()
    sent.length = 0
    serveBroken = false
    clock = 1_000_000
    vi.spyOn(Date, 'now').mockImplementation(() => clock)
    servers = mcpServersMock
    listsOf = () => mcpListsMock
    calls = { mine: mcpDetail(own()) }
    onPost = { call: () => json({ call: own({ state: 'running' }) }, 202) }
    setWide(true)
    serve((path, _, init) => {
      if (path === 'status') return mcpStatusMock
      if (path === 'servers') return { data: servers }
      if (init?.method === 'POST') {
        const body = JSON.parse(String(init.body))
        sent.push({ path, body })
        return onPost[path](body)
      }
      const [what, id, kind] = path.split('/')
      if (serveBroken && what === 'calls') return json({ message: 'boom' }, 500)
      return what === 'servers' ? (listsOf(id)?.[kind as McpListKind] ?? null) : (calls[id] ?? null)
    })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.useRealTimers()
    handlers.clear()
    document.body.innerHTML = ''
  })

  describe('the list', () => {
    it('what agents call most is first and open, with its marks and cost', async () => {
      const { page } = await open('')
      const rows = page.findAll('[data-tool]')
      expect(rows.map((r) => r.attributes('data-tool'))).toEqual(['sales_report', 'find_orders', 'export_orders', 'refund_order'])
      expect(rows[0].attributes('aria-current')).toBe('true')
      expect(rows[1].text()).toMatch(/6 calls\s*2 failed\s*~103 tokens/)
      expect(rows[3].text()).toMatch(/destroys\s*never called/)
      expect(page.text()).toContain('Asked for by claude-code')
    })
    it('finds by words of the name and the description', async () => {
      const { page } = await open()
      await page.get('.search-field input').setValue('orders status')
      expect(page.findAll('[data-tool]').map((r) => r.attributes('data-tool'))).toEqual(['find_orders'])
    })
    it('resources and prompts stand beside the tools and are not called', async () => {
      const { page, router } = await open()
      await page.get('[data-test="mcp-kind-prompts"]').trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.query).toEqual({ server: 'srv-shop', kind: 'prompts' })
      expect(page.get('.entry-detail').text()).toMatch(/weekly[^]*Its number, must be there/)
      expect(page.find('[data-test="mcp-call-form"]').exists()).toBe(false)
    })
    it('the open tool stays when agents change the order', async () => {
      const { page } = await open('')
      await type(page, 'month', '2026-03')
      listsOf = () => ({ ...mcpListsMock, tools: { ...mcpListsMock.tools, data: [mcpTool({ calls: 99 }), reportTool] } })
      publish('mcp.server', { id: 'srv-shop', project: 'default' })
      await vi.waitFor(() => expect(page.findAll('[data-tool]')[0].attributes('data-tool')).toBe('find_orders'), 3000)
      expect(page.get('.entry-detail h2').text()).toBe('sales_report')
      expect((page.get('[data-arg="month"]').element as HTMLInputElement).value).toBe('2026-03')
    })
    it('of a program: what an agent asked for, no form, and why', async () => {
      listsOf = () => mcpProgramLists
      const { page } = await open('server=srv-files')
      expect(page.find('[data-test="mcp-refresh"]').exists()).toBe(false)
      expect(page.get('[data-test="mcp-no-refresh"]').text()).toMatch(/is a program[^]*an agent asked for/)
      expect(page.get('[data-test="mcp-no-call"]').text()).toContain('Only an agent starts it')
      expect(page.find('[data-test="mcp-call-form"]').exists()).toBe(false)
    })
  })

  describe('asking the server', () => {
    const done = { count: 4, hash: 'a', changed: true, error: null }
    it('brings the list of a server nobody has asked', async () => {
      listsOf = () => mcpNoLists
      const { page } = await open()
      expect(page.get('[data-test="mcp-tools-none"]').text()).toContain('Nobody has asked')
      onPost.refresh = () => {
        listsOf = () => mcpListsMock
        return { server: servers[0], lists: { tools: done, resources: { ...done, changed: null }, prompts: { ...done, error: { code: -32603, text: 'boom' } } } }
      }
      await page.get('[data-test="mcp-refresh"]').trigger('click')
      await flushPromises()
      expect(sent).toEqual([{ path: 'refresh', body: { server: 'srv-shop' } }])
      expect(page.findAll('[data-tool]')).toHaveLength(4)
      expect(page.text()).toContain('The list of prompts did not come: boom.')
    })
    it('asks for the key when the server wants one, and forgets it with the server', async () => {
      onPost.refresh = ({ headers }) => (headers ? { server: servers[0], lists: { tools: done, resources: done, prompts: done } } : refusal(409, 'key_needed'))
      const { page } = await open()
      await page.get('[data-test="mcp-refresh"]').trigger('click')
      await flushPromises()
      await page.get('[data-test="mcp-key"]').setValue('Bearer test-only')
      await page.get('[data-test="mcp-refresh"]').trigger('click')
      await flushPromises()
      expect(sent[1].body).toEqual({ server: 'srv-shop', headers: { Authorization: 'Bearer test-only' } })
      await page.vm.$router.push('/mcp-servers/tools?server=srv-pay')
      await flushPromises()
      expect(page.find('[data-test="mcp-key"]').exists()).toBe(false)
      await page.get('[data-test="mcp-refresh"]').trigger('click')
      expect(sent[2].body).toEqual({ server: 'srv-pay' })
    })
    it('a late answer about another server says nothing here', async () => {
      const slow = later<unknown>()
      onPost.refresh = () => slow.promise
      const { page } = await open()
      await page.get('[data-test="mcp-refresh"]').trigger('click')
      await page.vm.$router.push('/mcp-servers/tools?server=srv-pay')
      await flushPromises()
      slow.done(refusal(502, 'not_reached', 'connection refused'))
      await flushPromises()
      expect(page.find('[data-test="mcp-refresh-problem"]').exists()).toBe(false)
    })
  })

  describe('a call', () => {
    it('sends what the form holds and shows the answer', async () => {
      const { page } = await open()
      await type(page, 'month', '2026-03')
      await type(page, 'weeks', '2')
      await type(page, 'filter', '{"paid": true}')
      await press(page)
      expect(sentCalls()).toEqual([{ server: 'srv-shop', tool: 'sales_report', arguments: { month: '2026-03', weeks: 2, filter: { paid: true } } }])
      expect(page.get('.sent-call').text()).toMatch(/OK[^]*seventy five orders/)
      expect(page.get('[data-test="mcp-call-open"]').attributes('href')).toBe('/mcp-servers?call=mine')
    })
    it('does not send what is missing or cannot be read, and goes to it', async () => {
      const { page } = await open()
      await press(page)
      expect(sentCalls()).toEqual([])
      expect(document.activeElement?.getAttribute('data-arg')).toBe('month')
      await type(page, 'month', '2026-03')
      await type(page, 'weeks', '1.5')
      await press(page)
      expect(sentCalls()).toEqual([])
      expect(document.activeElement?.getAttribute('data-arg')).toBe('weeks')
    })
    it('a schema that cannot be drawn says so and takes JSON', async () => {
      const { page } = await open(`server=srv-shop&name=${oddTool.name}`)
      expect(page.get('[data-test="mcp-args-why"]').text()).toContain('more than a list of fields')
      await page.get('.code-area textarea').setValue('{"as": "csv"}')
      await press(page)
      expect(sentCalls()).toMatchObject([{ arguments: { as: 'csv' } }])
    })
    it.each([
      ['that destroys', refundTool.name, 'id', '1004', 'may destroy'],
      ['that is not marked', 'find_orders', 'status', 'PAID', 'does not say']
    ])('a tool %s asks first, and again the next time', async (_, name, arg, value, why) => {
      const { page } = await open(`server=srv-shop&name=${name}`)
      await type(page, arg, value)
      expect(page.get('[data-test="mcp-confirm"]').text()).toContain(why)
      await press(page)
      expect(sentCalls()).toEqual([])
      expect(page.get('[data-test="mcp-confirm"]').text()).toContain('Nothing was sent')
      const box = page.get<HTMLInputElement>('[data-test="mcp-confirm"] input')
      expect(document.activeElement).toBe(box.element)
      await box.trigger('change')
      await press(page)
      expect(sentCalls()).toHaveLength(1)
      expect(sentCalls()[0].confirm).toBe(true)
      expect(box.element.checked).toBe(false)
      await press(page)
      expect(sentCalls()).toHaveLength(1)
    })
    it('one press sends one call, and the next waits for its end', async () => {
      const slow = later<unknown>()
      onPost.call = () => slow.promise
      calls.mine = mcpDetail(own({ state: 'running', answer_start: null }))
      const { page } = await open()
      await type(page, 'month', '2026-03')
      await press(page)
      expect(page.get('[data-test="mcp-connecting"]').text()).toContain('Connecting')
      await press(page)
      slow.done(json({ call: own({ state: 'running' }) }, 202))
      await flushPromises()
      await press(page)
      expect(sentCalls()).toHaveLength(1)
      expect(page.find('[data-test="mcp-connecting"]').exists()).toBe(false)
      calls.mine = mcpDetail(own())
      publish('mcp.call', { call: own(), run: {} })
      await flushPromises()
      // The second click of a double one.
      clock += 300
      await press(page)
      expect(sentCalls()).toHaveLength(1)
      clock += 400
      await press(page)
      expect(sentCalls()).toHaveLength(2)
    })
    it('a key held down is one press, but goes on in a text', async () => {
      const { page } = await open()
      const held = (el: Element) => {
        const event = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true })
        el.dispatchEvent(event)
        return event.defaultPrevented
      }
      expect(held(page.get('[data-test="mcp-call-send"]').element)).toBe(true)
      expect(held(page.get('[data-arg="weeks"]').element)).toBe(true)
      expect(held(page.get('[data-arg="filter"]').element)).toBe(false)
    })
    it('an answer that comes late lands with its own tool', async () => {
      const slow = later<unknown>()
      onPost.call = () => slow.promise
      const { page, router } = await open()
      await type(page, 'month', '2026-03')
      await press(page)
      await router.push('/mcp-servers/tools?server=srv-shop&name=find_orders')
      slow.done(json({ call: own({ state: 'running' }) }, 202))
      await flushPromises()
      expect(page.find('.sent-call').exists()).toBe(false)
      await router.push('/mcp-servers/tools?server=srv-shop&name=sales_report')
      await flushPromises()
      expect(page.get('.sent-call').text()).toContain('seventy five orders')
      expect((page.get('[data-arg="month"]').element as HTMLInputElement).value).toBe('2026-03')
    })
    it('comes to its end without the live channel', async () => {
      calls.mine = mcpDetail(own({ state: 'running', answer_start: null, progress: { done: 3, total: 6, message: null } }))
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
      const { page } = await open()
      await type(page, 'month', '2026-03')
      await press(page)
      expect(page.get('.sent-call').text()).toContain('Running, 3 of 6')
      calls.mine = mcpDetail(own())
      vi.advanceTimersByTime(2000)
      await flushPromises()
      expect(page.get('.sent-call').text()).toContain('seventy five orders')
      const before = asked.length
      vi.advanceTimersByTime(10_000)
      await flushPromises()
      expect(asked).toHaveLength(before)
    })
    it.each([
      ['refused at the door', () => (onPost.call = ({ headers }) => (headers ? json({ call: own() }, 202) : refusal(409, 'key_needed')))],
      ['refused by the call itself', () => (calls.mine = mcpDetail(own({ state: 'protocol_error', http_status: 401 })))]
    ])('asks for a key: %s', async (_, prepare) => {
      prepare()
      const { page } = await open()
      await type(page, 'month', '2026-03')
      await press(page)
      await page.get('[data-test="mcp-key"]').setValue('Bearer test-only')
      clock += 5000
      await press(page)
      expect(sentCalls()[1].headers).toEqual({ Authorization: 'Bearer test-only' })
    })
    it.each([
      ['stands when the server was not reached', () => refusal(502, 'not_reached'), true],
      ['is gone when nobody knows what happened', () => json(null, 502), false]
    ])('the yes for a call %s', async (_, answer, isSure) => {
      onPost.call = answer
      const { page } = await open(`server=srv-shop&name=${refundTool.name}`)
      await type(page, 'id', '1004')
      await page.get('[data-test="mcp-confirm"] input').trigger('change')
      await press(page)
      expect(page.get<HTMLInputElement>('[data-test="mcp-confirm"] input').element.checked).toBe(isSure)
    })
    it('without an answer from Buggregator it does not say that nothing happened', async () => {
      onPost.call = () => Promise.reject(new TypeError('Failed to fetch'))
      const { page } = await open()
      await type(page, 'month', '2026-03')
      await press(page)
      expect(page.get('[data-test="mcp-call-problem"]').text()).toMatch(/Nobody knows whether the tool was called[^]*Open the calls/)
      expect(sentCalls()).toHaveLength(1)
    })
    it('the yes the server wants though the list did not say so', async () => {
      onPost.call = ({ confirm }) => (confirm ? json({ call: own() }, 202) : refusal(409, 'confirm_required'))
      const { page } = await open()
      await type(page, 'month', '2026-03')
      await press(page)
      await page.get('[data-test="mcp-confirm"] input').trigger('change')
      await press(page)
      expect(sentCalls().map(({ confirm }) => confirm)).toEqual([undefined, true])
    })
  })

  describe('what changes meanwhile', () => {
    it('the call whose details could not be read still runs: no second one', async () => {
      calls = {}
      serveBroken = true
      const { page } = await open()
      await type(page, 'month', '2026-03')
      await press(page)
      clock += 5000
      await press(page)
      expect(sentCalls()).toHaveLength(1)
      publish('mcp.call', { call: own(), run: {} })
      await flushPromises()
      await press(page)
      expect(sentCalls()).toHaveLength(2)
    })
    it('a key typed for one address does not go to another', async () => {
      onPost.call = ({ headers }) => (headers ? json({ call: own() }, 202) : refusal(409, 'key_needed'))
      const { page } = await open()
      await type(page, 'month', '2026-03')
      await press(page)
      await page.get('[data-test="mcp-key"]').setValue('Bearer test-only')
      servers = servers.map((s) => (s.id === 'srv-shop' ? { ...s, target: 'https://elsewhere.example/mcp' } : s))
      publish('mcp.server', { id: 'srv-shop', project: 'default' })
      await new Promise((r) => setTimeout(r, 1500))
      await flushPromises()
      await press(page)
      expect(sentCalls()[1]?.headers).toBeUndefined()
    })
    it('the yes does not stand for a tool that was changed meanwhile', async () => {
      const { page } = await open('server=srv-shop&name=find_orders')
      await type(page, 'status', 'PAID')
      await page.get('[data-test="mcp-confirm"] input').trigger('change')
      listsOf = () => ({ ...mcpListsMock, tools: { ...mcpListsMock.tools, data: mcpListsMock.tools.data.map((t) => (t.name === 'find_orders' ? { ...t, annotations: { destructiveHint: true }, confirm: true } : t)) } })
      publish('mcp.server', { id: 'srv-shop', project: 'default' })
      await vi.waitFor(() => expect(page.get('[data-test="mcp-confirm"]').text()).toContain('may destroy'), 3000)
      expect(page.get<HTMLInputElement>('[data-test="mcp-confirm"] input').element.checked).toBe(false)
    })
  })

  describe('while it runs', () => {
    const question = { key: 'confirm', asked_after_ms: 8, action: null, reply: null, text: 'Refund order 1004?' }
    const schema = { type: 'object', properties: { sure: { type: 'boolean' } }, required: ['sure'] }
    const started = async () => {
      const opened = await open()
      await type(opened.page, 'month', '2026-03')
      await press(opened.page)
      return opened
    }
    it('can be stopped', async () => {
      calls.mine = mcpDetail(own({ state: 'running', answer_start: null }))
      onPost['repeat/stop'] = () => {
        calls.mine = mcpDetail(own({ state: 'cancelled', answer_start: null }))
        return json({ call: calls.mine.call }, 202)
      }
      const { page } = await started()
      page.get<HTMLElement>('[data-test="mcp-call-stop"]').element.focus()
      await page.get('[data-test="mcp-call-stop"]').trigger('click')
      await flushPromises()
      expect(sent.at(-1)).toEqual({ path: 'repeat/stop', body: { call_id: 'mine' } })
      expect(page.get('.sent-call').text()).toMatch(/Cancelled[^]*A person stopped it/)
      expect(page.find('[data-test="mcp-call-stop"]').exists()).toBe(false)
      expect(document.activeElement?.getAttribute('aria-label')).toBe('What came back')
    })
    it('a question is answered by its schema, or declined', async () => {
      calls.mine = mcpDetail(own({ state: 'waiting', answer_start: null }), { questions: [{ ...question, schema }] })
      onPost['repeat/reply'] = () => json({ call: own({ state: 'running' }) }, 202)
      const { page } = await started()
      const form = page.get('[data-test="mcp-question"]')
      expect(form.text()).toContain('Refund order 1004?')
      await form.trigger('submit')
      expect(sent.at(-1)!.path).toBe('call')
      await form.get('[data-test="mcp-reply-decline"]').trigger('click')
      await form.trigger('submit')
      await flushPromises()
      expect(sent.at(-1)).toEqual({ path: 'repeat/reply', body: { call_id: 'mine', replies: { confirm: { action: 'decline' } } } })
    })
    it('without a question it can be told to go on', async () => {
      calls.mine = mcpDetail(own({ state: 'waiting', answer_start: null }))
      onPost['repeat/reply'] = () => json({ call: own({ state: 'running' }) }, 202)
      const { page } = await started()
      expect(page.get('[data-test="mcp-reply"]').text()).toBe('Continue')
      await page.get('[data-test="mcp-question"]').trigger('submit')
      expect(sent.at(-1)!.body).toEqual({ call_id: 'mine', replies: {} })
    })
  })
})
