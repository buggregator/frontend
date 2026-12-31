import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { putCall, useMcpApi, type McpCall, type McpRun, type McpRunInfo, type McpStatus } from '@/entities/mcp'
import { ApiError } from '@/shared/lib/api-request'
import { oneAtATime } from '@/shared/lib/one-at-a-time'
import type { McpFilters } from './use-mcp-query'

export const PAGE_SIZE = 20
const MAX_PAGE = 100

// empty: no call ever came. off: the module is switched off.
// unsupported: an older server.
export type McpRunsState = 'loading' | 'ready' | 'empty' | 'off' | 'unsupported' | 'error'

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** The runs with their calls, kept up to date by `put` and `refresh`. */
export const useMcpRuns = (filters: Ref<McpFilters>, project: Ref<string | undefined>) => {
  const api = useMcpApi()

  const state = ref<McpRunsState>('loading')
  const error = ref('')
  const status = shallowRef<McpStatus | null>(null)
  const runs = shallowRef<McpRun[]>([])
  const next = ref('')
  const isLoadingMore = ref(false)
  // The run whose other calls are on their way.
  const loadingRun = ref('')
  let seq = 0
  // Came live while the list was being read: the answer may be older.
  let arrived: [McpCall, McpRunInfo][] | null = null

  const query = () => ({ ...filters.value, project: project.value })
  const isNarrowed = () => Object.values(filters.value).some(Boolean)

  // As many as are on screen, and what the server says about itself.
  const read = async (count: number) => {
    const statusNow = await api.status()
    if (statusNow.enabled === false) return { status: statusNow, runs: [], next: '' }
    let rows: McpRun[] = []
    let before = ''
    do {
      const limit = Math.min(MAX_PAGE, Math.max(PAGE_SIZE, count - rows.length))
      const page = await api.runs({ ...query(), limit, before })
      rows = [...rows, ...page.data]
      before = page.next
    } while (before && rows.length < count)
    return { status: statusNow, runs: rows, next: before }
  }
  const stateOf = (now: McpStatus): McpRunsState => {
    if (now.enabled === false) return 'off'
    return runs.value.length || isNarrowed() || now.last_call_at ? 'ready' : 'empty'
  }

  const update = async (count: number, id: number) => {
    arrived = []
    try {
      const answer = await read(count)
      if (id !== seq) return
      // Of a filtered list only the server knows what fits.
      const late = isNarrowed() ? [] : (arrived ?? [])
      runs.value = late.reduce((list, [call, run]) => putCall(list, call, run), answer.runs)
      next.value = answer.next
      status.value = answer.status
      state.value = stateOf(answer.status)
      error.value = ''
    } finally {
      if (id === seq) arrived = null
    }
  }

  const load = async () => {
    const id = ++seq
    state.value = 'loading'
    error.value = ''
    isLoadingMore.value = false
    loadingRun.value = ''
    try {
      await update(PAGE_SIZE, id)
    } catch (e) {
      if (id !== seq) return
      error.value = messageOf(e)
      state.value = e instanceof ApiError && e.unsupported ? 'unsupported' : 'error'
    }
  }

  const refresh = oneAtATime(async () => {
    if (state.value === 'loading') return
    try {
      await update(runs.value.length, seq)
    } catch {
      // The next notice tries again; what is on screen stays.
    }
  })

  const put = (call: McpCall, run: McpRunInfo) => {
    if (isNarrowed() || state.value === 'empty') return void refresh()
    arrived?.push([call, run])
    if (state.value === 'ready') runs.value = putCall(runs.value, call, run)
  }

  const loadMore = async () => {
    if (isLoadingMore.value || !next.value) return
    const id = seq
    isLoadingMore.value = true
    error.value = ''
    try {
      const page = await api.runs({ ...query(), limit: PAGE_SIZE, before: next.value })
      if (id !== seq) return
      const known = new Set(runs.value.map((r) => r.id))
      runs.value = [...runs.value, ...page.data.filter((r) => !known.has(r.id))]
      next.value = page.next
    } catch (e) {
      if (id === seq) error.value = messageOf(e)
    } finally {
      if (id === seq) isLoadingMore.value = false
    }
  }

  // The list holds the newest calls of a run; all the others at once.
  const loadCalls = async (runId: string) => {
    if (loadingRun.value) return
    const id = seq
    loadingRun.value = runId
    error.value = ''
    try {
      let calls: McpCall[] = []
      let before = ''
      do {
        const page = await api.calls({ ...query(), run: runId, limit: MAX_PAGE, before })
        calls = [...calls, ...page.data]
        before = page.next
      } while (before && id === seq)
      if (id !== seq) return
      runs.value = runs.value.map((r) => (r.id === runId ? { ...r, calls, calls_more: 0 } : r))
    } catch (e) {
      if (id === seq) error.value = messageOf(e)
    } finally {
      if (id === seq) loadingRun.value = ''
    }
  }

  watch([() => JSON.stringify(filters.value), project], load, { immediate: true })

  return { state, error, status, runs, hasMore: computed(() => !!next.value), isLoadingMore, loadingRun, load, refresh, put, loadMore, loadCalls }
}
