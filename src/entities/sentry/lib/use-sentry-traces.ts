import { reactive, ref } from 'vue'
import type { SentryTrace, SentryTraceDetail } from '../types'
import { useSentryPagedList } from './use-sentry-paged-list'
import { useSentryRequests } from './use-sentry-requests'

export const useSentryTraces = () => {
  const { getTraces, getTraceDetail } = useSentryRequests()

  const traces = ref<SentryTrace[]>([])

  // source: 'sentry' | 'otel' (#6523); null for both. service: traces that
  // pass through this service (#6544, the service map's «Traces» button).
  // name: the root transaction's name contains it; minDuration: at least
  // this many ms (the Traces section, #9245).
  const filters = reactive<{
    source: string | null
    service: string | null
    name: string | null
    minDuration: number | null
  }>({ source: null, service: null, name: null, minDuration: null })

  const list = useSentryPagedList(
    (page) => {
      const params: Record<string, string> = { page: String(page) }
      if (filters.source) params.source = filters.source
      if (filters.service) params.service = filters.service
      if (filters.name) params.name = filters.name
      if (filters.minDuration) params.min_duration = String(filters.minDuration)
      return getTraces(params)
    },
    (res) => { traces.value = res.data },
  )

  const fetchDetail = async (traceId: string): Promise<SentryTraceDetail> => {
    return getTraceDetail(traceId)
  }

  return { traces, ...list, filters, fetchDetail }
}
