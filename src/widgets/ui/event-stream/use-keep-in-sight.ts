import { useResizeObserver } from '@vueuse/core'
import type { Ref } from 'vue'

/**
 * A list that gets lower (a filter bar loads over it, a notice comes) would
 * cut its last row on screen: the open one is moved up with the edge.
 */
export const useKeepInSight = (scroller: Ref<HTMLElement | null>, openId: () => string | undefined) => {
  let height = 0
  useResizeObserver(scroller, () => {
    const el = scroller.value
    if (!el) return
    const lost = height - el.clientHeight
    height = el.clientHeight
    const id = openId()
    const row = id ? document.getElementById(id) : null
    if (lost <= 0 || !row) return
    const hidden = row.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom
    // Further down it was out of sight before too.
    if (hidden > 0 && hidden <= lost) el.scrollTop += hidden
  })
}
