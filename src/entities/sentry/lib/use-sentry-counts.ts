import { ref } from 'vue'
import type { SentryCounts } from '../types'
import { useSentryRequests } from './use-sentry-requests'

// One set of counts for the whole Sentry section: the sub-nav fetches them,
// the pages read them (#9237 review: no second request per page).
const counts = ref<SentryCounts>({ exceptions: 0, traces: 0, logs: 0, metrics: 0 })
const loading = ref(false)
// The first answer (or failure) has come: until then an empty state would guess.
const loaded = ref(false)
// Every call asks the server: the project and period are read when it is made.
// Only the latest call's answer counts (a project switch mid-request).
let lastCall = 0

export const useSentryCounts = () => {
  const { getCounts } = useSentryRequests()

  const fetchCounts = async (): Promise<void> => {
    const current = ++lastCall
    loading.value = true
    try {
      const answer = await getCounts()
      if (current === lastCall) counts.value = answer
    } finally {
      if (current === lastCall) {
        loading.value = false
        loaded.value = true
      }
    }
  }

  return {
    counts,
    loading,
    loaded,
    fetchCounts,
  }
}

// Tests start from nothing loaded.
export const resetSentryCounts = () => {
  counts.value = { exceptions: 0, traces: 0, logs: 0, metrics: 0 }
  loading.value = false
  loaded.value = false
  inflight = null
}
