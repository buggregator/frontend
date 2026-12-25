import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useEventsStore } from '@/shared/stores'
import type { ServerEvent } from '@/shared/types'
import type { MockRequestEvent } from '../types'
import { useMockRequests } from './use-mock-requests'

export const isMockRequest = (event: ServerEvent<unknown>): event is MockRequestEvent =>
  event.type === 'http-dump' && !!(event.payload as { mock?: unknown } | null)?.mock

export type LoadState = 'loading' | 'ready' | 'error'

// Requests captured under /mock/ for the active project: loaded once from
// `GET /api/mocks/requests`, then kept live from the WebSocket feed (every mock
// request is also an HTTP dump, so it arrives through the events store).
export const useMockTraffic = () => {
  const { getRequests } = useMockRequests()
  const eventsStore = useEventsStore()
  const { activeProjectKey, isPaused } = storeToRefs(eventsStore)

  const requests = ref<MockRequestEvent[]>([])
  const pending = ref<MockRequestEvent[]>([])
  const freshIds = ref<Set<string>>(new Set())
  const state = ref<LoadState>('loading')
  const known = new Set<string>()
  // Left out of the list: a clear or a delete with «Undo» has them.
  let waiting: MockRequestEvent[] = []

  const add = (incoming: MockRequestEvent[]) => {
    const fresh = incoming.filter((e) => eventsStore.isOnScreen(e.project) && !known.has(e.uuid))
    if (!fresh.length) return

    fresh.forEach((e) => known.add(e.uuid))
    if (isPaused.value) {
      pending.value = [...fresh, ...pending.value]
    } else {
      requests.value = [...fresh, ...requests.value]
      freshIds.value = new Set([...freshIds.value, ...fresh.map((e) => e.uuid)])
    }
  }

  const load = async () => {
    state.value = 'loading'
    known.clear()
    pending.value = []
    try {
      const all = await getRequests()
      const list = all.filter((e) => !eventsStore.isCleared(e))
      waiting = all.filter((e) => eventsStore.isCleared(e))
      list.forEach((e) => known.add(e.uuid))
      requests.value = list
      state.value = 'ready'
    } catch {
      state.value = 'error'
    }
  }

  const putBack = (events: MockRequestEvent[]) => {
    const here = new Set(requests.value.map((e) => e.uuid))
    const back = events.filter((e) => !here.has(e.uuid) && eventsStore.isOnScreen(e.project) && !eventsStore.isCleared(e))
    if (!back.length) return
    back.forEach((e) => known.add(e.uuid))
    requests.value = [...requests.value, ...back].sort((a, b) => b.timestamp - a.timestamp)
  }

  eventsStore.$onAction(({ name, args, after }) => {
    if (name === 'undoClear') after(() => putBack(waiting))
    if (name !== 'addList') return
    const list = (args[0] as ServerEvent<unknown>[]).filter(isMockRequest)
    after(() => add(list))
  })

  watch(activeProjectKey, () => load())

  const showPending = () => {
    requests.value = [...pending.value, ...requests.value]
    pending.value = []
  }
  watch(isPaused, (paused) => !paused && showPending())

  // Returns the way back: in their order, those of the project on screen.
  const forget = (uuids: string[]) => {
    const drop = new Set(uuids)
    const gone = requests.value.filter((e) => drop.has(e.uuid))
    requests.value = requests.value.filter((e) => !drop.has(e.uuid))
    return () => putBack(gone)
  }

  const noMatchCount = computed(() => requests.value.filter((e) => !e.payload.mock.matched).length)

  const hitsByRule = computed(() => {
    const hits = new Map<string, number>()
    requests.value.forEach(({ payload: { mock } }) => {
      if (mock.rule_id) hits.set(mock.rule_id, (hits.get(mock.rule_id) ?? 0) + 1)
    })
    return hits
  })

  return { requests, pending, freshIds, state, noMatchCount, hitsByRule, load, forget }
}
