import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import type { Sentry, SentrySpanPreview, SentryTraceSummary } from '../types'
import { traceMs } from './mini-waterfall'
import { traceSpanCount } from './trace-label'
import { useSentryRequests } from './use-sentry-requests'

const PEERS = ['db', 'http', 'cache', 'queue'] as const
const peerOf = (v: unknown): SentrySpanPreview['peer_type'] => PEERS.find((p) => p === v) ?? null

// The trace an error belongs to, once the server has spans of it: an SDK sets a
// trace id on every error, with tracing or without (#9237). null: no trace id,
// nothing stored, or the server did not answer.
export const useTraceSummary = (payload: MaybeRefOrGetter<Sentry>) => {
  const { getTraceDetailOnce } = useSentryRequests()
  const summary = ref<SentryTraceSummary | null>(null)

  const traceId = computed(() => {
    const id = toValue(payload)?.contexts?.trace?.trace_id
    return typeof id === 'string' ? id : ''
  })

  const load = async (id: string) => {
    summary.value = null
    if (!id) return
    try {
      const detail = await getTraceDetailOnce(id)
      const { trace_id, transaction, spans } = detail
      // Another event was opened meanwhile.
      if (id !== traceId.value || !spans?.length) return
      summary.value = {
        trace_id,
        transaction_name: transaction?.transaction_name ?? toValue(payload).transaction ?? '',
        op: transaction?.op ?? '',
        duration_ms: transaction?.duration_ms ?? 0,
        total_ms: traceMs(spans, transaction?.duration_ms ?? 0),
        span_count: traceSpanCount(detail),
        preview_spans: spans.slice(0, 5).map((s) => ({
          span_id: s.span_id,
          op: s.op ?? '',
          description: s.description ?? '',
          start_offset_ms: s.start_offset_ms ?? 0,
          duration_ms: s.duration_ms ?? 0,
          peer_type: peerOf(s.peer_type),
          is_error: s.is_error ?? false
        }))
      }
    } catch {
      // 404 or no network: the id stays among the facts, without a link.
    }
  }

  watch(traceId, load, { immediate: true })

  return { traceId, summary }
}
