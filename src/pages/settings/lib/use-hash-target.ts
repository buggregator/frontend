import { useEventListener, useResizeObserver } from '@vueuse/core'
import { nextTick, onBeforeUnmount, onMounted, type Ref, watch } from 'vue'

// Another look may bring another shell, and the page is then made anew within
// the same update: a section the person has left stays left.
let wasLetGo = false

// A link to a section (/settings#keyboard; the Settings dot and the header pill
// link to #updates). The page scrolls inside <main>, so the section is brought
// into view by hand, and again while the page still grows: Updates and the
// email relay wait for the server. It ends with the person's first own move.
export const useHashTarget = (hash: () => string, content: Ref<HTMLElement | null>) => {
  let target = wasLetGo ? '' : hash().slice(1)

  const show = () => {
    if (target) document.getElementById(target)?.scrollIntoView({ block: 'start' })
  }
  const letGo = () => {
    target = ''
  }

  watch(hash, async (value) => {
    target = value.slice(1)
    await nextTick()
    show()
  })
  onMounted(show)
  onBeforeUnmount(() => {
    wasLetGo = !target
    nextTick(() => (wasLetGo = false))
  })
  useResizeObserver(content, show)

  for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const) {
    useEventListener(document, event, letGo, { passive: true, capture: true })
  }
}
