import { useResizeObserver } from '@vueuse/core'
import { onMounted, ref, shallowRef, type Ref } from 'vue'

const px = (value: string) => parseFloat(value) || 0

// What the page leaves free under a panel that fills it. A page whose boxes
// pass no height down would end the panel, and the pattern in it, in the
// middle of the window. `minHeight` takes that room; the insets reach over the
// padding of the boxes around, so the pattern ends where the page does.
// Only for what stands on the page itself: a card clips, and keeps its size.
export const usePageRoom = (panel: Ref<HTMLElement | null>, isOn: () => boolean) => {
  const style = ref<Record<string, string>>({})
  // The page's box, and what fills it from the top.
  const page = shallowRef<HTMLElement | null>(null)
  const content = shallowRef<HTMLElement | null>(null)

  const measure = () => {
    const el = panel.value
    if (!el?.isConnected || !isOn()) return void (style.value = {})

    const pad = { top: 0, right: 0, bottom: 0, left: 0 }
    let isFirst = true
    let isLast = true
    let top: HTMLElement = el
    for (;;) {
      isFirst &&= !top.previousElementSibling
      isLast &&= !top.nextElementSibling
      const box = top.parentElement
      if (!box) return
      const css = getComputedStyle(box)
      // The page scrolls: its box is what there is to fill.
      if (box === document.documentElement || /auto|scroll/.test(css.overflowY)) {
        page.value = box
        content.value = top
        const bottom =
          box === document.documentElement
            ? window.innerHeight
            : box.getBoundingClientRect().top + box.clientTop + box.clientHeight
        // As tall as its words: the old answer must not feed the new one.
        const before = el.style.minHeight
        el.style.minHeight = '0'
        const free = bottom + box.scrollTop - px(css.paddingBottom) - top.getBoundingClientRect().bottom
        const height = el.getBoundingClientRect().height
        el.style.minHeight = before
        style.value = {
          ...(free >= 1 && { minHeight: `${Math.floor(height + free)}px` }),
          '--art-inset': [pad.top, pad.right, pad.bottom, pad.left].map((n) => `${-n}px`).join(' ')
        }
        return
      }
      // A card.
      if (/hidden|clip/.test(css.overflowY)) return void (style.value = {})
      if (isFirst) pad.top += px(css.paddingTop)
      if (isLast) pad.bottom += px(css.paddingBottom)
      pad.left += px(css.paddingLeft)
      pad.right += px(css.paddingRight)
      top = box
    }
  }

  onMounted(measure)
  // In a frame of its own: a new size inside the callback is an error event.
  useResizeObserver([page, content], () => requestAnimationFrame(measure))

  return style
}
