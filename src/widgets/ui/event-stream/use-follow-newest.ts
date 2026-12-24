import { useThrottleFn } from '@vueuse/core'
import { onBeforeUnmount, watch, type Ref } from 'vue'
import type { StreamGroup, StreamLine } from './types'
import { useStreamPrefs } from './use-stream-prefs'

type Options = {
  groups: Ref<StreamGroup[]>
  asked: Ref<unknown>
  isReady: Ref<boolean>
  show: (line: StreamLine) => void
}

// Under a burst the pages between are skipped: nobody could read them.
const PAUSE_MS = 500

/** «Follow the newest»: each new request opens, not each event of the one that is open. */
export const useFollowNewest = ({ groups, asked, isReady, show }: Options) => {
  const { follow } = useStreamPrefs()
  let isLeft = false
  onBeforeUnmount(() => (isLeft = true))
  const showLater = useThrottleFn(
    (line: StreamLine) => {
      if (!isLeft && follow.value) show(line)
    },
    PAUSE_MS,
    true
  )
  watch(
    () => [groups.value, asked.value] as const,
    ([list, now], [before, askedBefore]) => {
      if (!follow.value || now !== askedBefore || !isReady.value) return
      const known = new Set(before.map(({ key }) => key))
      const newest = list.find(({ key }) => !known.has(key))
      if (newest) showLater(newest.lines[0])
    }
  )
}
