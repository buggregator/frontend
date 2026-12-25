import { reactive, watch } from 'vue'
import type { BarFilter, FilterState } from '@/shared/ui/fields/filter-bar'

// What each Sentry tab shows, set from the filter bar above the tab's page and
// read by the page (#5980). One state for the whole app, kept in this browser.
// The view keys and the order are set beside the bar's filters (#6543), not by them.
export type SentryTab = 'exceptions' | 'traces' | 'logs' | 'metrics' | 'feedback' | 'crons' | 'queues'

export type SentryFilterState = {
  exceptionsView: string
  exceptionsLevel: string
  // Of the groups; the timeline is the feed.
  exceptionsSort: string
  tracesView: string
  logsLevel: string
  // Traces and logs: Sentry SDK, OpenTelemetry or both (#6523). One choice for both tabs.
  source: string
}
type Key = keyof SentryFilterState

const DEFAULTS: SentryFilterState = {
  exceptionsView: 'timeline',
  exceptionsLevel: '',
  exceptionsSort: 'recent',
  tracesView: 'list',
  logsLevel: '',
  source: ''
}

// The two view keys predate the header and keep their names and values.
const STORAGE: Record<Key, string> = {
  exceptionsView: 'sentry_exceptions_view_mode',
  exceptionsLevel: 'sentry_exceptions_level',
  exceptionsSort: 'sentry_exceptions_sort',
  tracesView: 'sentry_traces_view_mode',
  logsLevel: 'sentry_logs_level',
  source: 'sentry_source'
}

const ALLOWED: Partial<Record<Key, string[]>> = {
  exceptionsView: ['timeline', 'grouped'],
  exceptionsSort: ['recent', 'count'],
  tracesView: ['list', 'map'],
  source: ['', 'sentry', 'otel']
}

const LEVELS = [
  { value: 'fatal', label: 'Fatal' },
  { value: 'error', label: 'Error' },
  { value: 'warning', label: 'Warning' },
  { value: 'info', label: 'Info' },
  { value: 'debug', label: 'Debug' }
]
const LEVEL = { label: 'Level', testPrefix: 'sentry-level-', options: LEVELS }
const SOURCE = {
  key: 'source' as const,
  label: 'Source',
  testPrefix: 'sentry-source-',
  options: [
    { value: 'sentry', label: 'Sentry SDK' },
    { value: 'otel', label: 'OpenTelemetry' }
  ]
}
type SentryFilter = Pick<BarFilter, 'label' | 'options' | 'testPrefix'> & { key: Key }

// The other tabs have none, or keep them on their page, in the URL.
const TAB_FILTERS: Partial<Record<SentryTab, SentryFilter[]>> = {
  exceptions: [{ key: 'exceptionsLevel', ...LEVEL }],
  traces: [SOURCE],
  logs: [
    SOURCE,
    {
      key: 'logsLevel',
      ...LEVEL,
      // Sentry logs say «warn».
      options: LEVELS.map((l) => (l.value === 'warning' ? { value: 'warn', label: 'Warn' } : l))
    }
  ]
}

const read = (key: Key): string => {
  try {
    const value = window.localStorage.getItem(STORAGE[key])
    if (value === null) return DEFAULTS[key]
    const allowed = ALLOWED[key]
    return allowed && !allowed.includes(value) ? DEFAULTS[key] : value
  } catch {
    return DEFAULTS[key]
  }
}

const write = (key: Key, value: string) => {
  try {
    if (value === DEFAULTS[key] && !ALLOWED[key]) window.localStorage.removeItem(STORAGE[key])
    else window.localStorage.setItem(STORAGE[key], value)
  } catch {
    // Storage blocked: the choice lasts until the page reloads.
  }
}

const load = () =>
  Object.fromEntries((Object.keys(DEFAULTS) as Key[]).map((k) => [k, read(k)])) as SentryFilterState

const state = reactive<SentryFilterState>(load())

for (const key of Object.keys(DEFAULTS) as Key[]) {
  watch(
    () => state[key],
    (value) => write(key, value)
  )
}

// The tab's own filters for its bar; the id is the state key. The server takes
// one value of each. No counts: nobody counts them.
export const sentryBarFilters = (tab: SentryTab): BarFilter[] =>
  (TAB_FILTERS[tab] ?? []).map(({ key, ...filter }) => ({
    ...filter,
    id: key,
    kind: 'source',
    value: state[key] ? [state[key]] : []
  }))

// What the bar changed; keys of other filters are left to their owners.
export const setSentryFilters = (changed: Record<string, FilterState>) => {
  for (const [key, { value }] of Object.entries(changed)) {
    if (key in DEFAULTS) state[key as Key] = value[0] ?? DEFAULTS[key as Key]
  }
}

// For tests: the state as a fresh page would read it.
export const reloadSentryFilters = () => Object.assign(state, load())

// The localStorage keys of these choices (settings sync, #6772).
export const SENTRY_FILTER_STORAGE_KEYS: readonly string[] = Object.values(STORAGE)

export const useSentryFilters = () => state
