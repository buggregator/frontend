import { useThrottleFn } from '@vueuse/core'
import { onBeforeUnmount, watch, type Ref } from 'vue'
import type { StreamGroup, StreamLine } from './types'
import { useStreamPrefs } from './use-stream-prefs'

type Options = {
  groups: Ref<StreamGroup[]>
  asked: Ref<unknown>
  isReady: Ref<boolean>
  isOlder?: (id: string) => boolean
  // The person is on the way to another page: nothing opens until that ends.
  isBlocked?: Ref<boolean>
  show: (line: StreamLine) => void
}

// Under a burst the pages between are skipped: nobody could read them.
const PAUSE_MS = 500

/** «Follow the newest»: each new request opens, not each event of the one that is open. */
export const useFollowNewest = ({ groups, asked, isReady, isOlder, isBlocked, show }: Options) => {
  const { follow } = useStreamPrefs()
  let isLeft = false
  onBeforeUnmount(() => (isLeft = true))

  let waiting: { line: StreamLine; asked: unknown } | undefined
  const showWaiting = () => {
    if (isBlocked?.value || !waiting) return
    const { line, asked: askedThen } = waiting
    waiting = undefined
    // Meanwhile it may have become another list: Stream, then Mail.
    if (!isLeft && follow.value && askedThen === asked.value) show(line)
  }
  const showSoon = useThrottleFn(showWaiting, PAUSE_MS, true)

  watch(
    () => [groups.value, asked.value] as const,
    ([list, now], [before, askedBefore]) => {
      if (!follow.value || now !== askedBefore || !isReady.value) return
      const known = new Set(before.map(({ key }) => key))
      const newest = list.find(({ key, events }) => !known.has(key) && !events.every(({ uuid }) => isOlder?.(uuid)))
      if (!newest) return
      waiting = { line: newest.lines[0], asked: now }
      showSoon()
    }
  )
  // After the page has changed: the list may be gone with it.
  if (isBlocked) watch(isBlocked, () => showSoon(), { flush: 'post' })
}
