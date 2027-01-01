import { refDebounced } from '@vueuse/core'
import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { countToRefresh, putNewest, useMqttApi, type MqttShow, type Talk } from '@/entities/mqtt'
import { oneAtATime } from '@/shared/lib/one-at-a-time'

const PAGE_SIZE = 60
const MAX_PAGE = 500

const NOTHING: Talk = { packets: [], next: '' }

/** What a client and the broker say, the newest first. `refresh` brings what is newer, and the answers that came meanwhile. */
export const useMqttTalk = (clientId: Ref<number | null>, searchDelay = 300) => {
  const api = useMqttApi()

  const show = ref<MqttShow>('messages')
  const search = ref('')
  const q = refDebounced(computed(() => search.value.trim()), searchDelay)

  const state = ref<'none' | 'loading' | 'ready' | 'error'>('none')
  const error = ref('')
  const talk = shallowRef<Talk>(NOTHING)
  const isLoadingMore = ref(false)
  let seq = 0
  // Readings by the order they were asked in: an older answer never lands over a newer one.
  let asked = 0
  let landed = 0
  // What the person asked for stays, however much comes.
  let most = MAX_PAGE

  const readPage = async (limit: number, before = ''): Promise<Talk> => {
    const page = await api.packets(clientId.value!, { show: show.value, q: q.value, limit, before })
    return { packets: page.data, next: page.next }
  }
  const fail = (e: unknown) => (error.value = e instanceof Error ? e.message : String(e))

  const read = async (id: number, limit: number) => {
    const turn = ++asked
    const newest = await readPage(limit)
    if (id !== seq || turn < landed) return
    landed = turn
    // The first answer of another question takes the place of what was there.
    talk.value = state.value === 'loading' ? newest : putNewest(talk.value, newest, most)
    state.value = 'ready'
    error.value = ''
  }
  const load = async () => {
    const id = ++seq
    isLoadingMore.value = false
    error.value = ''
    most = MAX_PAGE
    state.value = clientId.value === null ? 'none' : 'loading'
    if (clientId.value === null) return
    try {
      await read(id, PAGE_SIZE)
    } catch (e) {
      if (id !== seq || state.value !== 'loading') return
      talk.value = NOTHING
      fail(e)
      state.value = 'error'
    }
  }
  const refresh = oneAtATime(async () => {
    if (clientId.value === null) return
    // The next notice tries again; what is on screen stays.
    await read(seq, countToRefresh(talk.value.packets, PAGE_SIZE, MAX_PAGE)).catch(() => {})
  })

  const loadMore = async () => {
    if (isLoadingMore.value || !talk.value.next) return
    const id = seq
    isLoadingMore.value = true
    error.value = ''
    try {
      let from: string
      let older: Talk
      do {
        from = talk.value.next
        older = await readPage(PAGE_SIZE, from)
        // A refresh moved the end of the talk meanwhile: from there again.
      } while (id === seq && talk.value.next && talk.value.next !== from)
      if (id !== seq || !talk.value.next) return
      const packets = [...talk.value.packets, ...older.packets]
      most = Math.max(MAX_PAGE, packets.length + PAGE_SIZE)
      talk.value = { packets, next: older.next }
    } catch (e) {
      if (id === seq) fail(e)
    } finally {
      if (id === seq) isLoadingMore.value = false
    }
  }

  // Another client: nothing of the one before stays. Another filter: the rows stay until the answer.
  watch(clientId, () => (talk.value = NOTHING), { flush: 'sync' })
  watch([clientId, show, q], load, { immediate: true })

  return {
    show, search, state, error, isLoadingMore,
    packets: computed(() => talk.value.packets),
    hasMore: computed(() => !!talk.value.next),
    isNarrowed: computed(() => !!q.value || show.value === 'bad'),
    load, refresh, loadMore
  }
}
