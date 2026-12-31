import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { useGenAIApi, type GenAIChat, type GenAIPage, type GenAIStats } from '@/entities/genai'
import { oneAtATime } from '@/shared/lib/one-at-a-time'
import { marksOf, overlaps, withNewest } from './chat-rows'
import { isNarrowed, toApiQuery, type LlmFilters } from './llm-filters'

export const PAGE_SIZE = 50

export type LlmChatsState = 'loading' | 'ready' | 'empty' | 'no-match' | 'error'

// The most rows the server gives in one answer.
const MAX_ROWS = 500

// Whole pages, as «Show more» counts them.
const wholePages = (n: number) =>
  Math.min(MAX_ROWS, Math.max(PAGE_SIZE, Math.ceil(n / PAGE_SIZE) * PAGE_SIZE))

// What the server is asked for the filters and the project.
const chatsSource = (filters: Ref<LlmFilters>, project: Ref<string | undefined>) => {
  const api = useGenAIApi()
  const query = () => toApiQuery(filters.value, project.value)

  const newest = (rows: number) =>
    Promise.all([
      api.chats(query(), { limit: wholePages(rows) }),
      api.stats(query()).catch(() => null)
    ])

  // Nothing found: is there any chat at all, whatever the period?
  const emptyState = async (): Promise<LlmChatsState> => {
    if (isNarrowed(filters.value)) return 'no-match'
    if (filters.value.window === 'all') return 'empty'
    const any = await api.chats({ window: 'all', project: project.value }, { limit: 1 })
    return any.rows.length ? 'no-match' : 'empty'
  }

  // The next chats after the first `above` ones. Those stored since push the
  // pages down: goes on to the first page with others than `known`, or to the end.
  const older = async (above: number, known: Set<string>) => {
    for (let n = Math.floor(above / PAGE_SIZE) + 1; ; n++) {
      const page = await api.chats(query(), { page: n, limit: PAGE_SIZE })
      const rows = page.rows.filter((c) => !known.has(c.id))
      const isEnd = (n - 1) * PAGE_SIZE + page.rows.length >= page.total || !page.rows.length
      if (rows.length || isEnd) return { rows, isEnd, total: page.total }
    }
  }
  return { newest, emptyState, older }
}

// The chats and totals for the filters and the project. A new filter loads
// again (an older answer that lands late is dropped); a live refresh keeps
// what is on screen. `firstRows`: how many to begin with, back on a long list.
export const useLlmChats = (
  filters: Ref<LlmFilters>,
  project: Ref<string | undefined>,
  firstRows = PAGE_SIZE
) => {
  const source = chatsSource(filters, project)

  const state = ref<LlmChatsState>('loading')
  const error = ref('')
  const rows = shallowRef<GenAIChat[]>([])
  const total = ref(0)
  // null: not loaded, or the totals failed (the chats still show).
  const totals = shallowRef<GenAIStats | null>(null)
  const marks = ref<Record<string, string>>({})
  // Arrived while the person reads further down.
  const pending = shallowRef<GenAIPage<GenAIChat> | null>(null)
  const pendingCount = ref(0)
  let pendingIds: string[] = []
  const isLoadingMore = ref(false)

  let seq = 0

  let wanted = firstRows
  const load = async () => {
    const id = ++seq
    state.value = 'loading'
    error.value = ''
    marks.value = {}
    pending.value = null
    pendingCount.value = 0
    try {
      const [page, stats] = await source.newest(wanted)
      wanted = PAGE_SIZE
      const next = page.rows.length ? 'ready' : await source.emptyState()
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

  const apply = (page: GenAIPage<GenAIChat>) => {
    marks.value = marksOf(rows.value, total.value, page.rows)
    rows.value = withNewest(rows.value, page)
    total.value = page.total
    pending.value = null
    pendingCount.value = 0
    error.value = ''
  }

  // After a live notice: every loaded row again, so a late or a joined call
  // and the chats that left the period are right too. hold: the chats with
  // new calls wait for showPending().
  const refresh = oneAtATime(async (hold: boolean) => {
    if (state.value === 'loading') return
    const id = seq
    try {
      const [page, stats] = await source.newest(rows.value.length)
      const next = page.rows.length ? 'ready' : await source.emptyState()
      if (id !== seq) return
      if (stats) totals.value = stats
      const isJoined = overlaps(rows.value, page.rows)
      const arrivedIds = Object.keys(marksOf(rows.value, total.value, page.rows))
      const arrived = arrivedIds.length
      // Nothing on screen exists any more (cleared elsewhere): nothing to hold.
      const isGone = !isJoined && page.rows.length >= page.total
      if (hold && arrived && rows.value.length && !isGone) {
        pending.value = page
        pendingIds = arrivedIds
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

  const loadMore = async () => {
    const last = rows.value.at(-1)
    if (isLoadingMore.value || !hasMore.value || !last) return
    const id = seq
    isLoadingMore.value = true
    error.value = ''
    try {
      const known = new Set([...rows.value.map((c) => c.id), ...(pending.value ? pendingIds : [])])
      const above = rows.value.length + pendingCount.value
      const { rows: older, isEnd, total: all } = await source.older(above, known)
      // A live refresh put other rows there meanwhile: these may not fit.
      if (id !== seq || rows.value.at(-1)?.id !== last.id) return
      rows.value = [...rows.value, ...older]
      // The waiting chats are not part of what is on screen.
      total.value = isEnd ? rows.value.length : all - pendingCount.value
    } catch (e) {
      if (id === seq) error.value = e instanceof Error ? e.message : String(e)
    } finally {
      isLoadingMore.value = false
    }
  }

  watch([filters, project], load, { immediate: true })

  return { state, error, rows, total, totals, marks, pendingCount, hasMore, isLoadingMore, load, refresh, showPending, loadMore }
}
