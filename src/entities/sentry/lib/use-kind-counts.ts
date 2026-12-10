import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import { useEvents } from '@/shared/lib/use-events'
import { useEventsStore } from '@/shared/stores'
import { EventTypes } from '@/shared/types'
import { resetSentryCounts, useSentryCounts } from './use-sentry-counts'
import { onSentryEvent } from './use-sentry-events-bus'

// How much of each data kind arrived, across sources (#9245, design #9236):
// the «Observe» menu group and the Home counts row read the same numbers.
// Errors: Sentry exceptions. Traces: Sentry and OTel. Logs: Sentry and OTel
// logs plus the Monolog events in the feed.
export type KindCounts = { errors: number; traces: number; logs: number }

// The Sentry counts are one shared copy (useSentryCounts): the menu, Home and
// the Sentry tabs do not ask twice.
const failed = ref(false)
const answered = ref(false)
// Readers that ask in the same tick (the menu and Home on mount, both on a
// project switch) share one request, made after the tick so it sees the new
// project and period.
let queued: Promise<void> | null = null

export const useKindCounts = () => {
  const { counts: sentryCounts, loaded, fetchCounts } = useSentryCounts()
  const { getItemsCount } = useEvents()
  const { activeProjectKey, period } = storeToRefs(useEventsStore())

  const refresh = () =>
    (queued ??= Promise.resolve()
      .then(() => {
        queued = null
        return fetchCounts()
      })
      .then(() => {
        answered.value = true
        failed.value = false
      })
      .catch(() => {
        // The last numbers stay; the reader may say they could not be refreshed.
        failed.value = true
      }))

  onMounted(() => {
    if (!loaded.value) refresh()
  })
  watch([activeProjectKey, period], refresh)
  onSentryEvent(refresh, ['error', 'trace', 'log'])

  // null until the first good answer: no «0» flash in the menu.
  const counts = computed<KindCounts | null>(() => {
    if (!answered.value) return null
    const c = sentryCounts.value
    return {
      errors: c.exceptions ?? 0,
      traces: c.traces ?? 0,
      logs: (c.logs ?? 0) + getItemsCount.value(EventTypes.Monolog)
    }
  })

  return { counts, failed, refresh }
}

// Tests start from nothing loaded.
export const resetKindCounts = () => {
  resetSentryCounts()
  failed.value = false
  answered.value = false
  queued = null
}
