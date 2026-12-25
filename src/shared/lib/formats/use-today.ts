import { useIntervalFn } from '@vueuse/core'
import { shallowRef } from 'vue'

/**
 * The time now, for what names days: a computed that calls it runs again when
 * the day changes, so a page that stays open past midnight says the right one.
 */
export const useToday = () => {
  const day = shallowRef(new Date().toDateString())
  useIntervalFn(() => {
    day.value = new Date().toDateString()
  }, 60_000)
  // The clock itself, not the last tick: a new event may come right after midnight.
  return () => {
    void day.value
    return new Date()
  }
}
