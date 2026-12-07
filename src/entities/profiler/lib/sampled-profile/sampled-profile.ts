import { computed, inject, provide, type InjectionKey, type Ref } from 'vue'
import type { ProfilerTopFunctions } from '../../types'

// #527: a profile the Sentry SDK sampled (Excimer, every ~10 ms) has wall time
// only. The server sends CPU and memory as 0, so they are hidden, and the
// call count is the number of samples.

export const isSampledProfile = (payload: unknown): boolean =>
  typeof payload === 'object' && payload !== null && (payload as { sampled?: unknown }).sampled === true

// wt, excl_wt, p_wt, ct… stay; cpu, mu, pmu and their excl_/p_/d_ forms go.
export const isWallTimeMetric = (key: string): boolean => !/(^|_)(cpu|mu|pmu)$/.test(key)

type Column = ProfilerTopFunctions['schema'][number]

export const sampledColumns = (schema: Column[]): Column[] =>
  schema
    .filter((col) => isWallTimeMetric(col.key) && col.values.every((v) => isWallTimeMetric(v.key)))
    .map((col) => (col.key === 'ct' ? { ...col, label: 'Samples' } : col))

// «120 samples, one every 10.1 ms»
export const samplingNote = (payload: { samples?: unknown; period_ns?: unknown }): string => {
  const { samples, period_ns: period } = payload
  if (typeof samples !== 'number' || typeof period !== 'number' || period <= 0) return ''
  const ms = Math.round(period / 100_000) / 10
  return `${samples} sample${samples === 1 ? '' : 's'}, one every ${ms} ms`
}

// The profiler page and the feed card tell their views whether the profile is sampled.
const KEY: InjectionKey<Ref<boolean>> = Symbol('sampled-profile')

export const provideSampledProfile = (sampled: Ref<boolean>) => provide(KEY, sampled)

export const useSampledProfile = (): Ref<boolean> => inject(KEY, computed(() => false))
