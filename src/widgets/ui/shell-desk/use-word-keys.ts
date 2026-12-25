import { onBeforeUnmount, watch, type Ref } from 'vue'
import { menuTargets, type NavTarget } from '@/shared/lib/shortcuts'
import type { ShownWord } from './use-desk-words'

// The digits go by the line of words, from the left: 0 is the stream, 1–9 the
// ones after it. The list of keys (?) reads the same.
export const useWordKeys = (words: Ref<ShownWord[]>) => {
  let own: NavTarget[] | null = null
  watch(
    () => words.value.slice(1).map(({ id, label, to }) => ({ id: `word-${id}`, label, to })),
    (targets) => (menuTargets.value = own = targets),
    { immediate: true }
  )
  onBeforeUnmount(() => {
    if (menuTargets.value === own) menuTargets.value = null
  })
}
