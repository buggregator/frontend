import { computed, ref } from 'vue'
import { useSentryRequests } from '@/entities/sentry'
import type { SentryMetricName } from '@/entities/sentry/types'
import { describeLoadError } from '@/shared/lib/io'
import { toItems } from './catalog'
import { rangeParams, type MetricRange } from './metric-range'

// «quiet»: metrics are stored, none of them in this period.
export type CatalogState = 'loading' | 'ready' | 'quiet' | 'empty' | 'error'

// The metrics of the period. A refresh keeps the last list on screen, also
// when it fails: the charts then show what they have.
export const useMetricsCatalog = () => {
  const { getMetricNames } = useSentryRequests()

  const names = ref<SentryMetricName[]>([])
  const state = ref<CatalogState>('loading')
  const error = ref('')
  const items = computed(() => toItems(names.value))
  let last = 0

  const isAnyStored = async (range: MetricRange) =>
    range !== null && (await getMetricNames(rangeParams(null))).data.length > 0

  // fresh: another period or project, the old list is no answer to it.
  const load = async (range: MetricRange, fresh = false) => {
    const request = ++last
    if (fresh || state.value === 'error') {
      names.value = []
      state.value = 'loading'
    }
    try {
      const { data } = await getMetricNames(rangeParams(range))
      const next = data.length ? 'ready' : (await isAnyStored(range)) ? 'quiet' : 'empty'
      if (request !== last) return
      names.value = data
      state.value = next
      error.value = ''
    } catch (e) {
      if (request !== last) return
      error.value = describeLoadError(e)
      if (!names.value.length) state.value = 'error'
    }
  }

  return { names, items, state, error, load }
}
