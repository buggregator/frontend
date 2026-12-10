import { useDebounceFn } from '@vueuse/core'
import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import type { LogsHistogram } from './log-bars'
import { LOG_SOURCES, insertByTime, logKey, type LogLine } from './log-line'
import { LOGS_PAGE_SIZE, useLogsApi, type LogsFacets } from './logs-api'
import { hasNarrowing, sameFilters, type LogsFilters } from './logs-filters'
import { matchesLog } from './match-log'

export type LogsState = 'loading' | 'ready' | 'error'

// How many of the newest Sentry and OTel lines a live notice fetches.
export const LIVE_PAGE_SIZE = 100

const sum = (counts: Record<string, number> | undefined, only: string[] = []) =>
  Object.entries(counts ?? {})
    .filter(([key]) => !only.length || only.includes(key))
    .reduce((n, [, count]) => n + (Number(count) || 0), 0)

// The lines, counts and chart of the Logs page for the filters and project
// given. A new filter or project loads again (an older reply that lands late
// is dropped); live lines go in by their time and the counts follow them.
export const useLogsData = (
  filters: Ref<LogsFilters>,
  project: Ref<string | undefined>,
  refreshDelay = 1500
) => {
  const api = useLogsApi()

  const state = ref<LogsState>('loading')
  const error = ref('')
  const rows = shallowRef<LogLine[]>([])
  // null: the server has no facets (an older one) or they are not in yet.
  const facets = shallowRef<LogsFacets | null>(null)
  // The window without search and picks: «of N lines».
  const baseFacets = shallowRef<LogsFacets | null>(null)
  const histogram = shallowRef<LogsHistogram | null>(null)
  // false: the project has no log at all (the first-run state).
  const hasAnyLogs = ref(true)
  const hasMore = ref(false)
  const loadingMore = ref(false)
  // When the counts were taken: the chart's window ends here.
  const countedAt = ref(Date.now() / 1000)
  // The list's own total and the live lines added since.
  const listTotal = ref(0)
  const liveAdded = ref(0)

  let seq = 0
  let page = 1

  // Lines that match: the level counts ignore the level pick, so they are
  // summed over the picked levels. Without facets: the list's total.
  const matchCount = computed(() =>
    facets.value?.level
      ? sum(facets.value.level, filters.value.levels)
      : listTotal.value + liveAdded.value
  )
  // All lines of the window; null when the server cannot say.
  const totalCount = computed<number | null>(() => {
    if (!hasNarrowing(filters.value)) return matchCount.value
    return baseFacets.value?.level ? sum(baseFacets.value.level) : null
  })

  const loadCounts = async (f: LogsFilters, mine: () => boolean) => {
    const [fc, base, hist] = await Promise.all([
      api.facets(f),
      hasNarrowing(f) ? api.facets(f, { search: false }) : Promise.resolve(null),
      api.histogram(f)
    ])
    if (!mine()) return
    facets.value = fc
    baseFacets.value = base
    histogram.value = hist
    countedAt.value = Date.now() / 1000
  }

  const describe = (e: unknown) => (e instanceof Error ? e.message : 'Could not load the logs')

  const load = async () => {
    const id = ++seq
    const f = filters.value
    const mine = () => id === seq
    state.value = 'loading'
    error.value = ''
    try {
      // Counts and the chart are extras: their failure never hides the lines.
      const [list] = await Promise.all([api.list(f), loadCounts(f, mine).catch(() => {})])
      if (!mine()) return
      const any = list.rows.length > 0 || hasNarrowing(f) || !!f.trace || (await api.hasAny())
      if (!mine()) return
      hasAnyLogs.value = any
      rows.value = list.rows
      listTotal.value = list.total
      liveAdded.value = 0
      page = 1
      hasMore.value = list.rows.length >= LOGS_PAGE_SIZE
      state.value = 'ready'
    } catch (e) {
      if (!mine()) return
      error.value = describe(e)
      state.value = 'error'
    }
  }

  // The next page. Lines that came in since shift the pages: what repeats is
  // dropped, nothing is skipped.
  const loadMore = async () => {
    if (loadingMore.value || !hasMore.value) return
    const id = seq
    loadingMore.value = true
    try {
      const more = await api.list(filters.value, page + 1)
      if (id !== seq) return
      page += 1
      const known = new Set(rows.value.map(logKey))
      rows.value = [...rows.value, ...more.rows.filter((l) => !known.has(logKey(l)))]
      hasMore.value = more.rows.length >= LOGS_PAGE_SIZE
    } catch (e) {
      error.value = describe(e)
    } finally {
      loadingMore.value = false
    }
  }

  // Counts after live lines: once they stop coming for a moment.
  const refreshCounts = useDebounceFn(
    () => {
      const id = seq
      return loadCounts(filters.value, () => id === seq).catch(() => {})
    },
    refreshDelay,
    { maxWait: refreshDelay * 4 }
  )

  // New lines, oldest first: those that match and are not on screen go in
  // by their time (a Sentry or OTel line fetched later may be older than a
  // Monolog line already shown).
  const addLines = (lines: LogLine[]) => {
    if (state.value !== 'ready' || !lines.length) return
    const known = new Set(rows.value.map(logKey))
    const fresh: LogLine[] = []
    for (const line of lines) {
      const key = logKey(line)
      if (known.has(key) || !matchesLog(line, filters.value)) continue
      known.add(key)
      fresh.push(line)
    }
    if (fresh.length) {
      rows.value = insertByTime(rows.value, fresh)
      liveAdded.value += fresh.length
    }
    hasAnyLogs.value = true
    refreshCounts()
  }

  // Sentry and OTel logs arrive as a notice without the rows: the newest
  // page of them under the filters, minus what is on screen, oldest first.
  // Monolog lines come over the WebSocket and are not asked for here.
  const fetchFresh = async (): Promise<LogLine[]> => {
    if (state.value !== 'ready') return []
    const f = filters.value
    const sources = (f.sources.length ? f.sources : [...LOG_SOURCES]).filter((s) => s !== 'monolog')
    if (!sources.length) return []
    const id = seq
    const { rows: newest } = await api.list(f, 1, { limit: LIVE_PAGE_SIZE, sources })
    if (id !== seq) return []
    const known = new Set(rows.value.map(logKey))
    // With older pages still on the server, a line below the last one shown
    // is an old one, not a new one.
    const floor = hasMore.value ? rows.value.at(-1)?.timestamp : undefined
    return newest.filter((l) => !known.has(logKey(l)) && (!floor || l.timestamp >= floor)).reverse()
  }

  watch(
    [filters, project],
    ([next, nextProject], old) => {
      if (old?.[0] && nextProject === old[1] && sameFilters(next, old[0])) return
      load()
    },
    { immediate: true }
  )

  return {
    state,
    error,
    rows,
    facets,
    histogram,
    hasAnyLogs,
    hasMore,
    loadingMore,
    countedAt,
    matchCount,
    totalCount,
    load,
    loadMore,
    addLines,
    fetchFresh
  }
}
