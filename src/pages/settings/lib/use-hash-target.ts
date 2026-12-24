import { useEventListener, useResizeObserver } from '@vueuse/core'
import { nextTick, onMounted, type Ref, watch } from 'vue'

// A link to a section (/settings#keyboard; the Settings dot and the header pill
// link to #updates). The page scrolls inside <main>, so the section is brought
// into view by hand, and again while the page still grows: Updates and the
// email relay wait for the server. It ends with the person's first own move.
export const useHashTarget = (hash: () => string, content: Ref<HTMLElement | null>) => {
  let target = ''

  const show = () => {
    if (target) document.getElementById(target)?.scrollIntoView({ block: 'start' })
  }
  const letGo = () => {
    target = ''
  }

  watch(
    hash,
    async (value) => {
      target = value.slice(1)
      await nextTick()
      show()
    },
    { immediate: true }
  )
  onMounted(show)
  useResizeObserver(content, show)

  for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const) {
    useEventListener(document, event, letGo, { passive: true, capture: true })
  }
}
