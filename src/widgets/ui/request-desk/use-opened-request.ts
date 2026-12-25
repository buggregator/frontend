import { useDebounceFn } from '@vueuse/core'
import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { onSentryEvent, useSentryRequests } from '@/entities/sentry'
import { describeLoadError } from '@/shared/lib/io'
import { useRequestContext, type RequestStart } from '@/shared/lib/request-context'
import { useEventsStore } from '@/shared/stores'
import { traceIdOf } from '../event-stream/group-events'
import { keepRequest, knownRequest } from './last-request'
import { requestSections } from './request-parts'

/**
 * The request an event belongs to, or a trace is of, and all it did. Another
 * event of the same request changes nothing here: only another section opens.
 */
export const useOpenedRequest = (eventId: Ref<string>, givenTrace: Ref<string | undefined> = ref()) => {
  const startOf = (): RequestStart =>
    givenTrace.value ? { traceId: givenTrace.value } : { uuid: eventId.value }
  const start = shallowRef(startOf())
  const context = useRequestContext(start, () => knownRequest(start.value).answer)
  const { items, traceIds, counts, truncated, isLoading } = context
  watch([eventId, givenTrace], ([id, trace]) => {
    if (trace || !items.value.some((item) => item.id === id && item.type)) start.value = startOf()
  })

  // ---- its trace, when one is stored ----
  const { getTraceDetail, getTraceDetailOnce } = useSentryRequests()
  const detail = shallowRef(knownRequest(start.value).detail)
  const traceError = ref('')
  const isTraceLoading = ref(false)
  // Deleted, or the link is wrong.
  const isTraceMissing = ref(false)
  // The server leaves out what is far from the opened event, the root of a big
  // request too, but counts it.
  const traceId = computed(
    () =>
      givenTrace.value ??
      items.value.find(({ kind }) => kind === 'transaction')?.trace_id ??
      (counts.value.transaction ? traceIds.value[0] : undefined)
  )
  let asked = 0
  const loadTrace = async (ask = getTraceDetail) => {
    const id = traceId.value
    const mine = ++asked
    traceError.value = ''
    isTraceMissing.value = false
    if (detail.value?.trace_id !== id) detail.value = null
    isTraceLoading.value = !!id
    if (!id) return
    try {
      const loaded = await ask(id)
      if (mine === asked) detail.value = loaded
    } catch (error) {
      if (mine !== asked) return
      if (givenTrace.value && (error as { status?: number }).status === 404) {
        detail.value = null
        isTraceMissing.value = true
      } else if (!detail.value) traceError.value = describeLoadError(error)
    } finally {
      if (mine === asked) isTraceLoading.value = false
    }
  }
  watch(traceId, () => loadTrace(getTraceDetailOnce), { immediate: true, flush: 'sync' })

  // ---- it may still be going on ----
  const reload = async () => {
    // By the event that is open: the one the request was opened from may be deleted.
    await context.reload(startOf())
    await loadTrace()
  }
  const refresh = useDebounceFn(reload, 400, { maxWait: 2000 })
  const store = useEventsStore()
  const inFeed = computed(() => {
    // «Trace not found» too: its first event may still come.
    const own = new Set(givenTrace.value ? [givenTrace.value, ...traceIds.value] : traceIds.value)
    return new Set(own.size ? store.events.filter((event) => own.has(traceIdOf(event) ?? '')).map(({ uuid }) => String(uuid)) : [])
  })
  // What the answer has already is no news, when the list comes after it.
  watch([inFeed, start], ([now, from], [before, old]) => {
    if (from !== old) return
    const known = new Set(items.value.map(({ id }) => id))
    const hasNew = [...now].some((id) => !before.has(id) && !known.has(id))
    if (hasNew || [...before].some((id) => !now.has(id))) refresh()
  })
  onSentryEvent(() => (givenTrace.value || traceIds.value.length) && refresh(), ['trace', 'log'])

  // One event alone, whatever id it names, is no request: SDKs put a trace id
  // on every error, with tracing or without.
  // An address that names a trace is one as soon as anything of it is there.
  const isRequest = computed(() =>
    givenTrace.value ? !!detail.value || items.value.length > 0 : !!traceId.value || items.value.length > 1
  )
  watch([context.answer, detail], ([answer, stored]) => answer && keepRequest({ answer, detail: stored }))
  const sections = computed(() =>
    isRequest.value
      ? requestSections({ items: items.value, counts: counts.value, truncated: truncated.value, detail: detail.value })
      : []
  )
  // Before that nobody knows whether it is one event or a request.
  const isKnown = computed(
    () => !(isLoading.value && !items.value.length) && !(isTraceLoading.value && !detail.value)
  )

  return { ...context, traceId, detail, traceError, isTraceMissing, isRequest, isKnown, sections, reload }
}
export type OpenedRequest = ReturnType<typeof useOpenedRequest>
