import { useEventListener, useResizeObserver } from '@vueuse/core'
import { nextTick, onBeforeUnmount, onMounted, type Ref, watch } from 'vue'

// Another look may bring another shell, and the page is then made anew within
// the same update: a section the person has left stays left.
let wasLetGo = false

// A link to a section (/settings#keyboard; the Settings dot and the header pill
// link to #updates). The page scrolls inside <main>, so the section is brought
// into view by hand, and again while the page still grows: Updates and the
// email relay wait for the server. It ends with the person's first own move.
// `sectionOf`: the section an address leads to, which may change under it.
export const useHashTarget = (
  hash: () => string,
  content: Ref<HTMLElement | null>,
  sectionOf: (hash: string) => string = (value) => value.slice(1)
) => {
  let target = wasLetGo ? '' : hash()

  const show = () => {
    if (target) document.getElementById(sectionOf(target))?.scrollIntoView({ block: 'start' })
  }
  const letGo = () => {
    target = ''
  }

  // The section alone may change too: `target` stays empty then for a person
  // who has moved.
  watch([hash, () => sectionOf(hash())] as const, async ([value], [before]) => {
    if (value !== before) target = value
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
