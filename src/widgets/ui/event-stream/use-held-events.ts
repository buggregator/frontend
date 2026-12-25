import { computed, shallowRef, watch, type Ref } from 'vue'
import type { ServerEvent } from '@/shared/types'

/**
 * While the person reads, the list stands still: what comes is held back and
 * counted. `question`: what the list was asked with; another project, period
 * or filter is another list, nothing of it is held.
 */
export const useHeldEvents = (
  events: Ref<ServerEvent<unknown>[]>,
  isReading: Ref<boolean>,
  question: Ref<unknown>,
  // Older ones loaded meanwhile are not held.
  isOlder: (id: string) => boolean = () => false
) => {
  // The events there were when the reading began; null: nothing is held.
  const kept = shallowRef<Set<string> | null>(null)
  // What was in the list once is no news: a deleted one comes back by «Undo».
  const seen = new Set<string>()
  const isHeld = ({ uuid }: ServerEvent<unknown>) => !!kept.value && !kept.value.has(uuid) && !seen.has(uuid) && !isOlder(uuid)

  const held = computed(() => events.value.filter(isHeld))
  const shown = computed(() => (held.value.length ? events.value.filter((e) => !isHeld(e)) : events.value))

  watch(shown, (list) => list.forEach(({ uuid }) => seen.add(uuid)), { immediate: true })

  const hold = () => (kept.value = new Set(events.value.map(({ uuid }) => uuid)))
  const release = () => {
    if (isReading.value) hold()
    else kept.value = null
  }

  watch(
    isReading,
    (reading) => {
      if (reading) kept.value ??= hold()
      // Those that wait stay until they are asked for.
      else if (!held.value.length) kept.value = null
    },
    { immediate: true, flush: 'sync' }
  )
  // The last one that waited was deleted.
  watch(held, ({ length }) => {
    if (!length && !isReading.value) kept.value = null
  })
  watch(question, release)

  return { shown, held, release }
}
