import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import { useEvents } from '@/shared/lib/use-events'
import { useEventsStore } from '@/shared/stores'
import { EventTypes } from '@/shared/types'
import type { SentryCounts } from '../types'
import { onSentryEvent } from './use-sentry-events-bus'
import { useSentryRequests } from './use-sentry-requests'

// How much of each data kind arrived, across sources (#9245, design #9236):
// the «Observe» menu group and the Home counts row read the same numbers.
// Errors: Sentry exceptions. Traces: Sentry and OTel. Logs: Sentry and OTel
// logs plus the Monolog events in the feed.
export type KindCounts = { errors: number; traces: number; logs: number }

// One copy for every reader: the menu and Home do not ask twice.
const sentryCounts = ref<SentryCounts | null>(null)
const failed = ref(false)
let inFlight: Promise<void> | null = null

const load = (getCounts: () => Promise<SentryCounts>) => {
  inFlight ??= getCounts()
    .then((counts) => {
      sentryCounts.value = counts
      failed.value = false
    })
    .catch(() => {
      // The last numbers stay; the reader may say they could not be refreshed.
      failed.value = true
    })
    .finally(() => {
      inFlight = null
    })
  return inFlight
}

export const useKindCounts = () => {
  const { getCounts } = useSentryRequests()
  const { getItemsCount } = useEvents()
  const { activeProjectKey, period } = storeToRefs(useEventsStore())

  const refresh = () => load(getCounts)

  onMounted(() => {
    if (!sentryCounts.value) refresh()
  })
  watch([activeProjectKey, period], refresh)
  onSentryEvent(refresh, ['error', 'trace', 'log'])

  // null until the first answer: no «0» flash in the menu.
  const counts = computed<KindCounts | null>(() => {
    const c = sentryCounts.value
    if (!c) return null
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
  sentryCounts.value = null
  failed.value = false
  inFlight = null
}
