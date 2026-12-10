// The flame chart's axis unit for a metric. The server sends the bars of
// time metrics (wt, cpu) in ms and of memory metrics (mu, pmu) in KB
// (server modules/profiler/api.go metricDivisor); flame-chart-js writes the
// unit after each axis number.
export const flameChartUnits = (metric: string): string =>
  metric === 'mu' || metric === 'pmu' ? ' KB' : 'ms'

// A step's change against the step above it, signed: «+12 ms», «−260.6 ms».
// `format` writes a positive amount in the metric's unit; null when nothing
// changed.
export const signedDelta = (
  delta: number,
  format: (amount: number) => string
): string | null => {
  if (!delta) return null
  return `${delta > 0 ? '+' : '−'}${format(Math.abs(delta))}`
}
