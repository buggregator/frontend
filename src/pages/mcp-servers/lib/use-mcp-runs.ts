import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { putCall, useMcpApi, type McpCall, type McpPage, type McpRun, type McpRunInfo, type McpStatus } from '@/entities/mcp'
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
export const useMcpRuns = (
  filters: Ref<McpFilters>,
  project: Ref<string | undefined>,
  // calls: '0' for the runs alone.
  extra: { calls?: '0' } = {}
) => {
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
  // «Read again» came while the first answer was on its way.
  let isStale = false
  // The person asked for older runs, or for all calls of one: an answer on its
  // way does not know of it.
  let grown = 0
  const unfolded = new Set<string>()
  // Answers put on screen: one that asked before the last of them is older.
  let landed = 0

  // What came live during a reading, for its answer may be older.
  type Notice = [McpCall, McpRunInfo]
  const listening = new Set<Notice[]>()
  const withLate = async <T>(reading: (late: Notice[]) => Promise<T>) => {
    const late: Notice[] = []
    listening.add(late)
    try {
      return await reading(late)
    } finally {
      listening.delete(late)
    }
  }
  const putAll = (list: McpRun[], late: Notice[]) =>
    // Of a filtered list only the server knows what fits.
    isNarrowed() ? list : late.reduce((all, [call, run]) => putCall(all, call, run), list)

  const query = () => ({ ...filters.value, project: project.value })
  const isNarrowed = () => Object.values(filters.value).some(Boolean)

  const readCalls = async (runId: string, id: number) => {
    let calls: McpCall[] = []
    let before = ''
    do {
      const page = await api.calls({ ...query(), run: runId, limit: MAX_PAGE, before })
      calls = [...calls, ...page.data]
      before = page.next
    } while (before && id === seq)
    return calls
  }
  const withAllCalls = async (run: McpRun, id: number): Promise<McpRun> =>
    unfolded.has(run.id) && run.calls_more ? { ...run, calls: await readCalls(run.id, id), calls_more: 0 } : run

  // As many as are on screen, and what the server says about itself.
  const read = async (count: number) => {
    const statusNow = await api.status()
    if (statusNow.enabled === false) return { status: statusNow, runs: [], next: '' }
    let rows: McpRun[] = []
    let before = ''
    do {
      const limit = Math.min(MAX_PAGE, Math.max(PAGE_SIZE, count - rows.length))
      const page = await api.runs({ ...query(), ...extra, limit, before })
      rows = [...rows, ...page.data]
      before = page.next
    } while (before && rows.length < count)
    return { status: statusNow, runs: rows, next: before }
  }
  const stateOf = (now: McpStatus): McpRunsState => {
    if (now.enabled === false) return 'off'
    return runs.value.length || isNarrowed() || now.last_call_at || now.person_calls ? 'ready' : 'empty'
  }

  const update = (count: () => number, id: number) =>
    withLate(async (late) => {
      let before: number
      let answer: Awaited<ReturnType<typeof read>>
      do {
        before = grown
        answer = await read(count())
        answer.runs = await Promise.all(answer.runs.map((run) => withAllCalls(run, id)))
      } while (id === seq && before !== grown)
      if (id !== seq) return
      runs.value = putAll(answer.runs, late)
      landed += 1
      next.value = answer.next
      status.value = answer.status
      state.value = stateOf(answer.status)
      error.value = ''
    })

  const load = async () => {
    const id = ++seq
    state.value = 'loading'
    error.value = ''
    isLoadingMore.value = false
    loadingRun.value = ''
    isStale = false
    unfolded.clear()
    try {
      await update(() => PAGE_SIZE, id)
    } catch (e) {
      if (id !== seq) return
      error.value = messageOf(e)
      state.value = e instanceof ApiError && e.unsupported ? 'unsupported' : 'error'
    }
    if (id === seq && isStale) refresh()
  }

  const refresh = oneAtATime(async () => {
    if (state.value === 'loading') {
      isStale = true
      return
    }
    try {
      await update(() => runs.value.length, seq)
    } catch {
      // The next notice tries again; what is on screen stays.
    }
  })

  const put = (call: McpCall, run: McpRunInfo) => {
    if (isNarrowed() || state.value === 'empty') return void refresh()
    listening.forEach((late) => late.push([call, run]))
    if (state.value === 'ready') runs.value = putCall(runs.value, call, run)
  }

  const loadMore = async () => {
    if (isLoadingMore.value || !next.value) return
    const id = seq
    isLoadingMore.value = true
    error.value = ''
    try {
      let from: string
      let page: McpPage<McpRun>
      do {
        from = next.value
        page = await api.runs({ ...query(), ...extra, limit: PAGE_SIZE, before: from })
        // A refresh moved the end of the list meanwhile: from there again.
      } while (id === seq && next.value && next.value !== from)
      if (id !== seq) return
      const known = new Set(runs.value.map((r) => r.id))
      runs.value = [...runs.value, ...page.data.filter((r) => !known.has(r.id))]
      next.value = page.next
      grown += 1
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
    const landedBefore = landed
    loadingRun.value = runId
    error.value = ''
    try {
      await withLate(async (late) => {
        const calls = await readCalls(runId, id)
        if (id !== seq) return
        unfolded.add(runId)
        grown += 1
        const list = runs.value.map((r) => (r.id === runId ? { ...r, calls, calls_more: 0 } : r))
        runs.value = putAll(list, late.filter(([, run]) => run.id === runId))
      })
      // A refresh came in between, its newer calls are gone now: read them again.
      if (id === seq && landed !== landedBefore) refresh()
    } catch (e) {
      if (id === seq) error.value = messageOf(e)
    } finally {
      if (id === seq) loadingRun.value = ''
    }
  }

  watch([() => JSON.stringify(filters.value), project], load, { immediate: true })

  return { state, error, status, runs, hasMore: computed(() => !!next.value), isLoadingMore, loadingRun, load, refresh, put, loadMore, loadCalls }
}
