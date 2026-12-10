import { storeToRefs } from 'pinia'
import { computed, reactive, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useEventsStore } from '@/shared/stores'
import { onSentryEvent } from './use-sentry-events-bus'
import { useSentryRequests } from './use-sentry-requests'

// Whether the server has stored the trace (a transaction of it) (#9251). An SDK puts a trace id
// on every error, with tracing or without, so the feed card links to the
// trace only when the server knows it. Cards ask in the same tick share one
// request (GET /traces/known, at most 200 ids); answers are kept per project.
const MAX_IDS = 200

// project → trace id → known
const known = reactive(new Map<string, Map<string, boolean>>())
// Ids to ask, per project, until the next tick.
const queued = new Map<string, Set<string>>()
let flushing: Promise<void> | null = null

const answersOf = (project: string) => {
  let answers = known.get(project)
  if (!answers) {
    answers = new Map()
    known.set(project, answers)
  }
  return answers
}

const flush = async (ask: (ids: string[], project: string) => Promise<{ known: string[] }>) => {
  const batches = [...queued.entries()]
  queued.clear()
  for (const [project, idSet] of batches) {
    const ids = [...idSet]
    for (let i = 0; i < ids.length; i += MAX_IDS) {
      const chunk = ids.slice(i, i + MAX_IDS)
      try {
        const answer = await ask(chunk, project)
        const found = new Set(answer.known ?? [])
        const answers = answersOf(project)
        for (const id of chunk) answers.set(id, found.has(id))
      } catch {
        // Unknown for now: no link; the next trace that arrives asks again.
      }
    }
  }
}

export const useKnownTrace = (traceId: MaybeRefOrGetter<string | null | undefined>) => {
  const { getKnownTraces } = useSentryRequests()
  const { activeProjectKey } = storeToRefs(useEventsStore())
  const project = () => activeProjectKey.value || ''

  const ask = (id: string) => {
    const p = project()
    let set = queued.get(p)
    if (!set) {
      set = new Set()
      queued.set(p, set)
    }
    set.add(id)
    flushing ??= Promise.resolve()
      .then(() => {
        flushing = null
        return flush(getKnownTraces)
      })
  }

  // Ask once per id and project; a «no» is asked again when a trace arrives
  // (an SDK sends the error first and the transaction at the request's end).
  watch(
    () => [toValue(traceId), project()] as const,
    ([id, p]) => {
      if (id && !known.get(p)?.has(id)) ask(id)
    },
    { immediate: true }
  )
  onSentryEvent(() => {
    const id = toValue(traceId)
    if (id && known.get(project())?.get(id) !== true) ask(id)
  }, ['trace'])

  return computed(() => {
    const id = toValue(traceId)
    return !!id && known.get(project())?.get(id) === true
  })
}

// Tests start from nothing asked.
export const resetKnownTraces = () => {
  known.clear()
  queued.clear()
  flushing = null
}
