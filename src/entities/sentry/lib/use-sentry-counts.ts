import { ref } from 'vue'
import type { SentryCounts } from '../types'
import { useSentryRequests } from './use-sentry-requests'

// One set of counts for the whole Sentry section: the sub-nav fetches them,
// the pages read them (#9237 review: no second request per page).
const counts = ref<SentryCounts>({ exceptions: 0, traces: 0, logs: 0, metrics: 0 })
const loading = ref(false)
// The first answer (or failure) has come: until then an empty state would guess.
const loaded = ref(false)
let inflight: Promise<void> | null = null

export const useSentryCounts = () => {
  const { getCounts } = useSentryRequests()

  // Calls made while a request runs share it.
  const fetchCounts = (): Promise<void> => {
    if (inflight) return inflight
    loading.value = true
    inflight = (async () => {
      try {
        counts.value = await getCounts()
      } finally {
        loading.value = false
        loaded.value = true
        inflight = null
      }
    })()
    return inflight
  }

  return {
    counts,
    loading,
    loaded,
    fetchCounts,
  }
}
