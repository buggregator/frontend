import { computed, inject, provide, type InjectionKey, type Ref } from 'vue'
import type { ProfilerTopFunctions } from '../../types'

// #421: profiles come from many formats (XHProf, SPX, Speedscope/Excimer,
// phpspy, pprof, Sentry…) and measure different things. The payload says
// what: every field is optional, and a payload without them looks as an
// XHProf profile always did.

export const PROFILE_METRICS = ['wt', 'cpu', 'mu', 'pmu'] as const
export type ProfileMetric = typeof PROFILE_METRICS[number]

export type ProfileTraits = {
  // `ct` counts samples, not calls.
  sampled: boolean
  // What was measured, the first one is what the views open on. Empty: the
  // profile measures only its counts (frontend#429).
  metrics: ProfileMetric[]
  // What `ct` counts: «Calls», «Samples», «Alloc objects»…
  countLabel: string
  // Where the profile came from: `source`, else the format in `type`.
  source: string
  // The file a profile was read from.
  filename: string
}

const isMetric = (v: unknown): v is ProfileMetric => PROFILE_METRICS.includes(v as ProfileMetric)

const SOURCE_NAMES: Record<string, string> = { sentry: 'Sentry' }
const FORMAT_NAMES: Record<string, string> = { Phpspy: 'phpspy', Pprof: 'pprof', Collapsed: 'collapsed stacks' }

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

const measuredMetrics = (p: Record<string, unknown>, sampled: boolean): ProfileMetric[] => {
  // frontend#429: an empty list sent on purpose says «only counts»; a missing one falls back.
  if (Array.isArray(p.metrics) && p.metrics.length === 0) return []
  if (Array.isArray(p.metrics)) {
    const listed = [...new Set(p.metrics.filter(isMetric))]
    if (listed.length) return listed
  }
  const peaks = (p.peaks ?? {}) as Record<string, unknown>
  const nonZero = PROFILE_METRICS.filter((k) => Number(peaks[k]) > 0)
  if (nonZero.length) return nonZero
  return sampled ? ['wt'] : [...PROFILE_METRICS]
}

const countLabelOf = (countType: string, sampled: boolean): string => {
  if (!countType) return sampled ? 'Samples' : 'Calls'
  const words = countType.replace(/[_-]+/g, ' ').trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export const profileTraits = (payload: unknown): ProfileTraits => {
  const p = (typeof payload === 'object' && payload !== null ? payload : {}) as Record<string, unknown>
  const sampled = p.sampled === true
  const source = text(p.source)
  const format = text(p.type)
  return {
    sampled,
    metrics: measuredMetrics(p, sampled),
    countLabel: countLabelOf(text(p.count_type), sampled),
    source: source ? (SOURCE_NAMES[source.toLowerCase()] ?? source) : (FORMAT_NAMES[format] ?? format),
    filename: text(p.filename),
  }
}

// What the call graph and the flame chart open on: the first measured metric,
// else the count (a counts-only profile, frontend#429).
export const openingMetric = (traits: ProfileTraits): ProfileMetric | 'ct' => traits.metrics[0] ?? 'ct'

// The metric a key of a cost belongs to: wt, excl_wt, p_wt, d_wt → wt; ct → ct.
const metricOfKey = (key: string): string => key.match(/(?:^|_)(wt|cpu|mu|pmu|ct)$/)?.[1] ?? ''

export const isMeasuredKey = (key: string, traits: ProfileTraits): boolean => {
  const metric = metricOfKey(key)
  return !isMetric(metric) || traits.metrics.includes(metric)
}

type Column = ProfilerTopFunctions['schema'][number]

// Top functions: only the measured columns; `ct` named by what it counts
// when that is not calls (the server's own label stays for calls).
export const measuredColumns = (schema: Column[], traits: ProfileTraits): Column[] =>
  schema
    .filter((col) => isMeasuredKey(col.key, traits) && col.values.every((v) => isMeasuredKey(v.key, traits)))
    .map((col) => (col.key === 'ct' && traits.countLabel !== 'Calls' ? { ...col, label: traits.countLabel } : col))

// «120 samples, one every 10.1 ms»
export const samplingNote = (payload: { samples?: unknown; period_ns?: unknown }): string => {
  const { samples, period_ns: period } = payload
  if (typeof samples !== 'number') return ''
  const count = `${samples} sample${samples === 1 ? '' : 's'}`
  if (typeof period !== 'number' || period <= 0) return count
  const ms = Math.round(period / 100_000) / 10
  return `${count}, one every ${ms} ms`
}

const METRIC_NAMES: Record<ProfileMetric, string> = { wt: 'wall time', cpu: 'CPU', mu: 'memory', pmu: 'peak memory' }

const metricsPhrase = (metrics: ProfileMetric[]): string => {
  if (!metrics.length || metrics.length >= PROFILE_METRICS.length) return ''
  const names = metrics.map((m) => METRIC_NAMES[m])
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
  return `${list} only`
}

// The line over the profile: «Sampled by Sentry · wall time only · 120 samples…».
// Null when there is nothing to say (an XHProf profile of an old payload).
export const profileNote = (
  traits: ProfileTraits,
  payload: { samples?: unknown; period_ns?: unknown },
): { lead: string; details: string[] } | null => {
  const sourceInLead = traits.sampled ? Boolean(text((payload as { source?: unknown }).source)) : Boolean(traits.source)
  const lead = traits.sampled
    ? (sourceInLead ? `Sampled by ${traits.source}` : 'Sampled profile')
    : traits.source
  const details = [
    sourceInLead ? '' : traits.source,
    metricsPhrase(traits.metrics),
    traits.sampled ? samplingNote(payload) : '',
    traits.filename ? `file ${traits.filename}` : '',
  ].filter(Boolean)
  if (!lead) {
    if (!details.length) return null
    return { lead: details[0], details: details.slice(1) }
  }
  return { lead, details }
}

// The profiler page and the feed card tell their views what the profile measures.
const KEY: InjectionKey<Ref<ProfileTraits>> = Symbol('profile-traits')
const DEFAULT = profileTraits({})

export const provideProfileTraits = (traits: Ref<ProfileTraits>) => provide(KEY, traits)

export const useProfileTraits = (): Ref<ProfileTraits> => inject(KEY, computed(() => DEFAULT))
