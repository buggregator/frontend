import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { StatusPanel } from '.'

type Place = [left: number, top: number, width: number, height: number]

// jsdom lays nothing out: every box gets its place by its class.
const lay = (places: Record<string, Place>) => {
  const place = (el: Element): Place =>
    Object.entries(places).find(([name]) => el.classList.contains(name))?.[1] ?? [0, 0, 0, 0]
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return new DOMRect(...place(this))
  })
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(function (this: Element) {
    return place(this)[2]
  })
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
    return place(this)[3]
  })
}
const panelIn = async (template: string, compact = false) => {
  const page = mount(
    { components: { StatusPanel }, setup: () => ({ compact }), template },
    { attachTo: document.body }
  )
  await nextTick()
  const { style } = page.get<HTMLElement>('.status-panel').element
  return { minHeight: style.minHeight, art: style.getPropertyValue('--art-inset') }
}

describe('usePageRoom', () => {
  vi.stubGlobal(
    'DOMRect',
    class {
      right: number
      bottom: number
      constructor(public left: number, public top: number, public width: number, public height: number) {
        this.right = left + width
        this.bottom = top + height
      }
    }
  )
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  const PANEL = '<StatusPanel title="Failed" :compact="compact" />'
  const inPage = (inner: string, css = '') =>
    `<main class="main" style="overflow-y: auto; ${css}"><div class="page">${inner}</div></main>`
  const MAIN: Place = [244, 48, 1196, 852]

  it('takes what the page leaves free, and the pattern goes to its edges', async () => {
    lay({ main: MAIN, page: [244, 48, 1196, 323], 'status-panel': [260, 60, 1164, 299] })
    expect(await panelIn(inPage(PANEL))).toEqual({ minHeight: '828px', art: '-12px -16px -12px -16px' })
  })

  it('a page with a widest width: the pattern goes past it, to the edge of the window', async () => {
    lay({ main: [244, 48, 1956, 852], page: [244, 48, 1432, 852], 'status-panel': [260, 48, 1400, 852] })
    expect((await panelIn(inPage(PANEL))).art).toBe('0px -540px 0px -16px')
  })

  it('the padding of the box that scrolls is under the menu', async () => {
    lay({ main: [0, 48, 1440, 852], page: [64, 48, 1376, 852], 'status-panel': [80, 48, 1344, 852] })
    expect((await panelIn(inPage(PANEL, 'padding-left: 64px'))).art).toBe('0px -16px 0px -16px')
  })

  it('stops at what stands above, below and beside', async () => {
    lay({
      main: MAIN, page: [244, 48, 1196, 400], bar: [244, 48, 1196, 40], note: [260, 410, 1164, 20],
      side: [1100, 100, 324, 200], 'status-panel': [260, 100, 830, 299]
    })
    const beside = `<p class="bar">filters</p>${PANEL}<aside class="side">side</aside><p class="note">a note</p>`
    expect(await panelIn(inPage(beside))).toEqual({ minHeight: '751px', art: '-12px -10px -11px -16px' })
  })

  it('a page that is full already is left alone', async () => {
    lay({ main: MAIN, page: [244, 48, 1196, 1200], 'status-panel': [244, 48, 1196, 1200] })
    expect(await panelIn(inPage(PANEL))).toEqual({ minHeight: '', art: '0px 0px 0px 0px' })
  })

  it('a card keeps its size, and so does a compact panel', async () => {
    lay({ main: MAIN, page: [244, 48, 1196, 323], card: [260, 60, 1164, 299], 'status-panel': [260, 60, 1164, 299] })
    const none = { minHeight: '', art: '' }
    expect(await panelIn(inPage(`<section class="card" style="overflow-y: hidden">${PANEL}</section>`))).toEqual(none)
    expect(await panelIn(inPage(PANEL), true)).toEqual(none)
  })
})
