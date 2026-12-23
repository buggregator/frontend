import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import type { GenAIQuery, GenAIStats } from '@/entities/genai'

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
  { value: '15m', label: '15m' },
  { value: '1h', label: '1h' },
  { value: '24h', label: '24h' },
  { value: '7d', label: '7d' },
  { value: 'all', label: 'All' }
]
const DEFAULT_WINDOW = '24h'

// The filters «Add filter» offers and the chips show, in this order.
export const LLM_FIELDS = [
  { key: 'provider', label: 'Provider', sentBy: 'openai, anthropic, gemini, ollama…' },
  { key: 'model', label: 'Model', sentBy: 'The one asked for or the one that answered' },
  { key: 'source', label: 'Source', sentBy: 'The HTTP proxy or a span', closed: true },
  { key: 'service', label: 'Service', sentBy: 'Known from spans: type its name' },
  { key: 'errors', label: 'Errors', sentBy: 'Failed calls', closed: true },
  { key: 'tools', label: 'Tool calls', sentBy: 'Answers that call a tool', closed: true },
  { key: 'trace', label: 'Trace', sentBy: 'Paste a trace id' },
  { key: 'conversation', label: 'Conversation', sentBy: 'Paste a conversation id' }
] as const
type FieldKey = (typeof LLM_FIELDS)[number]['key']

// Fields with a fixed set of values.
const VALUES: Partial<Record<string, string[]>> = {
  window: LLM_WINDOWS.map((w) => w.value),
  source: ['proxy', 'span'],
  errors: ['yes', 'no'],
  tools: ['yes', 'no']
}

const KEYS = ['window', 'q', ...LLM_FIELDS.map((f) => f.key)] as (keyof LlmFilters)[]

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

export const chipsOf = (filters: LlmFilters) =>
  LLM_FIELDS.filter((f) => filters[f.key]).map((f) => ({
    id: f.key as string,
    name: f.label as string,
    value: filters[f.key] as string
  }))

const isField = (key: string): key is FieldKey => LLM_FIELDS.some((f) => f.key === key)

export const withoutChip = (id: string): Partial<LlmFilters> => (isField(id) ? { [id]: '' } : {})

export const patchOf = ({ key, value }: { key: string; value: string }): Partial<LlmFilters> =>
  isField(key) && known(key, value) ? { [key]: value } : {}

export const NO_FILTERS: Partial<LlmFilters> = {
  q: '',
  ...Object.fromEntries(LLM_FIELDS.map((f) => [f.key, '']))
}

export const isNarrowed = (filters: LlmFilters) => !!filters.q || chipsOf(filters).length > 0

type FacetValue = { value: string; count?: number }

// The values «Add filter» offers: what the period has, from its totals.
export const facetsOf = ({ total, models }: GenAIStats): Record<string, FacetValue[]> => {
  const sum = (key: 'provider' | 'model') => {
    const counts = new Map<string, number>()
    for (const m of models) counts.set(m[key], (counts.get(m[key]) ?? 0) + m.calls)
    return [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count)
  }
  return {
    provider: sum('provider'),
    model: sum('model'),
    source: [{ value: 'proxy' }, { value: 'span' }],
    errors: [
      { value: 'yes', count: total.errors },
      { value: 'no', count: total.calls - total.errors }
    ],
    tools: [{ value: 'yes' }, { value: 'no' }]
  }
}
