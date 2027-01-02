import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { fresher, putClients, useMqttApi, type MqttClient } from '@/entities/mqtt'
import { ApiError } from '@/shared/lib/api-request'
import { oneAtATime } from '@/shared/lib/one-at-a-time'

const PAGE_SIZE = 100
const MAX_PAGE = 500

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** The clients of the project, those in trouble first; kept up to date by `put` and `refresh`. */
export const useMqttClients = (project: Ref<string | undefined>) => {
  const api = useMqttApi()

  // unsupported: the module is off, or the server is older than it.
  const state = ref<'loading' | 'ready' | 'unsupported' | 'error'>('loading')
  const error = ref('')
  const clients = shallowRef<MqttClient[]>([])
  const next = ref('')
  const isLoadingMore = ref(false)
  let seq = 0
  // Readings by the order they were asked in: an older answer never lands over a newer one.
  let asked = 0
  let landed = 0
  // «Show more» landed: an answer on its way does not know of it.
  let grown = 0

  // What came live during a reading, for its answer may be older.
  const listening = new Set<Map<number, MqttClient>>()
  const withLate = async <T>(reading: (late: Map<number, MqttClient>) => Promise<T>) => {
    const late = new Map<number, MqttClient>()
    listening.add(late)
    try {
      return await reading(late)
    } finally {
      listening.delete(late)
    }
  }
  // Only who is in the answer: who is not may be gone, and comes with the next reading.
  const withNewest = (rows: MqttClient[], late: Map<number, MqttClient>) =>
    rows.map((row) => fresher(row, late.get(row.id) ?? row))

  // As many as are on screen.
  const readRows = async () => {
    const count = Math.max(PAGE_SIZE, clients.value.length)
    let rows: MqttClient[] = []
    let before = ''
    do {
      const page = await api.clients({ project: project.value, limit: Math.min(MAX_PAGE, count - rows.length), before })
      const known = new Set(rows.map(({ id }) => id))
      rows = [...rows, ...page.data.filter(({ id }) => !known.has(id))]
      before = page.next
      if (!page.data.length) break
    } while (before && rows.length < count)
    return { rows, next: before }
  }
  const read = (id: number) =>
    withLate(async (late) => {
      const turn = ++asked
      let before: number
      let answer: Awaited<ReturnType<typeof readRows>>
      do {
        before = grown
        answer = await readRows()
      } while (id === seq && before !== grown)
      if (id !== seq || turn < landed) return
      landed = turn
      clients.value = withNewest(answer.rows, late)
      next.value = answer.next
      state.value = 'ready'
      error.value = ''
    })

  const load = async () => {
    const id = ++seq
    state.value = 'loading'
    error.value = ''
    isLoadingMore.value = false
    clients.value = []
    try {
      await read(id)
    } catch (e) {
      // A refresh brought the list meanwhile.
      if (id !== seq || state.value !== 'loading') return
      error.value = messageOf(e)
      state.value = e instanceof ApiError && e.unsupported ? 'unsupported' : 'error'
    }
  }
  // The next notice tries again; what is on screen stays.
  const refresh = oneAtATime(() => read(seq).catch(() => {}))

  const put = (came: MqttClient[]) => {
    listening.forEach((late) => came.forEach((c) => late.set(c.id, c)))
    const known = new Set(clients.value.map(({ id }) => id))
    if (state.value === 'ready') clients.value = putClients(clients.value, came)
    // Who is new: an answer on its way may not have them.
    if (came.some(({ id }) => !known.has(id))) refresh()
  }

  const loadMore = async () => {
    if (isLoadingMore.value || !next.value) return
    const id = seq
    isLoadingMore.value = true
    error.value = ''
    try {
      await withLate(async (late) => {
        let from: string
        let page: Awaited<ReturnType<typeof api.clients>>
        do {
          from = next.value
          page = await api.clients({ project: project.value, limit: PAGE_SIZE, before: from })
          // A refresh moved the end of the list meanwhile: from there again.
        } while (id === seq && next.value && next.value !== from)
        // Cleared, or the refresh brought all there is.
        if (id !== seq || !next.value) return
        const known = new Set(clients.value.map((c) => c.id))
        clients.value = [...clients.value, ...withNewest(page.data.filter((c) => !known.has(c.id)), late)]
        next.value = page.next
        grown += 1
      })
    } catch (e) {
      if (id === seq) error.value = messageOf(e)
    } finally {
      if (id === seq) isLoadingMore.value = false
    }
  }

  watch(project, load, { immediate: true })

  return { state, error, clients, hasMore: computed(() => !!next.value), isLoadingMore, load, refresh, put, loadMore }
}
