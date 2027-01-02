import { costDuration } from '@/shared/lib/formats/duration-kinds'
import { shortSize } from '@/shared/lib/formats/size-kinds'
// The flame chart's axis unit for a metric. The server sends the bars of
// time metrics (wt, cpu) in ms and of memory metrics (mu, pmu) in KB
// (server modules/profiler/api.go metricDivisor); flame-chart-js writes the
// unit after each axis number.
export const flameChartUnits = (metric: string): string =>
  metric === 'mu' || metric === 'pmu' ? ' KB' : 'ms'

const signOf = (value: number) => (value < 0 ? '−' : '')

/** A cost for reading: «242.6 ms», «1.23 s», «164.8 KB», «4,015». */
export const formatCost = (key: string, value: number): string => {
  const metric = key.replace(/^(?:excl|d|p)_/, '')
  if (metric === 'ct') return signOf(value) + Math.abs(value).toLocaleString('en')
  return signOf(value) + (metric === 'mu' || metric === 'pmu' ? shortSize(value) : costDuration(Math.abs(value) / 1000))
}

/** A change, always with its sign; «0» when there is none. */
export const formatChange = (key: string, delta: number): string =>
  delta ? `${delta > 0 ? '+' : ''}${formatCost(key, delta)}` : '0'
