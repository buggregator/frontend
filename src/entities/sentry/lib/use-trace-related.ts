import { ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import type { SentryTraceRelated } from '../types'
import { useSentryRequests } from './use-sentry-requests'

// The exceptions and logs of one trace (server#541), for the trace panel of
// menu variant C (#9246). Follows the trace id; an answer for a trace no
// longer selected is dropped. `related` null with no error: the server has no
// such route (older server) or nothing is selected.
export const useTraceRelated = (traceId: MaybeRefOrGetter<string | null>) => {
  const { getTraceRelated } = useSentryRequests()
  const related = ref<SentryTraceRelated | null>(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  let asked = 0

  const load = async () => {
    const id = toValue(traceId)
    const mine = ++asked
    related.value = null
    error.value = null
    if (!id) {
      isLoading.value = false
      return
    }
    isLoading.value = true
    try {
      const answer = await getTraceRelated(id)
      // Another shape (a proxy, an older route): read as nothing known.
      const valid = !!answer && Array.isArray(answer.exceptions) && Array.isArray(answer.logs)
      if (mine === asked) related.value = valid ? answer : null
    } catch (e) {
      if (mine === asked) error.value = e instanceof Error ? e.message : String(e)
    } finally {
      if (mine === asked) isLoading.value = false
    }
  }

  watch(() => toValue(traceId), load, { immediate: true })

  return { related, isLoading, error, reload: load }
}
