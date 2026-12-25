import { useDebounceFn } from '@vueuse/core'
import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { onSentryEvent, useSentryRequests } from '@/entities/sentry'
import type { SentryTraceDetail } from '@/entities/sentry/types'
import { describeLoadError } from '@/shared/lib/io'
import { useRequestContext, type RequestStart } from '@/shared/lib/request-context'
import { useEventsStore } from '@/shared/stores'
import { traceIdOf } from '../event-stream/group-events'
import { requestSections } from './request-parts'

/**
 * The request an event belongs to, and all it did. Another event of the same
 * request changes nothing here: only another section opens.
 */
export const useOpenedRequest = (eventId: Ref<string>) => {
  const start = shallowRef<RequestStart>({ uuid: eventId.value })
  const context = useRequestContext(start)
  const { items, traceIds, counts, truncated, isLoading } = context
  watch(eventId, (id) => {
    if (!items.value.some((item) => item.id === id && item.type)) start.value = { uuid: id }
  })

  // ---- its trace, when one is stored ----
  const { getTraceDetail } = useSentryRequests()
  const detail = shallowRef<SentryTraceDetail | null>(null)
  const traceError = ref('')
  const isTraceLoading = ref(false)
  // The server leaves out what is far from the opened event, the root of a big
  // request too, but counts it.
  const traceId = computed(
    () =>
      items.value.find(({ kind }) => kind === 'transaction')?.trace_id ??
      (counts.value.transaction ? traceIds.value[0] : undefined)
  )
  let asked = 0
  const loadTrace = async () => {
    const id = traceId.value
    const mine = ++asked
    traceError.value = ''
    if (detail.value?.trace_id !== id) detail.value = null
    isTraceLoading.value = !!id
    if (!id) return
    try {
      const loaded = await getTraceDetail(id)
      if (mine === asked) detail.value = loaded
    } catch (error) {
      if (mine === asked && !detail.value) traceError.value = describeLoadError(error)
    } finally {
      if (mine === asked) isTraceLoading.value = false
    }
  }
  watch(traceId, loadTrace, { immediate: true, flush: 'sync' })

  // ---- it may still be going on ----
  const reload = async () => {
    // By the event that is open: the one the request was opened from may be deleted.
    await context.reload({ uuid: eventId.value })
    await loadTrace()
  }
  const refresh = useDebounceFn(reload, 400, { maxWait: 2000 })
  const store = useEventsStore()
  const inFeed = computed(() => {
    const own = new Set(traceIds.value)
    return own.size ? store.events.filter((event) => own.has(traceIdOf(event) ?? '')).length : 0
  })
  watch([inFeed, start], ([now, from], [before, old]) => {
    if (from === old && now !== before) refresh()
  })
  onSentryEvent(() => traceIds.value.length && refresh(), ['trace', 'log'])

  // One event alone, whatever id it names, is no request: SDKs put a trace id
  // on every error, with tracing or without.
  const isRequest = computed(() => !!traceId.value || items.value.length > 1)
  const sections = computed(() =>
    isRequest.value
      ? requestSections({ items: items.value, counts: counts.value, truncated: truncated.value, detail: detail.value })
      : []
  )
  // Before that nobody knows whether it is one event or a request.
  const isKnown = computed(
    () => !(isLoading.value && !items.value.length) && !(isTraceLoading.value && !detail.value)
  )

  return { ...context, traceId, detail, traceError, isRequest, isKnown, sections, reload }
}
export type OpenedRequest = ReturnType<typeof useOpenedRequest>
