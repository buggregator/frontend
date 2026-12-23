import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import type { GenAIQuery, GenAIStats } from '@/entities/genai'
import type { BarFilter, FilterState } from '@/shared/ui/fields/filter-bar'

// What the LLM calls page shows, kept in its URL so a view can be shared.
type YesNo = '' | 'yes' | 'no'
export type LlmFilters = {
  window: string
  q: string
  provider: string
  model: string
  source: string
  service: string
  errors: YesNo
  tools: YesNo
  // One run: a trace or a conversation.
  trace: string
  conversation: string
}

export const LLM_WINDOWS = [
  { value: '15m', label: 'Last 15 minutes' },
  { value: '1h', label: 'Last hour' },
  { value: '24h', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: 'all', label: 'All time' }
]
const DEFAULT_WINDOW = '24h'

const FIELD_KEYS = [
  'provider',
  'model',
  'source',
  'service',
  'errors',
  'tools',
  'trace',
  'conversation'
] as const
type FieldKey = (typeof FIELD_KEYS)[number]

// Fields with a fixed set of values.
const VALUES: Partial<Record<string, string[]>> = {
  window: LLM_WINDOWS.map((w) => w.value),
  source: ['proxy', 'span'],
  errors: ['yes', 'no'],
  tools: ['yes', 'no']
}

const KEYS = ['window', 'q', ...FIELD_KEYS] as (keyof LlmFilters)[]

const one = (value: LocationQuery[string] | undefined) => {
  const v = Array.isArray(value) ? value[0] : value
  return typeof v === 'string' ? v.trim() : ''
}
const known = (key: string, value: string) => (VALUES[key]?.includes(value) ?? true ? value : '')

export const parseLlmQuery = (query: LocationQuery): LlmFilters => {
  const filters = Object.fromEntries(KEYS.map((key) => [key, known(key, one(query[key]))]))
  return { ...filters, window: filters.window || DEFAULT_WINDOW } as LlmFilters
}

export const toLlmQuery = (filters: LlmFilters): LocationQueryRaw =>
  Object.fromEntries(
    KEYS.filter((key) => filters[key] && !(key === 'window' && filters[key] === DEFAULT_WINDOW)).map(
      (key) => [key, filters[key]]
    )
  )

// The query without this page's filters: what else is in the URL stays.
export const withoutLlmQuery = (query: LocationQuery): LocationQuery =>
  Object.fromEntries(Object.entries(query).filter(([key]) => !(KEYS as string[]).includes(key)))

const flag = (value: YesNo) => (value ? (value === 'yes' ? 'true' : 'false') : '')

export const toApiQuery = (f: LlmFilters, project: string | undefined): GenAIQuery => ({
  window: f.window,
  project,
  provider: f.provider,
  model: f.model,
  source: f.source,
  service: f.service,
  trace_id: f.trace,
  conversation_id: f.conversation,
  has_error: flag(f.errors),
  has_tool_calls: flag(f.tools),
  q: f.q
})

export const NO_FILTERS: Partial<LlmFilters> = {
  q: '',
  ...Object.fromEntries(FIELD_KEYS.map((key) => [key, '']))
}

export const isNarrowed = (filters: LlmFilters) => !!filters.q || FIELD_KEYS.some((key) => filters[key])

type Count = { value: string; count: number }

// The values the period has, from its totals.
const countsOf = (stats: GenAIStats | null, key: 'provider' | 'model'): Count[] => {
  const counts = new Map<string, number>()
  for (const m of stats?.models ?? []) counts.set(m[key], (counts.get(m[key]) ?? 0) + m.calls)
  return [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count)
}

// The page's filters for its bar. No number where the totals have none.
export const barFiltersOf = (filters: LlmFilters, stats: GenAIStats | null): BarFilter[] => {
  const field = (id: FieldKey, label: string, rest: Omit<BarFilter, 'id' | 'label' | 'value'>) => ({
    id,
    label,
    value: filters[id] ? [filters[id]] : [],
    ...rest
  })
  const typed = { kind: 'multi', single: true, canType: true } as const
  const status = stats ? 'ready' : 'loading'
  const total = stats?.total
  return [
    // «Without errors» only from an older link: the bar offers one button.
    field('errors', 'Status', {
      kind: 'choice',
      options: [
        { value: 'yes', label: 'With errors', count: total?.errors },
        ...(filters.errors === 'no' ? [{ value: 'no', label: 'Without errors' }] : [])
      ]
    }),
    field('provider', 'Provider', { ...typed, status, options: countsOf(stats, 'provider') }),
    field('model', 'Model', { ...typed, status, options: countsOf(stats, 'model') }),
    field('service', 'Service', { ...typed, options: [] }),
    field('source', 'Source', {
      kind: 'select',
      rare: true,
      options: [
        { value: 'proxy', label: 'HTTP proxy' },
        { value: 'span', label: 'Span' }
      ]
    }),
    field('tools', 'Tool calls', {
      kind: 'select',
      rare: true,
      options: [
        { value: 'yes', label: 'With tool calls' },
        { value: 'no', label: 'Without tool calls' }
      ]
    }),
    field('trace', 'Trace', { ...typed, rare: true, hint: 'paste its id', options: [] }),
    field('conversation', 'Conversation', { ...typed, rare: true, hint: 'paste its id', options: [] })
  ]
}

const isField = (key: string): key is FieldKey => (FIELD_KEYS as readonly string[]).includes(key)

// A change of the bar as a change of the page's filters.
export const patchOf = (changed: Record<string, FilterState>): Partial<LlmFilters> =>
  Object.fromEntries(
    Object.entries(changed)
      .filter(([key]) => isField(key))
      .map(([key, { value }]) => [key, known(key, value.at(-1) ?? '')])
  )
