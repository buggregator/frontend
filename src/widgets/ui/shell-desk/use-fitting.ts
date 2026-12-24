import { useResizeObserver } from '@vueuse/core'
import { nextTick, ref, watch, type Ref } from 'vue'

// The end padding of the line, and «More» with its count.
const EDGE = 4
const MORE = 92

// Which words do not fit in one line: the last ones first, never a kept one.
export const useFitting = (
  line: Ref<HTMLElement | undefined>,
  words: Ref<{ id: string; isActive: boolean }[]>,
  key: () => string
) => {
  const hidden = ref<string[]>([])

  const fit = async () => {
    // All of them are drawn to be measured; it ends before the next paint.
    hidden.value = []
    await nextTick()
    const el = line.value
    if (!el?.clientWidth) return
    const width = new Map(
      Array.from(el.querySelectorAll<HTMLElement>('[data-word]')).map((w) => [w.dataset.word!, w.offsetWidth])
    )
    const last = el.querySelector<HTMLElement>('[data-end]')
    let over = last ? last.offsetLeft - (el.clientWidth - EDGE) : 0
    if (over <= 0) return
    over += MORE
    const out: string[] = []
    for (const word of [...words.value].reverse()) {
      if (over <= 0) break
      if (word.isActive || word.id === words.value[0].id) continue
      out.unshift(word.id)
      over -= width.get(word.id) ?? 0
    }
    hidden.value = out
  }
  useResizeObserver(line, fit)
  watch(key, fit, { flush: 'post' })
  // The words are wider in the app's own font.
  document.fonts?.ready.then(fit)

  return hidden
}
