import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { useMonolog } from '../../lib'
import { monologMock, monologWithExtraMock } from '../../mocks'
import type { Monolog } from '../../types'
import MonologPage from './monolog-page.vue'

const { normalizeMonologEvent } = useMonolog()

const page = (mock: { payload: unknown }, over: Partial<Monolog> = {}) =>
  mount(MonologPage, {
    props: { event: normalizeMonologEvent({ ...mock, payload: { ...(mock.payload as object), ...over } } as never) },
    global: { stubs: { RouterLink: RouterLinkStub } }
  })
const titles = (w: ReturnType<typeof page>) => w.findAll('h3').map((h) => h.text())
const linesTo = (w: ReturnType<typeof page>) => w.getComponent(RouterLinkStub).props('to')

describe('MonologPage', () => {
  // https://github.com/buggregator/frontend/issues/288
  it('shows the extra object once', () => {
    const w = page(monologWithExtraMock)
    expect(titles(w).filter((t) => t === 'Extra')).toHaveLength(1)
    expect(w.text()).toContain('156865')
  })

  it('an empty context or extra has no block', () => {
    expect(titles(page(monologMock, { context: [] as never, extra: [] }))).toEqual([])
  })

  it('a short message is the title alone; a long one has a block of its own', () => {
    expect(titles(page(monologMock, { message: 'Paid' }))).not.toContain('Message')
    const w = page(monologMock, { message: 'Failed\n#0 a.php' })
    expect(w.get('h2').text()).toBe('Failed')
    expect(titles(w)[0]).toBe('Message')
    expect(w.text()).toContain('#0 a.php')
  })

  it('starts a big context folded to its top-level keys', () => {
    const lines = Array.from({ length: 80 }, (_, i) => ({ sku: `SKU-${i}`, qty: i }))
    const w = page(monologMock, { context: { order: { lines } } })
    expect(w.text()).toContain('order')
    expect(w.text()).not.toContain('SKU-1')
  })

  it('leads to the lines of its request, or of its channel', () => {
    expect(linesTo(page(monologMock, { extra: { trace_id: 'abc' } }))).toMatchObject({ path: '/logs', query: { trace: 'abc' } })
    expect(linesTo(page(monologMock, { context: {}, extra: {}, channel: 'shop' }))).toMatchObject({ query: { channel: 'shop' } })
  })
})
