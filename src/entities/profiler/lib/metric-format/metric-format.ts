// The flame chart's axis unit for a metric. The server sends the bars of
// time metrics (wt, cpu) in ms and of memory metrics (mu, pmu) in KB
// (server modules/profiler/api.go metricDivisor); flame-chart-js writes the
// unit after each axis number.
export const flameChartUnits = (metric: string): string =>
  metric === 'mu' || metric === 'pmu' ? ' KB' : 'ms'

const short = (value: number) => {
  const abs = Math.abs(value)
  if (!abs) return '0'
  return String(abs >= 0.1 ? Math.round(abs * 10) / 10 : Number(abs.toPrecision(1)))
}

const duration = (us: number) => {
  const ms = Math.abs(us) / 1000
  return ms < 1000 ? `${short(ms)} ms` : `${(ms / 1000).toFixed(2)} s`
}

const SIZES = ['B', 'KB', 'MB', 'GB']
const size = (bytes: number) => {
  let value = Math.abs(bytes)
  let unit = 0
  while (value >= 1024 && unit < SIZES.length - 1) {
    value /= 1024
    unit++
  }
  return `${short(value)} ${SIZES[unit]}`
}

const signOf = (value: number) => (value < 0 ? '−' : '')

/** A cost for reading: «242.6 ms», «1.23 s», «164.8 KB», «4,015». */
export const formatCost = (key: string, value: number): string => {
  const metric = key.replace(/^(?:excl|d|p)_/, '')
  if (metric === 'ct') return signOf(value) + Math.abs(value).toLocaleString('en')
  return signOf(value) + (metric === 'mu' || metric === 'pmu' ? size(value) : duration(value))
}

/** A change, always with its sign; «0» when there is none. */
export const formatChange = (key: string, delta: number): string =>
  delta ? `${delta > 0 ? '+' : ''}${formatCost(key, delta)}` : '0'
