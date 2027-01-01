// Values with their unit, for charts of anything: durations and bytes are put
// into the unit that reads best, other units stay as sent. Units come from
// OpenTelemetry (UCUM: «ms», «By», «{request}», «1») and Sentry («millisecond»).

const MS: Record<string, number> = {
  ns: 1e-6,
  nanosecond: 1e-6,
  us: 1e-3,
  µs: 1e-3,
  microsecond: 1e-3,
  ms: 1,
  millisecond: 1,
  s: 1000,
  second: 1000,
  min: 60_000,
  minute: 60_000,
  h: 3_600_000,
  hour: 3_600_000
}

const BYTES: Record<string, number> = {
  By: 1,
  B: 1,
  byte: 1,
  bytes: 1,
  KiBy: 1024,
  kibibyte: 1024,
  MiBy: 1024 ** 2,
  mebibyte: 1024 ** 2,
  GiBy: 1024 ** 3,
  gibibyte: 1024 ** 3
}

const NONE = new Set(['', '1', 'none'])
// Written right after the number: «93.6 MB», «12 %».
const SHORT: Record<string, string> = { '%': '%', percent: '%' }
const isShort = (unit: string) => unit in SHORT || /^[kKMGT]i?B$/.test(unit)

const round = (v: number) => {
  const abs = Math.abs(v)
  if (abs >= 1000) return Math.round(v).toLocaleString('en-US')
  const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : abs >= 1 ? 2 : 3
  return String(Number(v.toFixed(digits)))
}

export const formatNumber = (v: number) => {
  const abs = Math.abs(v)
  if (abs >= 1e9) return `${round(v / 1e9)}B`
  if (abs >= 1e6) return `${round(v / 1e6)}M`
  if (abs >= 1e4) return `${round(v / 1e3)}K`
  // Too small for three digits: 0.00042, not 0.
  if (abs > 0 && abs < 0.001) return String(Number(v.toPrecision(2)))
  return round(v)
}

const formatMs = (ms: number) => {
  const abs = Math.abs(ms)
  if (abs === 0) return '0 ms'
  if (abs < 0.001) return `${round(ms * 1e6)} ns`
  if (abs < 1) return `${round(ms * 1e3)} µs`
  if (abs < 1000) return `${round(ms)} ms`
  if (abs < 120_000) return `${round(ms / 1000)} s`
  if (abs < 7_200_000) return `${round(ms / 60_000)} min`
  return `${round(ms / 3_600_000)} h`
}

const formatBytes = (bytes: number) => {
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let u = 0
  let v = bytes
  while (Math.abs(v) >= 1024 && u < units.length - 1) {
    v /= 1024
    u++
  }
  return `${round(v)} ${units[u]}`
}

// «233 ms», «93.6 MB», «20». A unit that is a word is left to unitWord().
export const formatValue = (v: number | null | undefined, unit = '') => {
  if (v == null || !Number.isFinite(v)) return '—'
  if (unit in MS) return formatMs(v * MS[unit])
  if (unit in BYTES) return formatBytes(v * BYTES[unit])
  if (isShort(unit)) return `${formatNumber(v)} ${SHORT[unit] ?? unit}`
  return formatNumber(v)
}

// The unit as a word beside the number: «requests», «records». Empty for the
// units formatValue already writes.
export const unitWord = (unit: string, count: number | null = 2) => {
  if (NONE.has(unit) || unit in MS || unit in BYTES || isShort(unit)) return ''
  const word = unit.replace(/^\{(.*)\}$/, '$1')
  return count === 1 || !/^[a-z]*[a-rt-z]$/i.test(word) ? word : `${word}s`
}

// Axis ticks are round in the unit people read: bytes in powers of 1024.
export const tickBase = (unit: string, highest: number) => {
  if (!(unit in BYTES)) return 1
  const bytes = Math.abs(highest * BYTES[unit])
  const power = bytes > 0 ? Math.floor(Math.log(bytes) / Math.log(1024)) : 0
  return 1024 ** Math.max(0, power) / BYTES[unit]
}

/** A value of a chart in words: «on», «21.4 ms». */
export const chartValue = (v: number | null | undefined, { unit, words }: { unit: string; words?: [string, string] }) =>
  (words && (v === 0 || v === 1) ? words[v] : formatValue(v, unit))
