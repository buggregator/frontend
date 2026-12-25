import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { StatusPanel } from '.'

// jsdom lays nothing out: every box gets its place by its class.
const lay = (places: Record<string, [top: number, height: number]>) => {
  const place = (el: Element) => Object.entries(places).find(([name]) => el.classList.contains(name))?.[1] ?? [0, 0]
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [top, height] = place(this)
    return { top, height, bottom: top + height } as DOMRect
  })
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
    return place(this)[1]
  })
}
const panelIn = async (template: string, compact = false) => {
  const page = mount(
    { components: { StatusPanel }, setup: () => ({ compact }), template },
    { attachTo: document.body }
  )
  await nextTick()
  return page.get<HTMLElement>('.status-panel').element.style
}

describe('usePageRoom', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  const PANEL = '<StatusPanel title="Failed" :compact="compact" />'
  const inPage = (inner: string) => `<main class="main" style="overflow-y: auto"><div class="page" style="padding: 12px 16px">${inner}</div></main>`

  it('takes what the page leaves free, and the pattern goes over its padding', async () => {
    lay({ main: [48, 852], page: [48, 323], 'status-panel': [60, 299] })
    const style = await panelIn(inPage(PANEL))
    expect(style.minHeight).toBe('828px')
    expect(style.getPropertyValue('--art-inset')).toBe('-12px -16px -12px -16px')
  })

  it('what stands above and below keeps its place', async () => {
    lay({ main: [48, 852], page: [48, 400], 'status-panel': [93, 299] })
    const style = await panelIn(inPage(`<p>filters</p>${PANEL}<p>a note</p>`))
    expect(style.minHeight).toBe('751px')
    expect(style.getPropertyValue('--art-inset')).toBe('0px -16px 0px -16px')
  })

  it('a page that is full already is left alone', async () => {
    lay({ main: [48, 852], page: [48, 1200], 'status-panel': [60, 299] })
    expect((await panelIn(inPage(PANEL))).minHeight).toBe('')
  })

  it('a card keeps its size, and so does a compact panel', async () => {
    lay({ main: [48, 852], page: [48, 323], card: [60, 299], 'status-panel': [60, 299] })
    expect((await panelIn(inPage(`<section class="card" style="overflow-y: hidden">${PANEL}</section>`))).cssText).toBe('')
    expect((await panelIn(inPage(PANEL), true)).cssText).toBe('')
  })
})
