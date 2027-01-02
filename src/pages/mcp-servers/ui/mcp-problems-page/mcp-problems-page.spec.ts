import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mcpFinding, mcpFindingsMock, mcpStatusMock } from '@/entities/mcp/mocks'
import type { McpFinding, McpFindings, McpStatus } from '@/entities/mcp/types'
import { asked, handlers, json, openPage, publish, serve, setWide } from '../testing'
import McpProblemsPage from './mcp-problems-page.vue'

vi.mock('@/shared/lib/io/centrifuge', async () => (await import('../testing')).centrifugeMock)

const PATH = '/mcp-servers/problems'
let found: McpFindings
let status: McpStatus
let onProblems: () => unknown
let onMute: (body: { key: string; muted: boolean }) => unknown

const of = (...data: McpFinding[]): McpFindings => ({ ...mcpFindingsMock, data })
const notice = async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  publish('mcp.changed', { project: 'default' })
  vi.advanceTimersByTime(1000)
  vi.useRealTimers()
  await flushPromises()
}
const open = async () => {
  const { page } = await openPage(McpProblemsPage, PATH)
  return {
    page,
    cards: () => page.findAll('[data-finding]').map((card) => card.attributes('data-finding')),
    mute: (key: string) => page.get(`[data-finding="${key}"] [data-test="finding-mute"]`),
    tab: () => page.get('[data-test="mcp-tab-mcp-problems"]').text()
  }
}

describe('McpProblemsPage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    setWide(true)
    found = mcpFindingsMock
    status = mcpStatusMock
    onProblems = () => found
    onMute = ({ key, muted }) => {
      found = of(...found.data.map((one) => (one.key === key ? { ...one, muted } : one)))
      return { key, muted }
    }
    serve((path, _, init) => {
      if (path === 'status') return status
      if (path === 'problems') return onProblems()
      return path === 'problems/mute' ? onMute(JSON.parse(String(init?.body))) : null
    })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    handlers.clear()
    document.body.innerHTML = ''
  })

  it('what is sure and what is a guess stand apart, in words; the tab says how many', async () => {
    const { page, tab } = await open()
    const sure = page.get('[data-test="problems-sure-list"]')
    const guesses = page.get('[data-test="problems-guess-list"]')
    expect(sure.text()).toContain('For sure')
    expect(sure.findAll('[data-finding]')).toHaveLength(6)
    expect(guesses.text()).toContain('Looks like it')
    expect(guesses.text()).toContain('Check them before you change the code')
    expect(guesses.findAll('[data-finding]')).toHaveLength(3)
    expect(tab()).toMatch(/Problems\s*9/)
    page.unmount()
  })

  it('each one leads to its proof, and an argument shows its fix', async () => {
    const { page } = await open()
    const hrefs = page.findAll('[data-test="finding-open"]').map((link) => link.attributes('href'))
    expect(hrefs).toHaveLength(9)
    expect(hrefs[0]).toBe('/mcp-servers/servers?server=srv-stock&start=start-2')
    expect(hrefs[2]).toBe('/mcp-servers?call=call-pay')
    await page.get('[data-test="finding-fix"]').trigger('click')
    expect(page.text()).toContain('"examples":["PAID"]')
    page.unmount()
  })

  it('hidden: gone from the list and the count, the focus on the next one, and back again', async () => {
    const { page, cards, mute, tab } = await open()
    const button = mute('did_not_start:srv')
    ;(button.element as HTMLElement).focus()
    await button.trigger('click')
    await flushPromises()
    expect(asked).toContain('POST problems/mute')
    expect(cards()).not.toContain('did_not_start:srv')
    expect(tab()).toMatch(/Problems\s*8/)
    expect(document.activeElement?.closest('[data-finding]')?.getAttribute('data-finding')).toBe('stray_output:srv')
    expect(page.text()).toContain('2 hidden.')
    await page.get('[data-test="problems-hidden"]').trigger('click')
    expect(mute('did_not_start:srv').text()).toBe('Show again')
    await mute('did_not_start:srv').trigger('click')
    await flushPromises()
    expect(page.get('[data-test="problems-sure-list"]').html()).toContain('did_not_start:srv')
    expect(tab()).toMatch(/Problems\s*9/)
    page.unmount()
  })

  it('a list asked for before something was hidden does not bring it back', async () => {
    const { page, cards, mute } = await open()
    const before = found
    let answerOld = (_: McpFindings) => {}
    onProblems = () => new Promise<McpFindings>((resolve) => (answerOld = resolve))
    await notice()
    onProblems = () => found
    await mute('did_not_start:srv').trigger('click')
    await flushPromises()
    answerOld(before)
    await flushPromises()
    expect(cards()).not.toContain('did_not_start:srv')
    page.unmount()
  })

  it('not taken by the server: it stays where it was', async () => {
    onMute = () => json({ error: 'database is locked' }, 500)
    const { page, cards, mute } = await open()
    await mute('did_not_start:srv').trigger('click')
    await flushPromises()
    expect(cards()).toContain('did_not_start:srv')
    expect(mute('did_not_start:srv').text()).toBe('Hide')
    page.unmount()
  })

  it('a new one comes by itself; a server that is gone leaves what is there', async () => {
    found = of(mcpFinding('unreachable'))
    const { page, cards } = await open()
    found = of(mcpFinding('unreachable'), mcpFinding('needs_key'))
    await notice()
    expect(cards()).toHaveLength(2)
    onProblems = () => json({ error: 'bad gateway' }, 502)
    await notice()
    expect(cards()).toHaveLength(2)
    page.unmount()
  })

  it('nothing wrong, nothing ever called, everything hidden', async () => {
    found = of()
    const quiet = await open()
    expect(quiet.page.get('[data-test="mcp-no-problems"]').text()).toContain('Nothing is wrong')
    expect(quiet.tab()).toBe('Problems')
    quiet.page.unmount()
    status = { ...mcpStatusMock, last_call_at: null }
    const empty = await open()
    expect(empty.page.find('[data-test="mcp-empty"]').exists()).toBe(true)
    empty.page.unmount()
    found = of(mcpFinding('slow', { muted: true }))
    const hidden = await open()
    expect(hidden.page.text()).toContain('Nothing else is wrong')
    expect(hidden.page.text()).toContain('1 hidden.')
    hidden.page.unmount()
  })

  it('cannot be read: says so and tries again; an old server; the module is off', async () => {
    onProblems = () => json({ error: 'database is locked' }, 500)
    const { page, cards } = await open()
    expect(page.get('[role="alert"]').text()).toContain('database is locked')
    onProblems = () => found
    await page.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(cards()).toHaveLength(9)
    page.unmount()
    onProblems = () => null
    const old = await open()
    expect(old.page.text()).toContain('This server has no MCP debugger')
    old.page.unmount()
    status = { enabled: false } as McpStatus
    const off = await open()
    expect(off.page.text()).toContain('switched off')
    off.page.unmount()
  })

  it('says when not everything was looked at', async () => {
    found = { ...mcpFindingsMock, meta: { calls: 20000, truncated: true, left_out: 3 } }
    const { page } = await open()
    expect(page.text()).toContain('Only the newest calls were looked at: 20,000. 3 more problems did not fit here.')
    page.unmount()
  })
})
