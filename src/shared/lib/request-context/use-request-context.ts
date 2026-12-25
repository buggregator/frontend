import { computed, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useEventsStore } from '../../stores/events'
import { ApiError, useApiRequest } from '../api-request'
import { REST_API_URL } from '../io/constants'
import { NEARBY_SECONDS, nearOnly } from './near'
import type { RelatedAnswer, RequestStart } from './types'

// The most the server gives in one answer.
const LIMIT = 300

const urlOf = (start: RequestStart) => {
  const params = new URLSearchParams(
    'uuid' in start ? { uuid: start.uuid } : { trace_id: start.traceId }
  )
  params.set('window_sec', String(NEARBY_SECONDS))
  params.set('limit', String(LIMIT))
  return `${REST_API_URL}/api/related?${params}`
}

const isAnswer = (body: RelatedAnswer | null): body is RelatedAnswer =>
  Array.isArray(body?.items) && Array.isArray(body?.nearby)

/**
 * Everything about one request, for any page that shows it: `tied` by an id,
 * `nearby` only by time, which is a guess. Both are empty while it loads, when
 * nothing is stored, and with a server older than the route: that one answers
 * 404 or, 2.23 and before, with the page of the app.
 * `error` stays while it is asked again.
 */
// `known`: an answer about the same request read a moment ago; it stands there
// until the new one comes.
export const useRequestContext = (
  start: MaybeRefOrGetter<RequestStart | null>,
  known: () => RelatedAnswer | null = () => null
) => {
  const request = useApiRequest()
  const answer = shallowRef<RelatedAnswer | null>(null)
  const error = shallowRef('')
  const isLoading = shallowRef(false)
  let asked = 0

  // Asked again, a failure takes nothing away: what was known stays. `other`: the
  // same request by another of its parts, when the first one may be gone.
  const load = async (other?: RequestStart) => {
    const from = other ?? toValue(start)
    const mine = ++asked
    isLoading.value = !!from
    if (!from) return
    try {
      const body = await request<RelatedAnswer | null>(urlOf(from))
      if (mine !== asked) return
      answer.value = isAnswer(body) ? body : null
      error.value = ''
    } catch (e) {
      if (mine !== asked || answer.value) return
      error.value = e instanceof ApiError && e.unsupported ? '' : (e as Error).message
    } finally {
      if (mine === asked) isLoading.value = false
    }
  }

  // By its address: a getter makes a new object each time.
  watch(
    () => {
      const from = toValue(start)
      return from && urlOf(from)
    },
    () => {
      answer.value = known()
      error.value = ''
      load()
    },
    { immediate: true }
  )

  // The event it was asked for among them, by time.
  const items = computed(() => answer.value?.items ?? [])
  const traceIds = computed(() => answer.value?.trace_ids ?? [])
  const tied = computed(() => items.value.filter((i) => i.matched_by !== 'anchor'))
  const anchor = computed(() => items.value.find((i) => i.matched_by === 'anchor') ?? null)
  const store = useEventsStore()
  const nearby = computed(() => {
    const found = answer.value?.nearby
    if (!found?.length) return []
    const byId = new Map(store.events.map((event) => [event.uuid as string, event]))
    return nearOnly(found, items.value, (id) => byId.get(id))
  })
  const counts = computed(() => answer.value?.counts ?? {})
  const truncated = computed(() => answer.value?.truncated ?? false)

  return { answer, items, traceIds, anchor, tied, nearby, counts, truncated, isLoading, error, reload: (other?: RequestStart) => load(other) }
}

export type RequestContext = ReturnType<typeof useRequestContext>
