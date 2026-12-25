import { useIntervalFn } from '@vueuse/core'
import { ref, watch, type Ref } from 'vue'

const read = () => Date.now() / 1000

/** The time in seconds. It ticks only while somebody needs it. */
export const useSeconds = (isNeeded: (now: number) => boolean, changes: Ref<unknown>) => {
  const now = ref(read())
  const { pause, resume } = useIntervalFn(() => tick(), 1000, { immediate: false })
  const tick = () => {
    now.value = read()
    if (isNeeded(now.value)) resume()
    else pause()
  }
  watch(changes, tick, { immediate: true })
  return now
}
