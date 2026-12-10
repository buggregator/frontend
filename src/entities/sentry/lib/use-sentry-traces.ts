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
  // this many ms (the Traces section, #9245). hasErrors: only traces with
  // errors; sort: 'duration' longest first, else newest first (#9237).
  const filters = reactive<{
    source: string | null
    service: string | null
    name: string | null
    minDuration: number | null
    hasErrors: boolean
    sort: 'recent' | 'duration'
  }>({ source: null, service: null, name: null, minDuration: null, hasErrors: false, sort: 'recent' })

  const list = useSentryPagedList(
    (page) => {
      const params: Record<string, string> = { page: String(page) }
      if (filters.source) params.source = filters.source
      if (filters.service) params.service = filters.service
      if (filters.name) params.name = filters.name
      if (filters.minDuration) params.min_duration = String(filters.minDuration)
      if (filters.hasErrors) params.has_errors = '1'
      if (filters.sort === 'duration') params.sort = 'duration'
      return getTraces(params)
    },
    (res) => { traces.value = res.data },
  )

  const fetchDetail = async (traceId: string): Promise<SentryTraceDetail> => {
    return getTraceDetail(traceId)
  }

  return { traces, ...list, filters, fetchDetail }
}
