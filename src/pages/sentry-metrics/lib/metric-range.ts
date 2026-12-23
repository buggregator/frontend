// The period of the page as one time range for every chart. «all» has no
// start: the charts tell where the data begins.
export type MetricRange = { from: number; to: number } | null

const UNITS: Record<string, number> = { m: 60, h: 3600, d: 86400 }

export const toRange = (period: string, now = Date.now()): MetricRange => {
  const m = /^(\d+)([mhd])$/.exec(period)
  if (!m) return null
  const to = Math.floor(now / 1000)
  return { from: to - Number(m[1]) * UNITS[m[2]], to }
}

export const rangeParams = (range: MetricRange): Record<string, string> =>
  range ? { from: String(range.from), to: String(range.to) } : { window: 'all' }
