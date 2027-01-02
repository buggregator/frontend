import { ref, watch, type Ref } from 'vue'
import { wordOf } from '@/shared/lib/formats/count-text'
import type { ServerEvent } from '@/shared/types'
import type { StreamLine } from './types'

type Options = {
  events: Ref<ServerEvent<unknown>[]>
  // What the list was asked with: what another question brings is no news.
  asked: Ref<unknown>
  isReady: Ref<boolean>
  isOlder?: (id: string) => boolean
  // The row that is open: who looks at one of equal events has seen it.
  openLine: Ref<StreamLine | undefined>
}

/** What came while the page was open: the events nobody has seen, and how many came last. */
export const useStreamNews = ({ events, asked, isReady, isOlder, openLine }: Options) => {
  const fresh = ref(new Set<string>())
  const note = ref('')
  // Also what was deleted since: by «Undo» it comes back, and is no news.
  const known = new Set(events.value.map(({ uuid }) => uuid as string))
  watch(
    () => [events.value, asked.value] as const,
    ([list, now], [, askedBefore]) => {
      const came = list.filter(({ uuid }) => !known.has(uuid) && !isOlder?.(uuid))
      came.forEach(({ uuid }) => known.add(uuid))
      if (now !== askedBefore || !isReady.value) return
      if (!came.length) return
      came.forEach(({ uuid }) => fresh.value.add(uuid))
      note.value = `${came.length} new ${wordOf(came.length, 'event')}`
    }
  )
  watch(openLine, (line) => line?.events.forEach(({ uuid }) => fresh.value.delete(uuid)), { immediate: true })
  return { fresh, note }
}
