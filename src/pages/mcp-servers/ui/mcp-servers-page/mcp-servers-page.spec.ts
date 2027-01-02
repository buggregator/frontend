import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mcpServer, mcpServerMock, mcpServersMock, mcpStatusMock } from '@/entities/mcp/mocks'
import type { McpServer, McpServerDetail } from '@/entities/mcp/types'
import { asked, handlers, json, openPage, publish, serve, setWide } from '../testing'
import McpServersPage from './mcp-servers-page.vue'

vi.mock('@/shared/lib/io/centrifuge', async () => (await import('../testing')).centrifugeMock)

let servers: McpServer[]
let detailOf: (id: string) => McpServerDetail | null
let onPut: (name: string, body: { url: string }) => unknown
const open = (path = '/mcp-servers/servers') => openPage(McpServersPage, path)

describe('McpServersPage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    servers = mcpServersMock
    detailOf = mcpServerMock
    onPut = () => null
    setWide(true)
    HTMLDialogElement.prototype.showModal = vi.fn()
    HTMLDialogElement.prototype.close = vi.fn()
    serve((path, _, init) => {
      if (path === 'status') return mcpStatusMock
      if (path === 'servers') return { data: servers }
      const id = decodeURIComponent(path.split('/')[1])
      if (init?.method === 'PUT') return onPut(id, JSON.parse(String(init.body)))
      if (init?.method === 'DELETE') {
        servers = servers.filter((s) => s.id !== id)
        return { status: true }
      }
      return detailOf(id)
    })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    handlers.clear()
    document.body.innerHTML = ''
  })

  it('the one that did not start is first and open, with the reason and what it wrote', async () => {
    const { page } = await open()
    expect(page.findAll('[data-server]').map((r) => r.attributes('data-server'))[0]).toBe('srv-stock')
    expect(page.text()).toContain('1 did not start')
    const why = page.get('[data-test="mcp-start-failure"]').text()
    expect(why).toContain('Error: connect ECONNREFUSED 127.0.0.1:5432')
    expect(why).toContain('Exit code 1 after 325 ms')
    const output = page.get('[data-test="mcp-program-output"]').text()
    expect(output).toContain('Connecting to database…')
    expect(output).toContain('Node.js v22.11.0')
    expect(page.find('[data-test="mcp-stray"]').exists()).toBe(true)
    page.unmount()
  })

  it('an older start shows what it wrote itself', async () => {
    const { page } = await open()
    await page.findAll('[data-test="mcp-start"]')[1].trigger('click')
    expect(page.get('[data-test="mcp-program-output"]').text()).not.toContain('Connecting to database…')
    expect(page.find('[data-test="mcp-stray"]').exists()).toBe(false)
    page.unmount()
  })

  it('what can be done: nothing with one of the file, a program is only removed', async () => {
    const { page, router } = await open('/mcp-servers/servers?server=srv-pay')
    const can = () => ['change', 'remove'].filter((what) => page.find(`[data-test="mcp-server-${what}"]`).exists())
    expect(can()).toEqual([])
    expect(page.text()).toContain('buggregator.yaml')
    await router.push('/mcp-servers/servers?server=srv-files')
    await flushPromises()
    expect(can()).toEqual(['remove'])
    await router.push('/mcp-servers/servers?server=srv-shop')
    await flushPromises()
    expect(can()).toEqual(['change', 'remove'])
    page.unmount()
  })

  it('adds a server: says what is wrong, then opens it with the address for the agent', async () => {
    const { page, router } = await open()
    await page.get('[data-test="mcp-server-add"]').trigger('click')
    const form = page.get('[data-test="mcp-server-form"] form')
    await form.trigger('submit')
    expect(form.text()).toContain('Give it a name.')
    expect(asked.some((a) => a.startsWith('PUT'))).toBe(false)

    await page.get('[data-field="name"]').setValue('billing')
    await page.get('[data-field="url"]').setValue('http://127.0.0.1:9/mcp')
    onPut = () => json({ message: '«billing» is taken' }, 409)
    await form.trigger('submit')
    await flushPromises()
    expect(form.get('[role="alert"]').text()).toBe('«billing» is taken')

    const added = mcpServer({ id: 'srv-new', name: 'billing', state: 'never_called', calls: 0, address: 'http://127.0.0.1:8000/mcp/billing' })
    const detail = { ...mcpServerMock('srv-crm')!, ...added }
    let sent = {}
    onPut = (name, body) => {
      sent = { name, ...body }
      servers = [...servers, added]
      return detail
    }
    detailOf = () => detail
    await form.trigger('submit')
    await flushPromises()
    expect(sent).toMatchObject({ name: 'billing', url: 'http://127.0.0.1:9/mcp' })
    expect(router.currentRoute.value.query).toEqual({ server: 'srv-new' })
    expect(page.get('.server-detail').text()).toContain('http://127.0.0.1:8000/mcp/billing')
    page.unmount()
  })

  it('removes a server after a question', async () => {
    const confirm = vi.fn(() => false)
    vi.stubGlobal('confirm', confirm)
    const { page } = await open('/mcp-servers/servers?server=srv-shop')
    await page.get('[data-test="mcp-server-remove"]').trigger('click')
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('27 calls'))
    expect(asked).not.toContain('DELETE servers/srv-shop')
    confirm.mockReturnValue(true)
    await page.get('[data-test="mcp-server-remove"]').trigger('click')
    await flushPromises()
    expect(asked).toContain('DELETE servers/srv-shop')
    expect(page.find('[data-server="srv-shop"]').exists()).toBe(false)
    expect((document.activeElement as HTMLElement).dataset.server).toBe('srv-stock')
    page.unmount()
  })

  it('a new state comes live', async () => {
    const { page } = await open('/mcp-servers/servers?server=srv-crm')
    servers = servers.map((s) => (s.id === 'srv-crm' ? { ...s, state: 'unreachable' } : s))
    detailOf = (id) => ({ ...mcpServerMock(id)!, state: 'unreachable' })
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    publish('mcp.server', { id: 'srv-crm', name: 'crm', state: 'unreachable' })
    vi.advanceTimersByTime(1000)
    vi.useRealTimers()
    await flushPromises()
    expect(page.get('[data-server="srv-crm"]').text()).toContain('No answer')
    expect(page.get('.server-detail').text()).toContain('The last request got no answer.')
    page.unmount()
  })

  it('no server: one panel that adds one', async () => {
    servers = []
    const { page } = await open()
    expect(page.get('[data-test="mcp-no-servers"]').text()).toContain('Add a server')
    expect(page.find('.rules-page__panes').exists()).toBe(false)
    page.unmount()
  })

  it('a phone: the list, then the server, and back to its row', async () => {
    setWide(false)
    const { page, router } = await open()
    expect(page.find('.server-detail').exists()).toBe(false)
    await router.push('/mcp-servers/servers?server=srv-files')
    await flushPromises()
    expect(page.get('.server-detail h2').text()).toBe('files')
    await page.get('[data-test="list-back"]').trigger('click')
    await flushPromises()
    expect((document.activeElement as HTMLElement).dataset.server).toBe('srv-files')
    page.unmount()
  })

  it('a name that is taken is refused, and the server that has it is not changed', async () => {
    // Also in another project: the address /mcp/<name> is one for all.
    servers = [...mcpServersMock, mcpServer({ id: 'srv-far', name: 'far', project: 'other' })]
    const { page } = await open()
    for (const name of ['shop', 'far']) {
      await page.get('[data-test="mcp-server-add"]').trigger('click')
      await page.get('[data-field="name"]').setValue(name)
      await page.get('[data-field="url"]').setValue('http://127.0.0.1:9/other')
      await page.get('[data-test="mcp-server-form"] form').trigger('submit')
      await flushPromises()
      expect(asked.filter((a) => a.startsWith('PUT'))).toEqual([])
      expect(page.get('[data-test="mcp-server-form"]').text()).toContain(`«${name}» is taken by a server of the project ${name === 'far' ? 'other' : 'default'}`)
    }
    page.unmount()
  })

  it('a server that came while the first list was on its way stays', async () => {
    let release = () => {}
    const gate = new Promise<void>((r) => (release = r))
    let lists = 0
    serve(async (path) => {
      if (path === 'status') return mcpStatusMock
      if (path !== 'servers') return mcpServerMock(path.split('/')[1])
      const data = servers
      if (lists++ === 0) await gate
      return { data }
    })
    const { page } = await open()
    servers = [...servers, mcpServer({ id: 'srv-new', name: 'newcomer' })]
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    publish('mcp.server', { id: 'srv-new', project: 'default' })
    vi.advanceTimersByTime(1000)
    vi.useRealTimers()
    await flushPromises()
    release()
    await flushPromises()
    expect(page.find('[data-server="srv-new"]').exists()).toBe(true)
    page.unmount()
  })

  describe('while it is asked whether the name is taken', () => {
    const submitHeld = async (name: string) => {
      const held: Promise<void>[] = []
      let release = () => {}
      serve(async (path) => {
        if (path === 'status') return mcpStatusMock
        if (path !== 'servers') return mcpServerMock('srv-shop')
        await held[0]
        return { data: mcpServersMock }
      })
      const { page } = await open('/mcp-servers/servers?server=srv-shop')
      held.push(new Promise<void>((r) => (release = r)))
      await page.get('[data-test="mcp-server-add"]').trigger('click')
      await page.get('[data-field="name"]').setValue(name)
      await page.get('[data-field="url"]').setValue('http://127.0.0.1:9/other')
      await page.get('[data-test="mcp-server-form"] form').trigger('submit')
      return { page, release }
    }
    const puts = () => asked.filter((a) => a.startsWith('PUT'))

    it('another name typed does not let the taken one through', async () => {
      const { page, release } = await submitHeld('shop')
      await page.get('[data-field="name"]').setValue('shop-2')
      release()
      await flushPromises()
      expect(puts()).toEqual([])
      page.unmount()
    })

    it.each(['shop', 'free'])('the form closed and opened to change a server: nothing is sent (%s)', async (name) => {
      const { page, release } = await submitHeld(name)
      await page.get('dialog').trigger('close')
      await page.get('[data-test="mcp-server-change"]').trigger('click')
      release()
      await flushPromises()
      expect(puts()).toEqual([])
      // The new form is not held up by the old one.
      await page.get('[data-test="mcp-server-form"] form').trigger('submit')
      await flushPromises()
      expect(puts()).toEqual(['PUT servers/shop'])
      page.unmount()
    })
  })
})
