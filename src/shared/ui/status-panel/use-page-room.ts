import { useResizeObserver } from '@vueuse/core'
import { onMounted, ref, shallowRef, type Ref } from 'vue'

const px = (value: string) => parseFloat(value) || 0

// Boxes in the flow beside `el`: what is laid over the page takes no room.
const neighbours = (el: Element) =>
  [...(el.parentElement?.children ?? [])]
    .filter((other) => other !== el && !/absolute|fixed/.test(getComputedStyle(other).position))
    .map((other) => other.getBoundingClientRect())
    .filter(({ width, height }) => width > 0 && height > 0)

// What the page leaves free around a panel that fills it. A page whose boxes
// pass no height down would end the panel, and the pattern in it, in the
// middle of the window. `minHeight` takes the room below; the pattern reaches
// to the edges of the page, or to what stands beside the panel.
// Only for what stands on the page itself: a card clips, and keeps its size.
export const usePageRoom = (panel: Ref<HTMLElement | null>, isOn: () => boolean) => {
  const style = ref<Record<string, string>>({})
  // The page's box, and what fills it from the top.
  const page = shallowRef<HTMLElement | null>(null)
  const content = shallowRef<HTMLElement | null>(null)

  // From the panel up to the box that scrolls; null: a card is in between.
  const pathToPage = (el: HTMLElement) => {
    const path = [el]
    for (let box = el.parentElement; box; box = box.parentElement) {
      const { overflowY } = getComputedStyle(box)
      if (box === document.documentElement || /auto|scroll/.test(overflowY)) return { box, path }
      if (/hidden|clip/.test(overflowY)) return null
      path.push(box)
    }
    return null
  }

  const read = (el: HTMLElement): Record<string, string> => {
    const found = pathToPage(el)
    if (!found) return {}
    const { box, path } = found
    const top = path[path.length - 1]
    page.value = box
    content.value = top

    const isWindow = box === document.documentElement
    const css = getComputedStyle(box)
    const at = isWindow ? { left: 0, top: -box.scrollTop } : box.getBoundingClientRect()
    const own = el.getBoundingClientRect()
    const edge = {
      left: at.left + box.clientLeft + px(css.paddingLeft),
      right: at.left + box.clientLeft + box.clientWidth - px(css.paddingRight),
      top: at.top + box.clientTop + px(css.paddingTop) - (isWindow ? 0 : box.scrollTop)
    }
    const height = isWindow ? window.innerHeight : box.clientHeight
    const bottom = Math.max(edge.top + height - px(css.paddingTop) - px(css.paddingBottom), top.getBoundingClientRect().bottom)
    const free = Math.max(0, bottom - top.getBoundingClientRect().bottom)
    // The panel grows by what is free, and moves down what is under it.
    let below = bottom - own.bottom - free
    for (const other of path.flatMap(neighbours)) {
      if (other.bottom <= own.top + 1) edge.top = Math.max(edge.top, other.bottom)
      else if (other.top >= own.bottom - 1) below = Math.min(below, other.top - own.bottom)
      else if (other.right <= own.left + 1) edge.left = Math.max(edge.left, other.right)
      else if (other.left >= own.right - 1) edge.right = Math.min(edge.right, other.left)
    }
    const inset = [own.top - edge.top, edge.right - own.right, below, own.left - edge.left]
    return {
      ...(free >= 1 && { minHeight: `${Math.floor(own.height + free)}px` }),
      '--art-inset': inset.map((n) => `${-Math.max(0, Math.round(n))}px`).join(' ')
    }
  }

  const measure = () => {
    const el = panel.value
    if (!el?.isConnected || !isOn()) return void (style.value = {})
    // As tall as its words: the old answer must not feed the new one.
    const before = el.style.minHeight
    el.style.minHeight = '0'
    const next = read(el)
    el.style.minHeight = before
    style.value = next
  }

  onMounted(measure)
  // In a frame of its own: a new size inside the callback is an error event.
  useResizeObserver([page, content], () => requestAnimationFrame(measure))

  return style
}
