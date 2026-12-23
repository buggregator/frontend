import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { useGenAIApi, type GenAICall, type GenAICallsPage, type GenAIStats } from '@/entities/genai'
import { arrivedIds, isBelow, overlaps, withNewest } from './call-rows'
import { isNarrowed, toApiQuery, type LlmFilters } from './llm-filters'
import { oneAtATime } from './one-at-a-time'

export const PAGE_SIZE = 50

export type LlmCallsState = 'loading' | 'ready' | 'empty' | 'no-match' | 'error'

// The most rows the server gives in one answer.
const MAX_ROWS = 500

// The calls and totals for the filters and the project. A new filter loads
// again (an older answer that lands late is dropped); a live refresh keeps
// what is on screen.
export const useLlmCalls = (filters: Ref<LlmFilters>, project: Ref<string | undefined>) => {
  const api = useGenAIApi()

  const state = ref<LlmCallsState>('loading')
  const error = ref('')
  const rows = shallowRef<GenAICall[]>([])
  const total = ref(0)
  // null: not loaded, or the totals failed (the calls still show).
  const totals = shallowRef<GenAIStats | null>(null)
  const newIds = ref<string[]>([])
  // Arrived while the person reads further down.
  const pending = shallowRef<GenAICallsPage | null>(null)
  const pendingCount = ref(0)
  const isLoadingMore = ref(false)

  let seq = 0
  const query = () => toApiQuery(filters.value, project.value)
  const fetchNewest = (limit = PAGE_SIZE) =>
    Promise.all([
      api.list(query(), { limit }),
      api.stats(query()).catch(() => null)
    ])

  // Nothing found: is there any call at all, whatever the period?
  const emptyState = async (): Promise<LlmCallsState> => {
    if (isNarrowed(filters.value)) return 'no-match'
    if (filters.value.window === 'all') return 'empty'
    const any = await api.list({ window: 'all', project: project.value }, { limit: 1 })
    return any.rows.length ? 'no-match' : 'empty'
  }

  const load = async () => {
    const id = ++seq
    state.value = 'loading'
    error.value = ''
    newIds.value = []
    pending.value = null
    pendingCount.value = 0
    try {
      const [page, stats] = await fetchNewest()
      const next = page.rows.length ? 'ready' : await emptyState()
      if (id !== seq) return
      rows.value = page.rows
      total.value = page.total
      totals.value = stats
      state.value = next
    } catch (e) {
      if (id !== seq) return
      error.value = e instanceof Error ? e.message : String(e)
      state.value = 'error'
    }
  }

  const apply = (page: GenAICallsPage) => {
    newIds.value = arrivedIds(rows.value, total.value, page.rows)
    rows.value = withNewest(rows.value, page)
    total.value = page.total
    pending.value = null
    pendingCount.value = 0
    error.value = ''
  }

  // After a live notice: every loaded row again, so a late or a joined call
  // and those that left the period are right too. hold: the new calls wait
  // for showPending().
  const refresh = oneAtATime(async (hold: boolean) => {
    if (state.value === 'loading') return
    const id = seq
    const loaded = Math.ceil(rows.value.length / PAGE_SIZE) * PAGE_SIZE
    try {
      const [page, stats] = await fetchNewest(Math.min(MAX_ROWS, Math.max(PAGE_SIZE, loaded)))
      const next = page.rows.length ? 'ready' : await emptyState()
      if (id !== seq) return
      if (stats) totals.value = stats
      const isJoined = overlaps(rows.value, page.rows)
      const arrived = arrivedIds(rows.value, total.value, page.rows).length
      // Nothing on screen exists any more (cleared elsewhere): nothing to hold.
      const isGone = !isJoined && page.rows.length >= page.total
      if (hold && arrived && rows.value.length && !isGone) {
        pending.value = page
        // More than one answer holds: only the total knows how many.
        pendingCount.value = isJoined ? arrived : Math.max(arrived, page.total - total.value)
        return
      }
      apply(page)
      state.value = next
    } catch {
      // The next notice tries again; what is on screen stays.
    }
  })
  const showPending = () => {
    if (pending.value) apply(pending.value)
  }

  const hasMore = computed(() => rows.value.length < total.value)

  // The next older calls. Those stored since push the pages down: goes on to
  // the first page that has older ones, or to the end.
  const fetchOlder = async (last: GenAICall) => {
    const above = rows.value.length + pendingCount.value
    for (let n = Math.floor(above / PAGE_SIZE) + 1; ; n++) {
      const page = await api.list(query(), { page: n, limit: PAGE_SIZE })
      const older = page.rows.filter((c) => isBelow(c, last))
      const isEnd = (n - 1) * PAGE_SIZE + page.rows.length >= page.total || !page.rows.length
      if (older.length || isEnd) return { older, isEnd, total: page.total }
    }
  }
  const loadMore = async () => {
    const last = rows.value.at(-1)
    if (isLoadingMore.value || !hasMore.value || !last) return
    const id = seq
    isLoadingMore.value = true
    error.value = ''
    try {
      const { older, isEnd, total: all } = await fetchOlder(last)
      // A live refresh put other rows there meanwhile: these may not fit.
      if (id !== seq || rows.value.at(-1)?.id !== last.id) return
      rows.value = [...rows.value, ...older]
      // The waiting calls are not part of what is on screen.
      total.value = isEnd ? rows.value.length : all - pendingCount.value
    } catch (e) {
      if (id === seq) error.value = e instanceof Error ? e.message : String(e)
    } finally {
      isLoadingMore.value = false
    }
  }

  watch([filters, project], load, { immediate: true })

  return { state, error, rows, total, totals, newIds, pendingCount, hasMore, isLoadingMore, load, refresh, showPending, loadMore }
}
