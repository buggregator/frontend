import { refDebounced } from '@vueuse/core'
import { computed, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import { putTopics, useMqttApi, type MqttTopic } from '@/entities/mqtt'
import { ApiError } from '@/shared/lib/api-request'
import { oneAtATime } from '@/shared/lib/one-at-a-time'
import { useEventsStore } from '@/shared/stores'

// All the server keeps: the folders are made here.
const LIMIT = 10_000
// Of the time, the part that reading the list may take: 10,000 topics are 3 MB,
// and on a busy broker something changes all the time.
const SHARE = 0.1
// One reading that hung does not stop the next ones for minutes.
const MOST_REST_MS = 10_000

/** The topics of the project, or those that `search` finds by name or last value; kept up to date by `put` and `refresh`. */
export const useMqttTopics = (project: Ref<string | undefined>, searchDelay = 300) => {
  const api = useMqttApi()
  const store = useEventsStore()
  const search = ref('')
  const q = refDebounced(computed(() => search.value.trim()), searchDelay)

  // unsupported: the module is off, or the server is older than it.
  const state = ref<'loading' | 'ready' | 'unsupported' | 'error'>('loading')
  const error = ref('')
  const topics = shallowRef<MqttTopic[]>([])
  // What the topics on screen were asked for.
  const shownQ = ref('')
  let seq = 0
  // Readings by the order they were asked in: an older answer never lands over a newer one.
  let asked = 0
  let landed = 0
  let took = 0

  // A refresh that fell into a pause: the screen stands still, it is made after it.
  let isMissed = false
  watch(() => store.isPaused, (isPaused) => {
    if (isPaused || !isMissed) return
    isMissed = false
    refreshSoon()
  })

  // What came live during a reading, for its answer may be older.
  const listening = new Set<Map<number, MqttTopic>>()

  // Whether a new topic is what was searched for, the server knows.
  const isUnknown = (came: Iterable<MqttTopic>) => {
    const known = new Set(topics.value.map(({ id }) => id))
    return [...came].some(({ id }) => !known.has(id))
  }

  const read = async (id: number, isRefresh = false) => {
    const turn = ++asked
    const wanted = q.value
    const late = new Map<number, MqttTopic>()
    listening.add(late)
    const began = performance.now()
    try {
      const { data } = await api.topics({ project: project.value, q: wanted, limit: LIMIT })
      if (id !== seq || turn < landed) return
      if (isRefresh && store.isPaused) {
        isMissed = true
        return
      }
      landed = turn
      topics.value = late.size ? putTopics(data, [...late.values()], !wanted) : data
      shownQ.value = wanted
      state.value = 'ready'
      error.value = ''
      if (wanted && isUnknown(late.values())) refreshSoon()
    } finally {
      listening.delete(late)
      took = performance.now() - began
    }
  }
  const load = async () => {
    const id = ++seq
    error.value = ''
    // While a search is on its way what was found before stays.
    if (state.value !== 'ready') state.value = 'loading'
    try {
      await read(id)
    } catch (e) {
      if (id !== seq) return
      topics.value = []
      error.value = e instanceof Error ? e.message : String(e)
      state.value = e instanceof ApiError && e.unsupported ? 'unsupported' : 'error'
    }
  }
  // The next notice tries again; what is on screen stays.
  const refresh = oneAtATime(() => read(seq, true).catch(() => {}))
  let rest: ReturnType<typeof setTimeout> | undefined
  const refreshSoon = () => {
    rest ??= setTimeout(() => {
      rest = undefined
      if (store.isPaused) isMissed = true
      else refresh()
    }, Math.min(took / SHARE, MOST_REST_MS))
  }
  onScopeDispose(() => clearTimeout(rest))

  const put = (came: MqttTopic[]) => {
    listening.forEach((late) => came.forEach((topic) => late.set(topic.id, topic)))
    if (state.value !== 'ready') return
    if (shownQ.value && isUnknown(came)) refreshSoon()
    topics.value = putTopics(topics.value, came, !shownQ.value)
  }

  watch(project, () => {
    topics.value = []
    state.value = 'loading'
    load()
  })
  watch(q, load, { immediate: true })

  return { search, shownQ, state, error, topics, load, refresh: refreshSoon, put }
}
