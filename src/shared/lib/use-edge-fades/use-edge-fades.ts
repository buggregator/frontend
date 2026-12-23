import { useEventListener, useResizeObserver } from '@vueuse/core'
import { computed, ref, watch, type Ref, type WatchSource } from 'vue'

const FADE = '24px'

// A box that scrolls sideways: an edge fades where more hides. Phones and
// macOS show no scrollbar until one scrolls, so the fade is what tells.
// `content`: what changes the width of the content but not of the box.
export const useEdgeFades = (box: Ref<HTMLElement | null>, content?: WatchSource) => {
  const start = ref(false)
  const end = ref(false)

  const update = () => {
    const el = box.value
    if (!el) return
    start.value = el.scrollLeft > 1
    end.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
  }

  useResizeObserver(box, update)
  useEventListener(box, 'scroll', update, { passive: true })
  if (content) watch(content, update, { flush: 'post' })

  const fadeStyle = computed(() => {
    if (!start.value && !end.value) return undefined
    const from = start.value ? `transparent, #000 ${FADE}` : '#000 0'
    const to = end.value ? `#000 calc(100% - ${FADE}), transparent` : '#000 100%'
    return { maskImage: `linear-gradient(to right, ${from}, ${to})` }
  })

  return { fadeStyle }
}
