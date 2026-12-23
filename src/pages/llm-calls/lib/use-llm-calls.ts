import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { useGenAIApi, type GenAICall, type GenAICallsPage, type GenAIStats } from '@/entities/genai'
import { isNarrowed, toApiQuery, type LlmFilters } from './llm-filters'

export const PAGE_SIZE = 50

export type LlmCallsState = 'loading' | 'ready' | 'empty' | 'no-match' | 'error'

const idsNotIn = (rows: GenAICall[], shown: GenAICall[]) => {
  const known = new Set(shown.map((c) => c.id))
  return rows.filter((c) => !known.has(c.id)).map((c) => c.id)
}

// The newest page over the older rows already on screen.
const withNewest = (shown: GenAICall[], newest: GenAICall[]) => {
  const last = newest.at(-1)
  if (!last) return []
  const inPage = new Set(newest.map((c) => c.id))
  return [...newest, ...shown.filter((c) => !inPage.has(c.id) && c.started_at < last.started_at)]
}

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
  const isLoadingMore = ref(false)

  let seq = 0
  const query = () => toApiQuery(filters.value, project.value)
  const fetchNewest = () =>
    Promise.all([
      api.list(query(), { limit: PAGE_SIZE }),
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

  const pendingCount = computed(() =>
    pending.value ? idsNotIn(pending.value.rows, rows.value).length : 0
  )
  const apply = (page: GenAICallsPage) => {
    newIds.value = idsNotIn(page.rows, rows.value)
    rows.value = withNewest(rows.value, page.rows)
    total.value = page.total
    pending.value = null
    if (page.rows.length) state.value = 'ready'
  }

  // After a live notice. hold: the new calls wait for showPending().
  const refresh = async (hold: boolean) => {
    if (state.value === 'loading') return
    const id = seq
    try {
      const [page, stats] = await fetchNewest()
      if (id !== seq) return
      if (stats) totals.value = stats
      if (hold && idsNotIn(page.rows, rows.value).length) pending.value = page
      else apply(page)
    } catch {
      // The next notice tries again; what is on screen stays.
    }
  }
  const showPending = () => {
    if (pending.value) apply(pending.value)
  }

  const hasMore = computed(() => rows.value.length < total.value)
  const loadMore = async () => {
    if (isLoadingMore.value || !hasMore.value) return
    const id = seq
    isLoadingMore.value = true
    try {
      const page = await api.list(query(), {
        page: Math.floor(rows.value.length / PAGE_SIZE) + 1,
        limit: PAGE_SIZE
      })
      if (id !== seq) return
      const fresh = new Set(idsNotIn(page.rows, rows.value))
      rows.value = [...rows.value, ...page.rows.filter((c) => fresh.has(c.id))]
      total.value = page.total
    } catch (e) {
      if (id === seq) error.value = e instanceof Error ? e.message : String(e)
    } finally {
      isLoadingMore.value = false
    }
  }

  watch([filters, project], load, { immediate: true })

  return { state, error, rows, total, totals, newIds, pendingCount, hasMore, isLoadingMore, load, refresh, showPending, loadMore }
}
