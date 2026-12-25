import { reactive, watch, type Ref } from 'vue'
import { onSentryEvent, useSentryRequests } from '@/entities/sentry'
import type { SentryTrace } from '@/entities/sentry/types'

// The server gives at most this many by their ids.
const PER_REQUEST = 100
// A trace is stored after its events, and its real root after its inner parts.
const FRESH_SECONDS = 10 * 60

type Wanted = { traceId?: string; lastAt: number }

/** The stored traces of the groups on screen, by id. Unknown ones are asked again when a trace comes. */
export const useTraceHeads = (groups: Ref<Wanted[]>) => {
  const { getTraces } = useSentryRequests()
  const heads = reactive(new Map<string, SentryTrace>())
  const asked = new Set<string>()

  const ask = async (ids: string[]) => {
    ids.forEach((id) => asked.add(id))
    const parts = Array.from({ length: Math.ceil(ids.length / PER_REQUEST) }, (_, i) =>
      ids.slice(i * PER_REQUEST, (i + 1) * PER_REQUEST)
    )
    await Promise.all(
      parts.map(async (part) => {
        try {
          const { data } = await getTraces({ ids: part.join(','), window: 'all' })
          // A server older than `ids` sends its newest traces: only ours count.
          const wanted = new Set(part)
          for (const trace of data ?? []) if (wanted.has(trace.trace_id)) heads.set(trace.trace_id, trace)
        } catch {
          // No head for now: the group is named by its events.
        }
      })
    )
  }

  watch(
    groups,
    (list) => {
      const fresh = new Set(list.flatMap(({ traceId }) => (traceId && !asked.has(traceId) ? [traceId] : [])))
      if (fresh.size) ask([...fresh])
    },
    { immediate: true }
  )
  onSentryEvent(() => {
    const since = Math.max(0, ...groups.value.map((g) => g.lastAt)) - FRESH_SECONDS
    const again = new Set(groups.value.flatMap(({ traceId, lastAt }) => (traceId && lastAt >= since ? [traceId] : [])))
    if (again.size) ask([...again])
  }, ['trace'])

  return heads
}
