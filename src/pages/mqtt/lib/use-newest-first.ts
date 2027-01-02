import { computed, ref, shallowRef, watch, type WatchSource } from 'vue'
import { putNewest, type MqttPage } from '@/entities/mqtt'
import { oneAtATime } from '@/shared/lib/one-at-a-time'

const MAX_ROWS = 500

type Row = { id: number }
type Options<T extends Row> = {
  // Whose rows they are; null is nobody. Of another one nothing of the one before stays.
  id: WatchSource<number | null>
  // How they are narrowed: the rows stay until the answer.
  filters?: WatchSource<unknown>[]
  pageSize: number
  readPage: (id: number, limit: number, before: string) => Promise<MqttPage<T>>
  // Reads what came, and tells how to put it to the list as it is by then.
  readNews: (id: number, list: MqttPage<T>, most: number) => Promise<(now: MqttPage<T>, most: number) => MqttPage<T>>
}

const NOTHING = { data: [], next: '' }

/** A list with the newest on top: a page at a time downwards, what is new by `refresh`. */
export const useNewestFirst = <T extends Row>({ id, filters = [], pageSize, readPage, readNews }: Options<T>) => {
  const owner = computed(() => (typeof id === 'function' ? id() : id.value))
  const state = ref<'none' | 'loading' | 'ready' | 'error'>('none')
  const error = ref('')
  const list = shallowRef<MqttPage<T>>(NOTHING)
  const isLoadingMore = ref(false)
  let seq = 0
  // Readings by the order they were asked in: an older answer never lands over a newer one.
  let asked = 0
  let landed = 0
  // What the person asked for stays, however much comes.
  let most = MAX_ROWS

  const fail = (e: unknown) => (error.value = e instanceof Error ? e.message : String(e))

  const read = async (turnOf: number, ask: () => Promise<(now: MqttPage<T>, most: number) => MqttPage<T>>) => {
    const turn = ++asked
    const put = await ask()
    if (turnOf !== seq || turn < landed) return
    landed = turn
    list.value = put(list.value, most)
    state.value = 'ready'
    error.value = ''
  }
  const readFirst = async (from: number) => {
    const first = await readPage(from, pageSize, '')
    // The first answer of another question takes the place of what was there.
    return (now: MqttPage<T>, limit: number) => (state.value === 'loading' ? first : putNewest(now, first, limit))
  }
  const load = async () => {
    const turnOf = ++seq
    const from = owner.value
    isLoadingMore.value = false
    error.value = ''
    most = MAX_ROWS
    state.value = from === null ? 'none' : 'loading'
    if (from === null) return
    try {
      await read(turnOf, () => readFirst(from))
    } catch (e) {
      if (turnOf !== seq || state.value !== 'loading') return
      list.value = NOTHING
      fail(e)
      state.value = 'error'
    }
  }
  const refresh = oneAtATime(async () => {
    const from = owner.value
    if (from === null) return
    const ask = () => (state.value === 'ready' ? readNews(from, list.value, MAX_ROWS) : readFirst(from))
    // The next notice tries again; what is on screen stays.
    await read(seq, ask).catch(() => {})
  })

  const loadMore = async () => {
    const from = owner.value
    if (isLoadingMore.value || !list.value.next || from === null) return
    const turnOf = seq
    isLoadingMore.value = true
    error.value = ''
    try {
      let before: string
      let older: MqttPage<T>
      do {
        before = list.value.next
        older = await readPage(from, pageSize, before)
        // A refresh moved the end of the list meanwhile: from there again.
      } while (turnOf === seq && list.value.next && list.value.next !== before)
      if (turnOf !== seq || !list.value.next) return
      const data = [...list.value.data, ...older.data]
      most = Math.max(MAX_ROWS, data.length + pageSize)
      list.value = { data, next: older.next }
    } catch (e) {
      if (turnOf === seq) fail(e)
    } finally {
      if (turnOf === seq) isLoadingMore.value = false
    }
  }

  watch(owner, () => (list.value = NOTHING), { flush: 'sync' })
  watch([owner, ...filters], load, { immediate: true })

  return {
    state, error, isLoadingMore,
    rows: computed(() => list.value.data),
    hasMore: computed(() => !!list.value.next),
    load, refresh, loadMore
  }
}
