import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failedCall, mcpCall, mcpDetail, mcpListsMock, mcpRepeat, mcpRunsMock, mcpServerMock, mcpServersMock, mcpStatusMock, runningCall } from '@/entities/mcp/mocks'
import type { McpCall, McpCallDetail, McpListKind, McpLists, McpRepeat } from '@/entities/mcp/types'
import { handlers, json, openPage, publish, serve, setWide } from '../testing'
import McpCallsPage from './mcp-calls-page.vue'

vi.mock('@/shared/lib/io/centrifuge', async () => (await import('../testing')).centrifugeMock)

const can = (over: Partial<McpRepeat> = {}) => mcpRepeat(failedCall, { destructive: false, ...over })
const shop = mcpServersMock.find(({ name }) => name === 'shop')!
const caught = (over: Partial<McpCall> = {}, detail: Partial<McpCallDetail> = {}) => {
  const call = mcpCall({ ...failedCall, id: 'old', server: { id: shop.id, name: 'shop', transport: 'http' }, ...over })
  return mcpDetail(call, { repeat: can(), ...detail })
}
const mine = (over: Partial<McpCall> = {}) => mcpCall({ id: 'mine', source: 'repeat', answer_start: 'three orders', ...over })

let calls: Record<string, McpCallDetail>
let lists: McpLists
let target: string
let onRepeat: (body: Record<string, unknown>) => unknown
const sent: Record<string, unknown>[] = []

const open = (query = 'call=old&repeat=1') => openPage(McpCallsPage, `/mcp-servers?${query}`)
const type = (page: VueWrapper, arg: string, text: string) => page.get(`[data-arg="${arg}"]`).setValue(text)
const valueOf = (page: VueWrapper, arg: string) => (page.get(`[data-arg="${arg}"]`).element as HTMLInputElement).value
const press = async (page: VueWrapper) => {
  await page.get('[data-test="mcp-call-form"]').trigger('submit')
  await flushPromises()
}

describe('a kept call made once more', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    sent.length = 0
    calls = { old: caught(), mine: mcpDetail(mine()) }
    lists = mcpListsMock
    target = shop.target
    onRepeat = () => json({ call: mine({ state: 'running' }) }, 202)
    setWide(true)
    serve((path, _, init) => {
      if (path === 'status') return mcpStatusMock
      if (path === 'runs') return { data: mcpRunsMock, meta: {} }
      if (path === 'repeat') {
        const body = JSON.parse(String(init?.body))
        sent.push(body)
        return onRepeat(body)
      }
      const [what, id, part] = path.split('/')
      if (what === 'servers') return part ? lists[part as McpListKind] : { ...mcpServerMock(id), target }
      if (part === 'inside') return { tie: null, trace_id: null, items: [], other_calls_at_once: 0, truncated: false }
      return what === 'calls' && id ? (calls[id] ?? null) : { data: [], meta: {} }
    })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    handlers.clear()
    document.body.innerHTML = ''
  })

  it('from its page to the form with its arguments and back, the focus goes along', async () => {
    const { page, router } = await open('call=old&state=failed')
    const link = page.get<HTMLElement>('[data-test="mcp-repeat"]')
    link.element.focus()
    await link.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ call: 'old', repeat: '1', state: 'failed' })
    expect([valueOf(page, 'status'), valueOf(page, 'limit')]).toEqual(['paid', '2'])
    expect(document.activeElement?.closest('.repeat-call') && document.activeElement?.tagName).toBe('H2')
    page.get<HTMLElement>('[data-test="mcp-repeat-back"]').element.focus()
    await page.get('[data-test="mcp-repeat-back"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ call: 'old', state: 'failed' })
    expect(document.activeElement?.closest('.call-detail') && document.activeElement?.tagName).toBe('H2')
  })
  it('a changed argument goes out, and the new answer stands over the old one', async () => {
    const { page } = await open()
    await type(page, 'status', 'PAID')
    await press(page)
    expect(sent).toEqual([{ call_id: 'old', arguments: { status: 'PAID', limit: 2 } }])
    const pane = page.get('[aria-label="What came back"]').text()
    expect(pane).toMatch(/New answer[^]*three orders[^]*The caught call[^]*status: paid, limit: 2[^]*Old answer/)
  })
  it('unchanged arguments are left to the server, which has them to the letter', async () => {
    const { page } = await open()
    await type(page, 'status', 'PAID')
    await type(page, 'status', 'paid')
    await press(page)
    expect(sent).toEqual([{ call_id: 'old' }])
  })
  it('a number the browser cannot hold goes only as it was', async () => {
    calls.old = caught({}, { request: { arguments: { status: 'paid', limit: 2 ** 53 }, size: 40, truncated: false, hidden: [] } })
    const { page } = await open()
    await type(page, 'status', 'PAID')
    await press(page)
    expect(sent).toEqual([])
    expect(page.get('[data-test="mcp-call-problem"]').text()).toContain('too long for the browser')
    await type(page, 'status', 'paid')
    await press(page)
    expect(sent).toEqual([{ call_id: 'old' }])
  })
  it('a hidden value is written by the person first', async () => {
    calls.old = caught({}, { repeat: can({ arguments: 'hidden' }), request: { arguments: { status: '***' }, size: 40, truncated: false, hidden: ['status'] } })
    const { page } = await open()
    expect(page.get('[data-test="mcp-repeat-left"]').text()).toContain('hidden before saving')
    await press(page)
    expect(sent).toEqual([])
    expect(document.activeElement?.getAttribute('data-arg')).toBe('status')
    await type(page, 'status', 'PAID')
    await press(page)
    expect(sent).toEqual([{ call_id: 'old', arguments: { status: 'PAID' } }])
  })
  it.each([
    ['cut', { limit: 2 }, 'too long to be kept'],
    ['none', null, 'are not kept']
  ] as const)('arguments that are %s are written anew, and always sent', async (kept, args, why) => {
    calls.old = caught({}, { repeat: can({ arguments: kept }), request: { arguments: args, size: 40, truncated: true, hidden: [] } })
    const { page } = await open()
    expect(page.get('[data-test="mcp-repeat-left"]').text()).toContain(why)
    expect(valueOf(page, 'status')).toBe('')
    await type(page, 'status', 'PAID')
    await press(page)
    expect(sent).toEqual([{ call_id: 'old', arguments: { status: 'PAID' } }])
  })
  it('no arguments at all is an answer too, when those of the call are not known', async () => {
    lists = { ...mcpListsMock, tools: { ...mcpListsMock.tools, data: [] } }
    calls.old = caught({}, { repeat: can({ arguments: 'none' }), request: { arguments: null, size: 40, truncated: false, hidden: [] } })
    const { page } = await open()
    await press(page)
    expect(sent).toEqual([{ call_id: 'old', arguments: {} }])
  })
  it.each([[true, 'may destroy'], [null, 'does not say']])('marked %s: the person says yes first', async (destructive, why) => {
    calls.old = caught({}, { repeat: can({ destructive }) })
    const { page } = await open()
    await press(page)
    expect(sent).toEqual([])
    expect(page.get('[data-test="mcp-confirm"]').text()).toContain(why)
    await page.get('[data-test="mcp-confirm"] input').trigger('change')
    await press(page)
    expect(sent).toEqual([{ call_id: 'old', confirm: true }])
  })
  it('of a program: the command for the terminal and no form', async () => {
    calls.old = caught({}, { repeat: can({ can: false, why_not: 'program', key: 'none' }) })
    const { page } = await open()
    expect(page.find('[data-test="mcp-call-form"]').exists()).toBe(false)
    expect(page.get('[data-test="mcp-no-call"]').text()).toMatch(/is a program[^]*buggregator mcp repeat old/)
  })
  it.each([
    ['still runs', () => caught({ ...runningCall, id: 'old' })],
    ['is a message of the protocol', () => caught({ service: true }, { repeat: can({ can: false, why_not: 'service' }) })],
    ['comes from an older server', () => caught({}, { repeat: undefined })]
  ])('no link when the call %s', async (_, detail) => {
    calls.old = detail()
    const { page } = await open('call=old')
    expect(page.find('.call-detail').exists()).toBe(true)
    expect(page.find('[data-test="mcp-repeat"]').exists()).toBe(false)
  })
  it('a tool no longer on the list: its arguments as JSON', async () => {
    lists = { ...mcpListsMock, tools: { ...mcpListsMock.tools, data: [] } }
    const { page } = await open()
    await page.get('.code-area textarea').setValue('{"status": "PAID"}')
    await press(page)
    expect(sent).toEqual([{ call_id: 'old', arguments: { status: 'PAID' } }])
  })
  it.each([
    ['resources/read', 'shop://rules', { uri: 'shop://rules' }, 'uri', 'shop://other'],
    ['prompts/get', 'weekly', { week: '1' }, 'week', '2']
  ])('%s has a form too', async (method, name, args, field, to) => {
    calls.old = caught({ method, name }, { request: { arguments: args, size: 9, truncated: false, hidden: [] } })
    const { page } = await open()
    expect(valueOf(page, field)).toBe(Object.values(args)[0])
    await type(page, field, to)
    await press(page)
    expect(sent).toEqual([{ call_id: 'old', arguments: { [field]: to } }])
  })
  it('another call and back: what was written stays, a late answer lands with its own call', async () => {
    let done!: (v: unknown) => void
    onRepeat = () => new Promise((r) => (done = r))
    calls.other = caught({ id: 'other' })
    const { page, router } = await open()
    await type(page, 'status', 'PAID')
    await press(page)
    await router.push('/mcp-servers?call=other&repeat=1')
    await flushPromises()
    done(json({ call: mine({ state: 'running' }) }, 202))
    await flushPromises()
    expect(valueOf(page, 'status')).toBe('paid')
    expect(page.find('.sent-call').exists()).toBe(false)
    await router.push('/mcp-servers?call=old&repeat=1')
    await flushPromises()
    expect(valueOf(page, 'status')).toBe('PAID')
    expect(page.get('.sent-call').text()).toContain('three orders')
  })
  it('the live end of the new call comes into the pane', async () => {
    calls.mine = mcpDetail(mine({ state: 'running', answer_start: null }))
    const { page } = await open()
    await press(page)
    expect(page.get('.sent-call').text()).toContain('Running')
    calls.mine = mcpDetail(mine())
    publish('mcp.call', { call: mine(), run: mcpRunsMock[0] })
    await flushPromises()
    expect(page.get('.sent-call').text()).toContain('three orders')
  })
  it('a typed key goes along, and not to another address', async () => {
    onRepeat = ({ headers }) => (headers ? json({ call: mine() }, 202) : json({ message: 'no', reason: 'key_needed', code: 409 }, 409))
    const { page } = await open()
    await press(page)
    await page.get('[data-test="mcp-key"]').setValue('Bearer test-only')
    target = 'https://elsewhere.example/mcp'
    publish('mcp.server', { id: shop.id, project: 'default' })
    await vi.waitFor(() => expect(page.find('[data-test="mcp-key"]').exists()).toBe(false), 3000)
    await press(page)
    expect(sent[1].headers).toBeUndefined()
    await page.get('[data-test="mcp-key"]').setValue('Bearer test-only')
    await press(page)
    expect(sent[2].headers).toEqual({ Authorization: 'Bearer test-only' })
  })
  it('what is left of cut arguments is not offered as the arguments', async () => {
    // As the server answers: fit() leaves valid JSON, an object with a shorter text and without the last names.
    calls.old = caught({}, { repeat: can({ arguments: 'cut' }), request: { arguments: { status: 'pa' }, size: 1100112, truncated: true, hidden: [] } })
    const { page } = await open()
    expect(valueOf(page, 'status')).toBe('')
    await press(page)
    expect(sent).toEqual([])
  })
  it('a hidden value beside a long number: no promise that it can be sent as it was', async () => {
    calls.old = caught({}, {
      repeat: can({ arguments: 'hidden' }),
      request: { arguments: { status: '***', limit: 2 ** 53 }, size: 40, truncated: false, hidden: ['status'] }
    })
    const { page } = await open()
    await type(page, 'status', 'PAID')
    await press(page)
    expect(sent).toEqual([])
    expect(page.get('[data-test="mcp-call-problem"]').text()).not.toContain('can be sent only as it was')
    expect(page.get('[data-test="mcp-call-problem"]').text()).toContain("buggregator mcp repeat old -to http://127.0.0.1:8000 -args '{…}'")
  })
  it('the command for a program names this Buggregator and the project of the call', async () => {
    calls.old = caught({ project: 'shopx' }, { repeat: can({ can: false, why_not: 'program', key: 'none' }) })
    const { page } = await open()
    const text = page.get('[data-test="mcp-no-call"]').text()
    expect(text).toContain('-to http://127.0.0.1:8000')
    expect(text).toContain('-project shopx')
  })
  it('a click on a call of the list opens its page, not its form', async () => {
    const { page, router } = await open()
    await page.get('[data-call]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.repeat).toBeUndefined()
  })
})
