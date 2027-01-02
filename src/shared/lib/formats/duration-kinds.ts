import { formatDuration } from './format-duration'

// The ways a duration is written beside the one of most pages («compact»,
// `durationText`). They say the same number differently: 1230 ms is «1.2 s»,
// «1.23 s». They stand here side by side until one rule is chosen.

/** «340 ms», «8.4 s», «4 min 12 s»: what most pages show. */
export const durationText = (ms: number): string => formatDuration(ms, { unit: 'ms', style: 'compact' })

/** Two digits under ten seconds: «1.23 s», «12.3 s». Calls of models are compared by it. */
export const fineDuration = (ms: number): string => {
  if (ms < 1000) return `${Math.round(ms)} ms`
  return ms < 60_000 ? `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s` : durationText(ms)
}

/** Never minutes: «1.9 s», «75 s». */
export const secondsDuration = (ms: number): string =>
  ms >= 1000 ? `${(ms / 1000).toFixed(ms >= 10_000 ? 0 : 1)} s` : `${Math.round(ms)} ms`

/** A tenth of a millisecond under ten: «0.4 ms», «8.3 ms», «12 ms». */
export const spanDuration = (ms: number): string =>
  ms >= 10 ? durationText(ms) : `${Math.round(ms * 10) / 10} ms`

/** Three digits that count: «0.07 ms», «80.8 ms», «111 ms», «1.23 s». */
export const exactDuration = (ms: number): string => {
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`
  return `${Number(ms.toFixed(ms >= 100 ? 0 : ms >= 10 ? 1 : 2))} ms`
}

/** Two runs are compared by it, a second keeps its milliseconds: «0.07 ms», «1.234 s». */
export const measuredDuration = (ms: number): string => {
  if (ms > 0 && ms < 1) return `${ms.toFixed(2)} ms`
  return ms >= 1000 && ms < 60_000 ? `${+(ms / 1000).toFixed(3)} s` : durationText(ms)
}

/** From seconds with microseconds in them: «12.5 µs», «3.1 ms», «1.23 s», «12.3 s». */
export const functionDuration = (seconds: number): string => {
  if (seconds <= 0) return '0 ms'
  if (seconds < 0.001) return `${Number((seconds * 1e6).toFixed(1))} µs`
  if (seconds < 1) return `${Number((seconds * 1e3).toFixed(1))} ms`
  return `${seconds.toFixed(seconds < 10 ? 2 : 1)} s`
}

/** A time a person set, nothing rounded: «300 ms», «1.5 s». */
export const setDuration = (ms: number): string => (ms >= 1000 ? `${ms / 1000} s` : `${ms} ms`)

/** One digit after the point, or the first one that is not zero: «242.6», «0.03». */
export const shortNumber = (value: number): string => {
  const abs = Math.abs(value)
  if (!abs) return '0'
  return String(abs >= 0.1 ? Math.round(abs * 10) / 10 : Number(abs.toPrecision(1)))
}

/** Costs of a profile: «242.6 ms», «0.03 ms», «1.23 s». */
export const costDuration = (ms: number): string =>
  ms < 1000 ? `${shortNumber(ms)} ms` : `${(ms / 1000).toFixed(2)} s`
