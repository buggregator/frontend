import type { ChartDomain, TimeChartData } from './types'

const known = (values: (number | null)[]) => values.filter((v): v is number => v != null)

// The lowest and highest value drawn; bars stand on each other, so a step
// counts as their sum. null: nothing to draw.
export const valueRange = (data: TimeChartData): { low: number; high: number } | null => {
  const values: number[] = []
  if (data.kind === 'bar') {
    for (let i = 0; i < data.steps; i++) {
      const step = known(data.series.map((s) => s.points[i]))
      if (step.length) values.push(step.reduce((a, b) => a + b, 0))
    }
  } else {
    for (const s of data.series) values.push(...known(s.points))
  }
  if (data.band) values.push(...known(data.band.low), ...known(data.band.high))
  for (const m of data.markers ?? []) values.push(m.value)
  if (!values.length) return null
  let low = values[0]
  let high = values[0]
  for (const v of values) {
    if (v < low) low = v
    if (v > high) high = v
  }
  return { low, high }
}

// Round ticks that cover low…high: about `count` gaps of 1, 2 or 5 × 10ⁿ.
export const valueTicks = (low: number, high: number, count: number, base = 1): number[] => {
  const lo = low / base
  const hi = high <= low ? lo + (Math.abs(lo) || 1) : high / base
  const raw = (hi - lo) / count
  const power = 10 ** Math.floor(Math.log10(raw))
  const f = raw / power
  const gap = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * power
  const first = Math.floor(lo / gap + 1e-9)
  const last = Math.ceil(hi / gap - 1e-9)
  return Array.from({ length: last - first + 1 }, (_, i) =>
    Number(((first + i) * gap * base).toPrecision(12))
  )
}

export const axisTicks = (data: TimeChartData, count: number, base = 1): number[] => {
  if (data.words) return [0, 1]
  const range = valueRange(data)
  if (!range) return [0, base]
  const low = data.fromZero ? Math.min(0, range.low) : range.low
  // All zeros: a line on the axis, with room above it.
  return valueTicks(low, range.high === 0 && low === 0 ? base : range.high, count, base)
}

const MINUTE = 60
const HOUR = 3600
const DAY = 86400
const TIME_GAPS = [
  1, 5, 15, 30, MINUTE, 5 * MINUTE, 10 * MINUTE, 15 * MINUTE, 30 * MINUTE, HOUR, 2 * HOUR,
  3 * HOUR, 6 * HOUR, 12 * HOUR, DAY, 2 * DAY, 7 * DAY, 14 * DAY, 30 * DAY, 90 * DAY, 365 * DAY
]

// Round local times inside the domain, at least `room` pixels apart.
export const timeTicks = ({ from, to }: ChartDomain, width: number, room = 62) => {
  const span = to - from
  if (span <= 0 || width <= 0) return { gap: MINUTE, ticks: [] as number[] }
  const gap =
    TIME_GAPS.find((g) => (g / span) * width >= room) ?? TIME_GAPS[TIME_GAPS.length - 1]
  const zone = -new Date(from * 1000).getTimezoneOffset() * 60
  const ticks: number[] = []
  for (let t = Math.ceil((from + zone) / gap) * gap - zone; t <= to; t += gap) ticks.push(t)
  return { gap, ticks }
}

const pad = (n: number) => String(n).padStart(2, '0')

export const clockText = (t: number, seconds = false) => {
  const d = new Date(t * 1000)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}${seconds ? `:${pad(d.getSeconds())}` : ''}`
}
export const dayText = (t: number) =>
  new Date(t * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

export const tickText = (t: number, gap: number) => {
  if (gap >= DAY) return dayText(t)
  // Midnight on a chart of several days says which day begins.
  return gap >= 3 * HOUR && clockText(t) === '00:00' ? dayText(t) : clockText(t, gap < MINUTE)
}

// «15:48 – 15:49»; with the day when the step is not of today.
export const stepText = (from: number, step: number, now = Date.now() / 1000) => {
  if (step >= DAY) return `${dayText(from)} – ${dayText(from + step)}`
  const seconds = step < MINUTE
  const day = dayText(from) === dayText(now) ? '' : `${dayText(from)}, `
  return `${day}${clockText(from, seconds)} – ${clockText(from + step, seconds)}`
}

/** The step with a value next to `i`, on the way `by`: 0 is the nearest of both ways; -1 when there is none. */
export const filledStep = ({ series, steps }: TimeChartData, i: number, by: -1 | 0 | 1 = 0) => {
  const isFilled = (at: number) => at >= 0 && at < steps && series.some((s) => s.points[at] != null)
  for (let off = 0; off < steps; off++) {
    if (by <= 0 && isFilled(i - off)) return i - off
    if (by >= 0 && isFilled(i + off)) return i + off
  }
  return -1
}

// The step a time falls into; -1 outside the chart.
export const stepAt = (data: TimeChartData, t: number) => {
  const i = Math.floor((t - data.from) / data.step)
  return i >= 0 && i < data.steps ? i : -1
}
