import { vi } from 'vitest'

type Box = { left: number; top: number; width: number; height: number }
type Geometry = { window: [number, number]; anchor: [string, Box]; panel: [string, [number, number]] }

const rect = ({ left, top, width, height }: Box) =>
  ({ left, top, width, height, x: left, y: top, right: left + width, bottom: top + height }) as DOMRect

// jsdom has no layout: gives the window, a button and its popover real sizes,
// so a spec can tell where the popover stands. Undo with vi.restoreAllMocks().
export const mockPopoverGeometry = ({ window: [w, h], anchor, panel }: Geometry) => {
  const [anchorSelector, anchorBox] = anchor
  const [panelSelector, [width, height]] = panel
  const boxOf = (el: Element): Box => {
    if (el.matches(anchorSelector)) return anchorBox
    if (el.matches(panelSelector)) return { left: 0, top: 0, width, height }
    return { left: 0, top: 0, width: w, height: h }
  }
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(w)
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(h)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return rect(boxOf(this))
  })
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return boxOf(this).width
  })
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return boxOf(this).height
  })
}

// Where the popover's own styles put it: NaN when nothing places it.
export const placedAt = (el: Element) => {
  const { left, top } = (el as HTMLElement).style
  return { left: Number.parseFloat(left), top: Number.parseFloat(top) }
}
