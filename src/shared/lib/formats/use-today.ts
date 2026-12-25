import { useIntervalFn } from '@vueuse/core'
import { shallowRef } from 'vue'

/** The day it is, for a page that stays open past midnight: changes with the day only. */
export const useToday = () => {
  const today = shallowRef(new Date())
  useIntervalFn(() => {
    const now = new Date()
    if (now.toDateString() !== today.value.toDateString()) today.value = now
  }, 60_000)
  return today
}
